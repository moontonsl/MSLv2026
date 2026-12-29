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
        abort_unless($admin !== null && $board->canEdit($admin), 403, 'You do not have permission to modify tasks on this project.');

        return $admin;
    }

    private function authorizeTaskManage(Request $request, Workspace $workspace, WorkspaceBoard $board): AdminUser
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $board->canManageTasks($admin), 403, 'You do not have permission to manage tasks on this project.');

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

    public function storeList(Request $request, Workspace $workspace, WorkspaceBoard $board): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);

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
        $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($list->board_id === $board->id, 404);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:140'],
        ]);

        $list->update(['title' => trim($validated['title'])]);

        return response()->json(['list' => $list]);
    }

    public function reorderLists(Request $request, Workspace $workspace, WorkspaceBoard $board): JsonResponse
    {
        $this->authorizeBoardEdit($request, $workspace, $board);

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
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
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

    public function storeCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceList $list): JsonResponse
    {
        $admin = $this->authorizeTaskManage($request, $workspace, $board);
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

        $nextPos = ((int) $list->cards()->max('position')) + 1;
        $assigneeIds = $this->sanitizeAssigneeIds($validated['assignee_ids'] ?? []);
        $checklistTitles = collect($validated['checklists'] ?? [])
            ->map(fn ($item) => trim((string) $item))
            ->filter(fn (string $item) => $item !== '')
            ->values();

        $card = DB::transaction(function () use ($list, $board, $validated, $nextPos, $assigneeIds, $checklistTitles, $admin) {
            $card = WorkspaceCard::create([
                'list_id' => $list->id,
                'board_id' => $board->id,
                'title' => trim($validated['title']),
                'description' => isset($validated['description']) ? trim((string) $validated['description']) : null,
                'position' => $nextPos,
                'priority' => $validated['priority'] ?? 'medium',
                'labels' => $validated['labels'] ?? [],
                'due_date' => $validated['due_date'] ?? null,
                'assignee_ids' => $assigneeIds,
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
            'action' => 'created_card',
            'meta' => ['title' => $card->title, 'list' => $list->title],
        ]);

        return response()->json([
            'card' => $this->formatCard($card->load(['checklists', 'comments.author'])),
        ], 201);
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
            'card' => $this->formatCard($card->fresh()->load(['checklists', 'comments.author'])),
        ]);
    }

    public function moveCard(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceCard $card): JsonResponse
    {
        $admin = $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

        $validated = $request->validate([
            'target_list_id' => ['required', 'integer', 'exists:workspace_lists,id'],
            'position' => ['required', 'integer', 'min:0'],
        ]);

        $targetList = WorkspaceList::where('board_id', $board->id)
            ->findOrFail($validated['target_list_id']);

        $sourceListId = $card->list_id;
        $sourceListTitle = $card->list?->title;

        DB::transaction(function () use ($card, $targetList, $sourceListId, $validated) {
            $card->update([
                'list_id' => $targetList->id,
                'position' => $validated['position'],
            ]);

            // Re-sequence target list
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

            // Re-sequence source list if moved across lists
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

        return response()->json(['success' => true]);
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
        $this->authorizeBoardEdit($request, $workspace, $board);
        abort_unless($card->board_id === $board->id && $checklist->card_id === $card->id, 404);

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
        $admin = $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id, 404);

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
        $admin = $this->authorizeTaskManage($request, $workspace, $board);
        abort_unless($card->board_id === $board->id && $comment->card_id === $card->id, 404);
        abort_unless($comment->admin_user_id === $admin->id || $board->canManage($admin), 403);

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
