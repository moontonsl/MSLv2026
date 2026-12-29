<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminUser;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceCardChecklist;
use App\Models\WorkspaceCardComment;
use App\Models\WorkspaceList;
use App\Support\WorkspaceActorResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WorkspaceKanbanController extends Controller
{
    private function authorizeBoardEdit(Request $request, Workspace $workspace, WorkspaceBoard $board): AdminUser
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canEdit($admin), 403, 'You do not have permission to execute tasks on this project.');

        return $admin;
    }

    private function authorizeTaskManage(Request $request, Workspace $workspace, WorkspaceBoard $board): AdminUser
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canManageTasks($admin), 403, 'Only Super Admins or the Team Leader can manage tasks on this project.');

        return $admin;
    }

    private function authorizeTaskCreate(Request $request, Workspace $workspace, WorkspaceBoard $board): AdminUser
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canCreateTask($admin), 403, 'You do not have permission to create tasks on this project.');

        return $admin;
    }

    private function authorizeListManage(Request $request, Workspace $workspace, WorkspaceBoard $board): AdminUser
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->isTeamLeader($admin), 403, 'Only the Team Leader can modify project columns.');

        return $admin;
    }

    /**
     * Filter out Super Admins so they can never be assigned as task assignees.
     *
     * @param  array<int, int|string>  $assigneeIds
     * @return array<int, int>
     */
    private function sanitizeAssigneeIds(array $assigneeIds): array
    {
        $ids = collect($assigneeIds)
            ->map(fn ($id) => (int) $id)
            ->filter(fn (int $id) => $id > 0)
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        return AdminUser::query()
            ->whereIn('id', $ids->all())
            ->get(['id', 'email', 'role'])
            ->reject(fn (AdminUser $user) => $user->isSuperAdmin())
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->values()
            ->all();
    }

    private function findWorkflowList(WorkspaceBoard $board, array $keywords, ?WorkspaceList $fallback = null): ?WorkspaceList
    {
        $lists = $board->lists()->orderBy('position')->orderBy('id')->get();
        foreach ($keywords as $keyword) {
            $match = $lists->first(fn (WorkspaceList $l) => str_contains(mb_strtolower($l->title), $keyword));
            if ($match) {
                return $match;
            }
        }

        return $fallback ?? $lists->first();
    }

    private function isDoneList(WorkspaceList $list): bool
    {
        return WorkspaceActorResolver::classifyListStatus($list->title) === 'completed';
    }

    private function isReviewList(WorkspaceList $list): bool
    {
        $t = mb_strtolower($list->title);

        return str_contains($t, 'review') || str_contains($t, 'checking');
    }

    private function isInProgressList(WorkspaceList $list): bool
    {
        $t = mb_strtolower($list->title);

        return str_contains($t, 'progress') || str_contains($t, 'ongoing') || str_contains($t, 'doing');
    }

    private function isTaskOrRevisionList(WorkspaceList $list): bool
    {
        return WorkspaceActorResolver::classifyListStatus($list->title) === 'pending';
    }

    private function isAssignedToCard(AdminUser $user, WorkspaceCard $card): bool
    {
        $ids = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
            ->map(fn ($id) => (int) $id)
            ->all();

        return in_array((int) $user->id, $ids, true);
    }

    public function storeList(Request $request, Workspace $workspace, WorkspaceBoard $board): JsonResponse
    {
        $admin = $this->authorizeListManage($request, $workspace, $board);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:140'],
        ]);

        $nextPos = ((int) $board->lists()->max('position')) + 1;

        $list = WorkspaceList::create([
            'board_id' => $board->id,
            'title' => trim($validated['title']),
            'position' => $nextPos,
        ]);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'admin_user_id' => $admin->id,
            'action' => 'created_list',
            'meta' => ['title' => $list->title],
        ]);

        return response()->json([
            'list' => [
                'id' => $list->id,
                'board_id' => $list->board_id,
                'title' => $list->title,
                'position' => $list->position,
                'cards' => [],
            ],
        ], 201);
    }

    public function updateList(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceList $list): JsonResponse
    {
        $this->authorizeListManage($request, $workspace, $board);
        abort_unless($list->board_id === $board->id, 404);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:140'],
        ]);

        $list->update(['title' => trim($validated['title'])]);

        return response()->json(['list' => $list]);
    }

    public function reorderLists(Request $request, Workspace $workspace, WorkspaceBoard $board): JsonResponse
    {
        $this->authorizeListManage($request, $workspace, $board);

        $validated = $request->validate([
            'list_ids' => ['required', 'array', 'min:1'],
            'list_ids.*' => ['integer'],
        ]);

        DB::transaction(function () use ($board, $validated) {
            foreach ($validated['list_ids'] as $position => $listId) {
                WorkspaceList::where('board_id', $board->id)
                    ->where('id', $listId)
                    ->update(['position' => $position]);
            }
        });

        return response()->json(['success' => true]);
    }

    public function destroyList(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceList $list): JsonResponse
    {
        $admin = $this->authorizeListManage($request, $workspace, $board);
        abort_unless($list->board_id === $board->id, 404);

        $title = $list->title;
        $list->delete();

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'admin_user_id' => $admin->id,
            'action' => 'deleted_list',
            'meta' => ['title' => $title],
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * Create a task:
     * - Super Admin & Team Leader create APPROVED tasks directly (with multiple assignees allowed).
     * - Regular Members propose tasks with approval_status = 'pending_approval' (for Team Leader / Super Admin approval).
     */
    public function storeCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceList $list): JsonResponse
    {
        $admin = $this->authorizeTaskCreate($request, $workspace, $board);
        abort_unless($list->board_id === $board->id, 404);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:10000'],
            'priority' => ['nullable', 'string', 'in:' . implode(',', WorkspaceCard::PRIORITIES)],
            'labels' => ['nullable', 'array'],
            'labels.*.name' => ['required', 'string', 'max:48'],
            'labels.*.color' => ['required', 'string', 'max:32'],
            'due_date' => ['nullable', 'date'],
            'assignee_ids' => ['nullable', 'array'],
            'assignee_ids.*' => ['integer'],
            'checklists' => ['nullable', 'array', 'max:50'],
            'checklists.*' => ['nullable', 'string', 'max:255'],
        ]);

        $isDirectManager = $board->canManageTasks($admin);
        $targetList = $isDirectManager
            ? $list
            : ($this->findWorkflowList($board, ['task', 'to do'], $list) ?? $list);

        $nextPos = ((int) $targetList->cards()->max('position')) + 1;
        $assigneeIds = $isDirectManager
            ? $this->sanitizeAssigneeIds($validated['assignee_ids'] ?? [])
            : [];

        $checklistTitles = collect($validated['checklists'] ?? [])
            ->map(fn ($item) => trim((string) $item))
            ->filter(fn (string $item) => $item !== '')
            ->values();

        $card = DB::transaction(function () use (
            $targetList,
            $board,
            $validated,
            $nextPos,
            $assigneeIds,
            $checklistTitles,
            $admin,
            $isDirectManager
        ) {
            $card = WorkspaceCard::create([
                'list_id' => $targetList->id,
                'board_id' => $board->id,
                'title' => trim($validated['title']),
                'description' => isset($validated['description']) ? trim((string) $validated['description']) : null,
                'position' => $nextPos,
                'priority' => $validated['priority'] ?? 'medium',
                'labels' => $validated['labels'] ?? [],
                'due_date' => $validated['due_date'] ?? null,
                'assignee_ids' => $assigneeIds,
                'approval_status' => $isDirectManager ? WorkspaceCard::APPROVAL_APPROVED : WorkspaceCard::APPROVAL_PENDING,
                'approved_by' => $isDirectManager ? $admin->id : null,
                'approved_at' => $isDirectManager ? now() : null,
                'created_by' => $admin->id,
            ]);

            foreach ($checklistTitles as $idx => $checkTitle) {
                WorkspaceCardChecklist::create([
                    'card_id' => $card->id,
                    'title' => $checkTitle,
                    'is_completed' => false,
                    'position' => $idx,
                ]);
            }

            return $card;
        });

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => $isDirectManager ? 'created_card' : 'proposed_card',
            'meta' => ['title' => $card->title, 'list' => $targetList->title],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->load(['creator:id,name', 'checklists', 'comments.author'])),
        ], 201);
    }

    /**
     * Approve a member-proposed task (Team Leader or Super Admin ONLY) -> moves into "Task" column.
     */
    public function approveCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $card->board_id === $board->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canApproveTaskProposals($admin), 403, 'Only Super Admins or the Team Leader can approve task proposals.');

        $taskList = $this->findWorkflowList($board, ['task', 'to do'], $card->list);
        $nextPos = $taskList ? (((int) $taskList->cards()->max('position')) + 1) : $card->position;

        $card->update([
            'list_id' => $taskList?->id ?? $card->list_id,
            'position' => $nextPos,
            'approval_status' => WorkspaceCard::APPROVAL_APPROVED,
            'approved_by' => $admin->id,
            'approved_at' => now(),
        ]);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => 'approved_card',
            'meta' => ['title' => $card->title, 'list' => $taskList?->title ?? 'Task'],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    /**
     * Reject/decline a member-proposed task (Team Leader or Super Admin ONLY).
     */
    public function rejectCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $card->board_id === $board->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canApproveTaskProposals($admin), 403, 'Only Super Admins or the Team Leader can decline task proposals.');
        abort_unless($card->approval_status === WorkspaceCard::APPROVAL_PENDING, 422, 'Only pending task proposals can be declined.');

        $title = $card->title;
        $card->delete();

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'admin_user_id' => $admin->id,
            'action' => 'rejected_card',
            'meta' => ['title' => $title],
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * Member grabs an available task from "Task" (or resumes an assigned task from "Backlog / Revision")
     * and moves it into "In Progress".
     */
    public function grabCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);
        abort_unless(($card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED) === WorkspaceCard::APPROVAL_APPROVED, 422, 'This task is still awaiting approval.');

        $currentList = $card->list;
        abort_unless($currentList && $this->isTaskOrRevisionList($currentList), 422, 'Only tasks in "Task" or "Backlog / Revision" can be grabbed.');

        $inProgressList = $this->findWorkflowList($board, ['in progress', 'progress', 'ongoing']);
        abort_unless($inProgressList !== null, 422, 'No "In Progress" column found.');

        $assignees = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
            ->map(fn ($id) => (int) $id)
            ->push((int) $admin->id)
            ->unique()
            ->values()
            ->all();

        $nextPos = ((int) $inProgressList->cards()->max('position')) + 1;

        $card->update([
            'list_id' => $inProgressList->id,
            'position' => $nextPos,
            'assignee_ids' => $this->sanitizeAssigneeIds($assignees),
        ]);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => 'grabbed_card',
            'meta' => ['title' => $card->title, 'to' => $inProgressList->title],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    /**
     * Member submits their assigned task for Team Leader checking -> moves to "In Review".
     */
    public function submitReview(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);
        abort_unless(($card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED) === WorkspaceCard::APPROVAL_APPROVED, 422, 'This task is still awaiting approval.');

        if ($board->isRegularMember($admin) && ! $this->isAssignedToCard($admin, $card)) {
            abort(403, 'Only assigned members can submit this task for checking.');
        }

        $reviewList = $this->findWorkflowList($board, ['in review', 'review', 'checking']);
        abort_unless($reviewList !== null, 422, 'No "In Review" column found.');

        $nextPos = ((int) $reviewList->cards()->max('position')) + 1;

        $card->update([
            'list_id' => $reviewList->id,
            'position' => $nextPos,
            'revision_note' => null,
        ]);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => 'submitted_for_review',
            'meta' => ['title' => $card->title],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    /**
     * Team Leader reviews a task in "In Review":
     * - decision = 'approve' -> moves to "Done"
     * - decision = 'revision' -> returns to "Backlog / Revision" with optional revision note
     */
    public function reviewCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $card->board_id === $board->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canReviewTasks($admin), 403, 'Only the department Team Leader can review and mark tasks done or return them for revision.');

        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approve,revision'],
            'revision_note' => ['nullable', 'string', 'max:2000'],
        ]);

        if ($validated['decision'] === 'approve') {
            $doneList = $this->findWorkflowList($board, ['done', 'completed', 'complete']);
            abort_unless($doneList !== null, 422, 'No "Done" column found.');

            $nextPos = ((int) $doneList->cards()->max('position')) + 1;
            $card->update([
                'list_id' => $doneList->id,
                'position' => $nextPos,
                'revision_note' => null,
            ]);

            WorkspaceActivity::create([
                'workspace_id' => $workspace->id,
                'board_id' => $board->id,
                'card_id' => $card->id,
                'admin_user_id' => $admin->id,
                'action' => 'approved_review',
                'meta' => ['title' => $card->title],
            ]);
        } else {
            $backlogList = $this->findWorkflowList($board, ['backlog', 'revision']);
            abort_unless($backlogList !== null, 422, 'No "Backlog / Revision" column found.');

            $note = isset($validated['revision_note']) ? trim((string) $validated['revision_note']) : null;
            $nextPos = ((int) $backlogList->cards()->max('position')) + 1;

            $card->update([
                'list_id' => $backlogList->id,
                'position' => $nextPos,
                'revision_note' => $note ?: 'Returned for revision by Team Leader.',
            ]);

            if ($note) {
                WorkspaceCardComment::create([
                    'card_id' => $card->id,
                    'admin_user_id' => $admin->id,
                    'body' => "[Revision Required] {$note}",
                ]);
            }

            WorkspaceActivity::create([
                'workspace_id' => $workspace->id,
                'board_id' => $board->id,
                'card_id' => $card->id,
                'admin_user_id' => $admin->id,
                'action' => 'returned_for_revision',
                'meta' => ['title' => $card->title],
            ]);
        }

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    public function updateCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:10000'],
            'priority' => ['sometimes', 'required', 'string', 'in:' . implode(',', WorkspaceCard::PRIORITIES)],
            'labels' => ['nullable', 'array'],
            'labels.*.name' => ['required', 'string', 'max:48'],
            'labels.*.color' => ['required', 'string', 'max:32'],
            'assignee_ids' => ['nullable', 'array'],
            'assignee_ids.*' => ['integer'],
            'due_date' => ['nullable', 'date'],
            'cover_color' => ['nullable', 'string', 'max:32'],
        ]);

        if (array_key_exists('assignee_ids', $validated)) {
            $validated['assignee_ids'] = $this->sanitizeAssigneeIds($validated['assignee_ids'] ?? []);
        }

        $card->update($validated);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => 'updated_card',
            'meta' => ['title' => $card->title],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    public function moveCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);
        abort_unless(($card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED) === WorkspaceCard::APPROVAL_APPROVED, 422, 'Pending tasks must be approved first.');

        $validated = $request->validate([
            'target_list_id' => ['required', 'integer', 'exists:workspace_lists,id'],
            'position' => ['required', 'integer', 'min:0'],
        ]);

        $targetList = WorkspaceList::where('board_id', $board->id)
            ->findOrFail($validated['target_list_id']);

        $sourceList = $card->list;
        $sourceListId = $card->list_id;
        $sourceListTitle = $sourceList?->title;

        // Enforce strict member workflow transitions on drag-and-drop
        if ($board->isRegularMember($admin)) {
            if ($this->isDoneList($targetList)) {
                abort(403, 'Only the Team Leader can mark a task as Done after checking it in In Review.');
            }
            if ($sourceList && ($this->isDoneList($sourceList) || $this->isReviewList($sourceList))) {
                abort(403, 'Tasks in In Review or Done can only be moved by the Team Leader.');
            }
            if ($this->isReviewList($targetList) && ! $this->isAssignedToCard($admin, $card)) {
                abort(403, 'Only assigned members can submit this task to In Review.');
            }
            if ($this->isInProgressList($targetList) && ! $this->isAssignedToCard($admin, $card)) {
                // Grabbing from Task / Backlog -> auto-assign member
                $nextAssignees = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
                    ->map(fn ($id) => (int) $id)
                    ->push((int) $admin->id)
                    ->unique()
                    ->values()
                    ->all();
                $card->assignee_ids = $this->sanitizeAssigneeIds($nextAssignees);
                $card->save();
            }
        }

        DB::transaction(function () use ($card, $targetList, $sourceListId, $validated) {
            $card->update([
                'list_id' => $targetList->id,
                'position' => $validated['position'],
            ]);

            $targetCards = WorkspaceCard::where('list_id', $targetList->id)
                ->where('is_archived', false)
                ->where('id', '!=', $card->id)
                ->orderBy('position')
                ->orderBy('id')
                ->get()
                ->values();

            $insertAt = min($validated['position'], $targetCards->count());
            $targetCards->splice($insertAt, 0, [$card]);

            foreach ($targetCards as $idx => $item) {
                if ($item->position !== $idx) {
                    $item->update(['position' => $idx]);
                }
            }

            if ($sourceListId !== $targetList->id) {
                $sourceCards = WorkspaceCard::where('list_id', $sourceListId)
                    ->where('is_archived', false)
                    ->orderBy('position')
                    ->orderBy('id')
                    ->get();

                foreach ($sourceCards as $idx => $item) {
                    if ($item->position !== $idx) {
                        $item->update(['position' => $idx]);
                    }
                }
            }
        });

        if ($sourceListId !== $targetList->id) {
            WorkspaceActivity::create([
                'workspace_id' => $workspace->id,
                'board_id' => $board->id,
                'card_id' => $card->id,
                'admin_user_id' => $admin->id,
                'action' => 'moved_card',
                'meta' => [
                    'title' => $card->title,
                    'from' => $sourceListTitle,
                    'to' => $targetList->title,
                ],
            ]);
        }

        return response()->json([
            'success' => true,
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    public function destroyCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

        $title = $card->title;
        $card->delete();

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'admin_user_id' => $admin->id,
            'action' => 'deleted_card',
            'meta' => ['title' => $title],
        ]);

        return response()->json(['success' => true]);
    }

    public function storeChecklistItem(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
        ]);

        $item = WorkspaceCardChecklist::create([
            'card_id' => $card->id,
            'title' => trim($validated['title']),
            'is_completed' => false,
            'position' => ((int) $card->checklists()->max('position')) + 1,
        ]);

        return response()->json([
            'item' => [
                'id' => $item->id,
                'title' => $item->title,
                'is_completed' => $item->is_completed,
                'position' => $item->position,
            ],
        ], 201);
    }

    public function toggleChecklistItem(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card, WorkspaceCardChecklist $checklist): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id && $checklist->card_id === $card->id, 404);

        if ($board->isRegularMember($admin) && ! $this->isAssignedToCard($admin, $card)) {
            abort(403, 'Only assigned team members can check off subtasks on this task.');
        }

        $checklist->update(['is_completed' => !$checklist->is_completed]);

        return response()->json([
            'item' => [
                'id' => $checklist->id,
                'title' => $checklist->title,
                'is_completed' => $checklist->is_completed,
                'position' => $checklist->position,
            ],
        ]);
    }

    public function destroyChecklistItem(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card, WorkspaceCardChecklist $checklist): JsonResponse
    {
        $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id && $checklist->card_id === $card->id, 404);

        $checklist->delete();

        return response()->json(['success' => true]);
    }

    public function storeComment(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $card->board_id === $board->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && ($board->canManageTasks($admin) || $board->canEdit($admin)), 403);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:3000'],
        ]);

        $comment = WorkspaceCardComment::create([
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'body' => trim($validated['body']),
        ]);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => 'commented_card',
            'meta' => ['title' => $card->title],
        ]);

        return response()->json([
            'comment' => [
                'id' => $comment->id,
                'admin_user_id' => $comment->admin_user_id,
                'author_name' => $admin->name,
                'body' => $comment->body,
                'created_at' => $comment->created_at?->diffForHumans(),
            ],
        ], 201);
    }

    public function destroyComment(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card, WorkspaceCardComment $comment): JsonResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $card->board_id === $board->id && $comment->card_id === $card->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && ($comment->admin_user_id === $admin->id || $board->canManage($admin)), 403);

        $comment->delete();

        return response()->json(['success' => true]);
    }

    private function formatCard(WorkspaceCard $card): array
    {
        return [
            'id' => $card->id,
            'list_id' => $card->list_id,
            'board_id' => $card->board_id,
            'title' => $card->title,
            'description' => $card->description ?? '',
            'position' => $card->position,
            'priority' => $card->priority,
            'labels' => $card->labels ?? [],
            'assignee_ids' => $card->assignee_ids ?? [],
            'due_date' => $card->due_date?->format('Y-m-d'),
            'cover_color' => $card->cover_color,
            'approval_status' => $card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED,
            'revision_note' => $card->revision_note,
            'created_by' => $card->created_by,
            'creator_name' => $card->creator?->name ?? 'Unknown',
            'created_at' => $card->created_at?->toIso8601String(),
            'checklists' => $card->checklists->map(fn ($item) => [
                'id' => $item->id,
                'title' => $item->title,
                'is_completed' => $item->is_completed,
                'position' => $item->position,
            ])->values()->all(),
            'comments' => $card->comments->map(fn ($c) => [
                'id' => $c->id,
                'admin_user_id' => $c->admin_user_id,
                'author_name' => $c->author?->name ?? 'Unknown',
                'body' => $c->body,
                'created_at' => $c->created_at?->diffForHumans(),
            ])->values()->all(),
        ];
    }
}
