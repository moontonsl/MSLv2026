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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class WorkspaceKanbanController extends Controller
{
    private const ALLOWED_ATTACHMENT_MIMES = 'jpg,jpeg,png,gif,webp,pdf,doc,docx,xls,xlsx,ppt,pptx,csv,txt,zip,mp4,mov';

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
     * Decode an input that may arrive as either an array (JSON body) or JSON string (multipart/form-data).
     */
    private function decodeArrayInput(Request $request, string $key): ?array
    {
        if (! $request->has($key)) {
            return null;
        }

        $raw = $request->input($key);
        if (is_array($raw)) {
            return $raw;
        }

        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }

        return [];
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

    /**
     * Clean and normalize an array of { label, url } links.
     *
     * @param  array<int, mixed>  $rawLinks
     * @return array<int, array{label: string, url: string}>
     */
    private function sanitizeLinks(array $rawLinks, string $defaultLabel = 'Link'): array
    {
        $clean = [];
        foreach ($rawLinks as $entry) {
            if (is_string($entry)) {
                $url = trim($entry);
                $label = '';
            } elseif (is_array($entry)) {
                $url = trim((string) ($entry['url'] ?? ''));
                $label = trim((string) ($entry['label'] ?? ''));
            } else {
                continue;
            }

            if ($url === '') {
                continue;
            }

            if (! preg_match('#^https?://#i', $url)) {
                $url = 'https://' . $url;
            }

            if (! filter_var($url, FILTER_VALIDATE_URL)) {
                continue;
            }

            if ($label === '') {
                $host = parse_url($url, PHP_URL_HOST);
                $label = $host ? preg_replace('/^www\./i', '', $host) : $defaultLabel;
            }

            $clean[] = [
                'label' => mb_substr($label, 0, 120),
                'url' => mb_substr($url, 0, 2000),
            ];
        }

        return array_slice($clean, 0, 20);
    }

    /**
     * @param  array<int, mixed>  $rawTypes
     * @return array<int, string>
     */
    private function sanitizeDeliverableTypes(array $rawTypes): array
    {
        return collect($rawTypes)
            ->map(fn ($v) => mb_strtolower(trim((string) $v)))
            ->filter(fn (string $v) => in_array($v, WorkspaceCard::DELIVERABLE_TYPES, true))
            ->unique()
            ->values()
            ->all();
    }

    /**
     * @param  array<int, UploadedFile>  $files
     * @return array<int, array{name: string, path: string, url: string, mime: string, size: int}>
     */
    private function storeUploadedFiles(array $files, string $subfolder): array
    {
        $stored = [];
        foreach ($files as $file) {
            if (! ($file instanceof UploadedFile) || ! $file->isValid()) {
                continue;
            }

            $path = $file->store("workspace-attachments/{$subfolder}", 'public');
            $stored[] = [
                'name' => mb_substr($file->getClientOriginalName(), 0, 180),
                'path' => $path,
                'url' => '/storage/' . ltrim($path, '/'),
                'mime' => (string) ($file->getClientMimeType() ?: 'application/octet-stream'),
                'size' => (int) ($file->getSize() ?: 0),
            ];
        }

        return $stored;
    }

    /**
     * Clean preserved attachment metadata entries sent from the client.
     *
     * @param  array<int, mixed>  $rawAttachments
     * @return array<int, array{name: string, path: string, url: string, mime: string, size: int}>
     */
    private function sanitizeExistingAttachments(array $rawAttachments): array
    {
        $clean = [];
        foreach ($rawAttachments as $item) {
            if (! is_array($item)) {
                continue;
            }
            $url = trim((string) ($item['url'] ?? ''));
            $name = trim((string) ($item['name'] ?? ''));
            if ($url === '' || $name === '') {
                continue;
            }
            $clean[] = [
                'name' => mb_substr($name, 0, 180),
                'path' => (string) ($item['path'] ?? ''),
                'url' => mb_substr($url, 0, 2000),
                'mime' => (string) ($item['mime'] ?? 'application/octet-stream'),
                'size' => (int) ($item['size'] ?? 0),
            ];
        }

        return $clean;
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

    private function isTaskColumn(WorkspaceList $list): bool
    {
        $t = mb_strtolower($list->title);

        return str_contains($t, 'task') || str_contains($t, 'to do');
    }

    private function isTaskOrRevisionList(WorkspaceList $list): bool
    {
        return WorkspaceActorResolver::classifyListStatus($list->title) === 'pending';
    }

    private function isAssignedToCard(AdminUser $user, WorkspaceCard $card): bool
    {
        $ids = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
            ->map(fn ($id) => (int) $id)
            ->filter()
            ->all();

        return in_array((int) $user->id, $ids, true);
    }

    /**
     * Regular members can only access unassigned (open) tasks or tasks assigned to them.
     * Super Admins and Team Leaders can access all tasks.
     */
    private function canMemberAccessCard(AdminUser $admin, WorkspaceBoard $board, WorkspaceCard $card): bool
    {
        if (! $board->isRegularMember($admin)) {
            return true;
        }

        $ids = array_values(array_filter(array_map(
            'intval',
            is_array($card->assignee_ids) ? $card->assignee_ids : []
        )));

        return empty($ids) || in_array((int) $admin->id, $ids, true);
    }

    private function cardHasStartedProgress(WorkspaceCard $card): bool
    {
        if ($card->checklists()->where('is_completed', true)->exists()) {
            return true;
        }

        if (! empty($card->submission_links) || ! empty($card->submission_attachments) || trim((string) $card->submission_notes) !== '') {
            return true;
        }

        return false;
    }

    private function validateRequiredDeliverables(
        array $requiredDeliverables,
        array $links,
        array $attachments,
        ?string $notes
    ): ?string {
        if (in_array('link', $requiredDeliverables, true) && count($links) === 0) {
            return 'This task requires at least one proof link (URL) before submitting for checking.';
        }

        if (in_array('attachment', $requiredDeliverables, true) && count($attachments) === 0) {
            return 'This task requires at least one proof attachment before submitting for checking.';
        }

        if (in_array('notes', $requiredDeliverables, true) && trim((string) $notes) === '') {
            return 'This task requires summary/output notes before submitting for checking.';
        }

        return null;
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
     * Create a task (supports JSON OR multipart/form-data with reference_files[]):
     * - Super Admin & Team Leader create APPROVED tasks directly (with references, required deliverables & multiple assignees).
     * - Regular Members propose tasks with approval_status = 'pending_approval'.
     */
    public function storeCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceList $list): JsonResponse
    {
        $admin = $this->authorizeTaskCreate($request, $workspace, $board);
        abort_unless($list->board_id === $board->id, 404);

        $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:10000'],
            'priority' => ['nullable', 'string', 'in:' . implode(',', WorkspaceCard::PRIORITIES)],
            'due_date' => ['nullable', 'date'],
            'deliverable_instructions' => ['nullable', 'string', 'max:500'],
            'reference_files' => ['nullable', 'array', 'max:10'],
            'reference_files.*' => ['file', 'max:20480', 'mimes:' . self::ALLOWED_ATTACHMENT_MIMES],
        ]);

        $labels = collect($this->decodeArrayInput($request, 'labels') ?? [])
            ->filter(fn ($l) => is_array($l) && ! empty($l['name']) && ! empty($l['color']))
            ->map(fn ($l) => [
                'name' => mb_substr(trim((string) $l['name']), 0, 48),
                'color' => mb_substr(trim((string) $l['color']), 0, 32),
            ])
            ->values()
            ->all();

        $isDirectManager = $board->canManageTasks($admin);
        $targetList = $isDirectManager
            ? $list
            : ($this->findWorkflowList($board, ['task', 'to do'], $list) ?? $list);

        $nextPos = ((int) $targetList->cards()->max('position')) + 1;
        $assigneeIds = $isDirectManager
            ? $this->sanitizeAssigneeIds($this->decodeArrayInput($request, 'assignee_ids') ?? [])
            : [];

        $checklistTitles = collect($this->decodeArrayInput($request, 'checklists') ?? [])
            ->map(fn ($item) => trim((string) $item))
            ->filter(fn (string $item) => $item !== '')
            ->take(50)
            ->values();

        $referenceLinks = $this->sanitizeLinks(
            $this->decodeArrayInput($request, 'reference_links') ?? [],
            'Reference Link'
        );

        $referenceAttachments = $this->storeUploadedFiles(
            $request->file('reference_files', []) ?? [],
            "board-{$board->id}/references"
        );

        $requiredDeliverables = $isDirectManager
            ? $this->sanitizeDeliverableTypes($this->decodeArrayInput($request, 'required_deliverables') ?? [])
            : [];

        $deliverableInstructions = $isDirectManager && $request->filled('deliverable_instructions')
            ? trim((string) $request->input('deliverable_instructions'))
            : null;

        $card = DB::transaction(function () use (
            $request,
            $targetList,
            $board,
            $nextPos,
            $labels,
            $assigneeIds,
            $checklistTitles,
            $referenceLinks,
            $referenceAttachments,
            $requiredDeliverables,
            $deliverableInstructions,
            $admin,
            $isDirectManager
        ) {
            $card = WorkspaceCard::create([
                'list_id' => $targetList->id,
                'board_id' => $board->id,
                'title' => trim((string) $request->input('title')),
                'description' => $request->filled('description') ? trim((string) $request->input('description')) : null,
                'position' => $nextPos,
                'priority' => $request->input('priority') ?: 'medium',
                'labels' => $labels,
                'due_date' => $request->input('due_date') ?: null,
                'assignee_ids' => $assigneeIds,
                'reference_links' => $referenceLinks,
                'reference_attachments' => $referenceAttachments,
                'required_deliverables' => $requiredDeliverables,
                'deliverable_instructions' => $deliverableInstructions,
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
            'card' => $this->formatCard($card->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
        ], 201);
    }

    /**
     * Upload additional reference attachments to an existing card (Super Admin & Team Leader).
     */
    public function uploadReferenceFiles(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

        $request->validate([
            'reference_files' => ['required', 'array', 'min:1', 'max:10'],
            'reference_files.*' => ['file', 'max:20480', 'mimes:' . self::ALLOWED_ATTACHMENT_MIMES],
        ]);

        $uploaded = $this->storeUploadedFiles(
            $request->file('reference_files', []) ?? [],
            "board-{$board->id}/references"
        );

        $merged = array_merge($card->reference_attachments ?? [], $uploaded);
        $card->update(['reference_attachments' => $merged]);

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
        ]);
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
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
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
        abort_unless($this->canMemberAccessCard($admin, $board, $card), 403, 'This task is assigned to another team member.');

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
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    /**
     * Release / return a grabbed task back to the "Task" column if not yet started
     * (0 completed checklists and no submitted proof yet).
     */
    public function releaseCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

        $currentList = $card->list;
        if (! $currentList || ! $this->isInProgressList($currentList)) {
            return response()->json([
                'message' => 'Only tasks currently in "In Progress" can be returned to the Task board.',
            ], 422);
        }

        if ($board->isRegularMember($admin) && ! $this->isAssignedToCard($admin, $card)) {
            abort(403, 'You can only return tasks assigned to you.');
        }

        if ($this->cardHasStartedProgress($card)) {
            return response()->json([
                'message' => 'Cannot return this task because progress or proof has already been added.',
            ], 422);
        }

        $taskList = $this->findWorkflowList($board, ['task', 'to do']);
        abort_unless($taskList !== null, 422, 'No "Task" column found.');

        $remainingAssignees = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
            ->map(fn ($id) => (int) $id)
            ->reject(fn (int $id) => $id === (int) $admin->id)
            ->values()
            ->all();

        $updates = [
            'assignee_ids' => $remainingAssignees,
        ];

        // If nobody else is working on the task, return it to the "Task" column so others can grab it
        if (empty($remainingAssignees)) {
            $updates['list_id'] = $taskList->id;
            $updates['position'] = ((int) $taskList->cards()->max('position')) + 1;
        }

        $card->update($updates);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'card_id' => $card->id,
            'admin_user_id' => $admin->id,
            'action' => 'released_card',
            'meta' => ['title' => $card->title],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    /**
     * Member submits their assigned task for Team Leader checking -> validates required deliverables & moves to "In Review".
     * Supports both JSON and multipart/form-data (with submission_files[]).
     */
    public function submitReview(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);
        abort_unless(($card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED) === WorkspaceCard::APPROVAL_APPROVED, 422, 'This task is still awaiting approval.');
        abort_unless($this->canMemberAccessCard($admin, $board, $card), 403, 'This task is assigned to another team member.');

        if ($board->isRegularMember($admin) && ! $this->isAssignedToCard($admin, $card)) {
            abort(403, 'Only assigned members can submit this task for checking.');
        }

        $request->validate([
            'submission_notes' => ['nullable', 'string', 'max:5000'],
            'submission_files' => ['nullable', 'array', 'max:10'],
            'submission_files.*' => ['file', 'max:20480', 'mimes:' . self::ALLOWED_ATTACHMENT_MIMES],
        ]);

        $incomingLinks = $this->decodeArrayInput($request, 'submission_links');
        $finalLinks = $incomingLinks !== null
            ? $this->sanitizeLinks($incomingLinks, 'Proof Link')
            : ($card->submission_links ?? []);

        $existingAttsInput = $this->decodeArrayInput($request, 'existing_submission_attachments');
        $keptAttachments = $existingAttsInput !== null
            ? $this->sanitizeExistingAttachments($existingAttsInput)
            : ($card->submission_attachments ?? []);

        $newUploads = $this->storeUploadedFiles(
            $request->file('submission_files', []) ?? [],
            "board-{$board->id}/submissions"
        );
        $finalAttachments = array_merge($keptAttachments, $newUploads);

        $finalNotes = $request->has('submission_notes')
            ? trim((string) $request->input('submission_notes'))
            : ($card->submission_notes ?? '');

        $required = is_array($card->required_deliverables) ? $card->required_deliverables : [];
        $missingError = $this->validateRequiredDeliverables($required, $finalLinks, $finalAttachments, $finalNotes);
        if ($missingError !== null) {
            return response()->json([
                'message' => $missingError,
                'requires_submission' => true,
            ], 422);
        }

        $reviewList = $this->findWorkflowList($board, ['in review', 'review', 'checking']);
        abort_unless($reviewList !== null, 422, 'No "In Review" column found.');

        $nextPos = ((int) $reviewList->cards()->max('position')) + 1;

        $card->update([
            'list_id' => $reviewList->id,
            'position' => $nextPos,
            'revision_note' => null,
            'submission_links' => $finalLinks,
            'submission_attachments' => $finalAttachments,
            'submission_notes' => $finalNotes !== '' ? $finalNotes : null,
            'submitted_by' => $admin->id,
            'submitted_at' => now(),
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
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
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
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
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
            'reference_links' => ['nullable', 'array'],
            'reference_attachments' => ['nullable', 'array'],
            'required_deliverables' => ['nullable', 'array'],
            'deliverable_instructions' => ['nullable', 'string', 'max:500'],
        ]);

        if (array_key_exists('assignee_ids', $validated)) {
            $validated['assignee_ids'] = $this->sanitizeAssigneeIds($validated['assignee_ids'] ?? []);
        }
        if (array_key_exists('reference_links', $validated)) {
            $validated['reference_links'] = $this->sanitizeLinks($validated['reference_links'] ?? [], 'Reference Link');
        }
        if (array_key_exists('reference_attachments', $validated)) {
            $validated['reference_attachments'] = $this->sanitizeExistingAttachments($validated['reference_attachments'] ?? []);
        }
        if (array_key_exists('required_deliverables', $validated)) {
            $validated['required_deliverables'] = $this->sanitizeDeliverableTypes($validated['required_deliverables'] ?? []);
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
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
        ]);
    }

    public function moveCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);
        abort_unless(($card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED) === WorkspaceCard::APPROVAL_APPROVED, 422, 'Pending tasks must be approved first.');
        abort_unless($this->canMemberAccessCard($admin, $board, $card), 403, 'This task is assigned to another team member.');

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
            if ($this->isReviewList($targetList)) {
                if (! $this->isAssignedToCard($admin, $card)) {
                    abort(403, 'Only assigned members can submit this task to In Review.');
                }
                $missingError = $this->validateRequiredDeliverables(
                    is_array($card->required_deliverables) ? $card->required_deliverables : [],
                    $card->submission_links ?? [],
                    $card->submission_attachments ?? [],
                    $card->submission_notes
                );
                if ($missingError !== null) {
                    return response()->json([
                        'message' => $missingError,
                        'requires_submission' => true,
                    ], 422);
                }
            }
            if ($sourceList && $this->isInProgressList($sourceList) && $this->isTaskColumn($targetList)) {
                if (! $this->isAssignedToCard($admin, $card)) {
                    abort(403, 'Only assigned members can return this task.');
                }
                if ($this->cardHasStartedProgress($card)) {
                    return response()->json([
                        'message' => 'Cannot return this task because progress or proof has already been added.',
                    ], 422);
                }
                $remaining = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
                    ->map(fn ($id) => (int) $id)
                    ->reject(fn (int $id) => $id === (int) $admin->id)
                    ->values()
                    ->all();
                $card->assignee_ids = $remaining;
                $card->save();
            }
            if ($this->isInProgressList($targetList) && ! $this->isAssignedToCard($admin, $card)) {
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
            'card' => $this->formatCard($card->fresh()->load(['creator:id,name', 'submitter:id,name', 'checklists', 'comments.author'])),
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
        abort_unless($this->canMemberAccessCard($admin, $board, $card), 403, 'This task is assigned to another team member.');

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
            'reference_links' => $card->reference_links ?? [],
            'reference_attachments' => $card->reference_attachments ?? [],
            'required_deliverables' => $card->required_deliverables ?? [],
            'deliverable_instructions' => $card->deliverable_instructions,
            'submission_links' => $card->submission_links ?? [],
            'submission_attachments' => $card->submission_attachments ?? [],
            'submission_notes' => $card->submission_notes,
            'submitted_by' => $card->submitted_by,
            'submitter_name' => $card->submitter?->name,
            'submitted_at' => $card->submitted_at?->diffForHumans(),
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
