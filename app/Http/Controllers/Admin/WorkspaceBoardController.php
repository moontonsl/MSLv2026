<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminUser;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceBoardMember;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceList;
use App\Support\WorkspaceActorResolver;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceBoardController extends Controller
{
    private function resolveActor(Request $request): AdminUser
    {
        $actor = WorkspaceActorResolver::resolve($request);
        abort_unless($actor !== null, 403, 'You do not have access to this project.');

        return $actor;
    }

    public function show(Request $request, Workspace $workspace, WorkspaceBoard $board): Response
    {
        abort_unless($board->workspace_id === $workspace->id, 404);

        $admin = $this->resolveActor($request);
        $workspace->load([
            'members.adminUser:id,name,email,role,account_source',
            'titles:id,workspace_id,name,color',
        ]);
        $board->load([
            'members.adminUser:id,name,email,role',
            'lists.cards.creator:id,name',
            'lists.cards.submitter:id,name',
            'lists.cards.checklists',
            'lists.cards.comments.author:id,name,email',
        ]);

        abort_unless($board->canView($admin), 403);

        // Effective member roster for assigning cards (exclude Super Admins — they cannot be task assignees)
        $memberMap = [];
        if ($board->visibility === 'workspace') {
            foreach ($workspace->members as $wm) {
                if (!$wm->adminUser || $wm->adminUser->isSuperAdmin()) continue;
                $memberMap[$wm->admin_user_id] = [
                    'id' => $wm->id,
                    'board_member_id' => null,
                    'admin_user_id' => $wm->admin_user_id,
                    'name' => $wm->adminUser->name,
                    'email' => $wm->adminUser->email,
                    'access_role' => $wm->access_role,
                    'is_team_leader' => (bool) $wm->is_team_leader,
                    'team_role' => $wm->is_team_leader ? Workspace::TEAM_LEADER_TITLE : $wm->team_role,
                    'source' => 'workspace',
                ];
            }
        }
        foreach ($board->members as $bm) {
            if (!$bm->adminUser || $bm->adminUser->isSuperAdmin()) continue;
            $memberMap[$bm->admin_user_id] = [
                'id' => $bm->id,
                'board_member_id' => $bm->id,
                'admin_user_id' => $bm->admin_user_id,
                'name' => $bm->adminUser->name,
                'email' => $bm->adminUser->email,
                'access_role' => $bm->access_role,
                'team_role' => $bm->team_role,
                'source' => 'board',
            ];
        }

        $canApproveProposals = $board->canApproveTaskProposals($admin);
        $isRegularMember = $board->isRegularMember($admin);

        $formatCard = static fn (WorkspaceCard $card): array => [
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
            ])->values(),
            'comments' => $card->comments->map(fn ($c) => [
                'id' => $c->id,
                'admin_user_id' => $c->admin_user_id,
                'author_name' => $c->author?->name ?? 'Unknown',
                'body' => $c->body,
                'created_at' => $c->created_at?->diffForHumans(),
            ])->values(),
        ];

        $pendingTasks = collect();

        $lists = $board->lists->map(function (WorkspaceList $list) use ($formatCard, $canApproveProposals, $isRegularMember, $admin, &$pendingTasks) {
            $approvedCards = [];

            foreach ($list->cards as $card) {
                $status = $card->approval_status ?: WorkspaceCard::APPROVAL_APPROVED;
                if ($status === WorkspaceCard::APPROVAL_PENDING) {
                    if ($canApproveProposals || (int) $card->created_by === (int) $admin->id) {
                        $pendingTasks->push($formatCard($card));
                    }
                    continue;
                }

                // Regular members only see unassigned (open) tasks and tasks assigned to them.
                if ($isRegularMember) {
                    $assignees = array_values(array_filter(array_map(
                        'intval',
                        is_array($card->assignee_ids) ? $card->assignee_ids : []
                    )));
                    if (! empty($assignees) && ! in_array((int) $admin->id, $assignees, true)) {
                        continue;
                    }
                }

                $approvedCards[] = $formatCard($card);
            }

            return [
                'id' => $list->id,
                'board_id' => $list->board_id,
                'title' => $list->title,
                'position' => $list->position,
                'cards' => $approvedCards,
            ];
        })->values();

        $activities = $board->activities()
            ->with('actor:id,name,email')
            ->take(30)
            ->get()
            ->map(fn (WorkspaceActivity $a) => [
                'id' => $a->id,
                'actor_name' => $a->actor?->name ?? 'System',
                'action' => $a->action,
                'meta' => $a->meta ?? [],
                'created_at' => $a->created_at?->diffForHumans(),
            ])
            ->values();

        $staffUsers = AdminUser::query()
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role'])
            ->reject(fn (AdminUser $u) => $u->isSuperAdmin())
            ->map(fn (AdminUser $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role,
            ])
            ->values();

        $workspaceTitleNames = $workspace->titles->pluck('name')->values()->all();
        $memberRoles = collect($memberMap)->pluck('team_role')->filter()->unique()->values()->all();
        $dynamicRoles = collect($workspaceTitleNames)
            ->merge($memberRoles)
            ->reject(fn ($role) => in_array(mb_strtolower(trim((string) $role)), ['super admin', 'super_admin', 'core admin', 'core_admin'], true))
            ->unique()
            ->values()
            ->all();

        $isPortalRoute = str_starts_with(trim($request->path(), '/'), 'team-workspace');
        $apiBase = ($isPortalRoute ? '/team-workspace' : '/admin/workspaces') . "/{$workspace->id}/boards/{$board->id}";

        $wsMembership = $workspace->members->firstWhere('admin_user_id', $admin->id);
        $boardMembership = $board->members->firstWhere('admin_user_id', $admin->id);

        if ($admin->isSuperAdmin()) {
            $actorRoleLabel = 'Super Admin';
        } elseif ($board->isTeamLeader($admin) || ($wsMembership && $wsMembership->is_team_leader)) {
            $actorRoleLabel = Workspace::TEAM_LEADER_TITLE;
        } else {
            $actorRoleLabel = $boardMembership?->team_role
                ?: $wsMembership?->team_role
                ?: 'Member';
        }

        return Inertia::render('Admin/Workspace/Board', [
            'workspace' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'slug' => $workspace->slug,
                'accent_color' => $workspace->accent_color,
                'titles' => $workspace->titles->map(fn ($t) => [
                    'id' => $t->id,
                    'name' => $t->name,
                    'color' => $t->color,
                ])->values(),
            ],
            'board' => [
                'id' => $board->id,
                'workspace_id' => $board->workspace_id,
                'title' => $board->title,
                'description' => $board->description,
                'visibility' => $board->visibility,
                'cover_theme' => $board->cover_theme,
                'is_starred' => $board->is_starred,
                'access_role' => $board->effectiveAccessRole($admin),
                'can_edit' => $board->canEdit($admin),
                'can_create_task' => $board->canCreateTask($admin),
                'can_manage_tasks' => $board->canManageTasks($admin),
                'can_review_tasks' => $board->canReviewTasks($admin),
                'can_approve_proposals' => $canApproveProposals,
                'can_propose_task' => $board->canProposeTask($admin),
                'can_manage' => $board->canManage($admin),
                'can_manage_members' => $workspace->canManageMembers($admin),
                'is_super_admin' => $admin->isSuperAdmin(),
                'is_team_leader' => $board->isTeamLeader($admin),
                'is_member' => $board->isRegularMember($admin),
                'is_monitoring_only' => !$board->canEdit($admin) && ($admin->isSuperAdmin() || $admin->hasPermission('monitor_workspaces')),
            ],
            'members' => array_values($memberMap),
            'lists' => $lists,
            'pendingTasks' => $pendingTasks->values()->all(),
            'activities' => $activities,
            'staffUsers' => $staffUsers,
            'teamRoles' => $dynamicRoles,
            'accessRoles' => Workspace::MEMBER_ACCESS_ROLES,
            'coverThemes' => WorkspaceBoard::COVER_THEMES,
            'priorities' => WorkspaceCard::PRIORITIES,
            'currentAdminId' => $admin->id,
            'currentActor' => [
                'id' => $admin->id,
                'name' => $admin->name,
                'email' => $admin->email,
                'role' => $actorRoleLabel,
            ],
            'apiBase' => $apiBase,
        ]);
    }

    public function store(Request $request, Workspace $workspace): RedirectResponse
    {
        $admin = $this->resolveActor($request);
        abort_unless($admin->isSuperAdmin(), 403, 'Only Super Admins can create new projects.');

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'visibility' => ['required', 'string', 'in:' . implode(',', WorkspaceBoard::VISIBILITIES)],
            'cover_theme' => ['nullable', 'string', 'in:' . implode(',', WorkspaceBoard::COVER_THEMES)],
            'seed_default_lists' => ['nullable', 'boolean'],
        ]);

        $board = WorkspaceBoard::create([
            'workspace_id' => $workspace->id,
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'visibility' => $validated['visibility'],
            'cover_theme' => ($validated['cover_theme'] ?? null) ?: 'gold-obsidian',
            'created_by' => $admin->id,
        ]);

        if (! $admin->isSuperAdmin()) {
            $wsMember = $workspace->membershipFor($admin);
            WorkspaceBoardMember::create([
                'board_id' => $board->id,
                'admin_user_id' => $admin->id,
                'access_role' => 'owner',
                'team_role' => $wsMember?->team_role ?? Workspace::TEAM_LEADER_TITLE,
            ]);
        }

        if ($validated['seed_default_lists'] ?? true) {
            foreach (['Backlog / Revision', 'Task', 'In Progress', 'In Review', 'Done'] as $index => $listTitle) {
                WorkspaceList::create([
                    'board_id' => $board->id,
                    'title' => $listTitle,
                    'position' => $index,
                ]);
            }
        }

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'admin_user_id' => $admin->id,
            'action' => 'created_board',
            'meta' => ['title' => $board->title],
        ]);

        return back()->with('success', "Project \"{$board->title}\" created.");
    }

    public function update(Request $request, Workspace $workspace, WorkspaceBoard $board): RedirectResponse
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = $this->resolveActor($request);
        abort_unless($board->canManage($admin), 403);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'visibility' => ['required', 'string', 'in:' . implode(',', WorkspaceBoard::VISIBILITIES)],
            'cover_theme' => ['required', 'string', 'in:' . implode(',', WorkspaceBoard::COVER_THEMES)],
        ]);

        $board->update([
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'visibility' => $validated['visibility'],
            'cover_theme' => $validated['cover_theme'],
        ]);

        return back()->with('success', 'Project settings updated.');
    }

    public function toggleStar(Request $request, Workspace $workspace, WorkspaceBoard $board): RedirectResponse
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = $this->resolveActor($request);
        abort_unless($board->canView($admin), 403);

        $board->update(['is_starred' => !$board->is_starred]);

        return back();
    }

    public function destroy(Request $request, Workspace $workspace, WorkspaceBoard $board): RedirectResponse
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = $this->resolveActor($request);
        abort_unless($board->canManage($admin), 403);

        $board->delete();

        $isPortalRoute = str_starts_with(trim($request->path(), '/'), 'team-workspace');

        return redirect()->route($isPortalRoute ? 'portal.workspaces.index' : 'admin.workspaces.index')
            ->with('success', 'Project deleted.');
    }

    public function addMember(Request $request, Workspace $workspace, WorkspaceBoard $board): RedirectResponse
    {
        abort_unless($board->workspace_id === $workspace->id, 404);
        $admin = $this->resolveActor($request);
        abort_unless($workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can manage project members.');

        $validated = $request->validate([
            'admin_user_id' => ['required', 'integer', 'exists:admin_users,id'],
            'access_role' => ['required', 'string', 'in:' . implode(',', Workspace::ACCESS_ROLES)],
            'team_role' => ['required', 'string', 'max:80'],
        ]);

        $targetUser = AdminUser::findOrFail($validated['admin_user_id']);
        if ($targetUser->isSuperAdmin()) {
            return back()->withErrors([
                'member' => 'Super Admins cannot be added as project task assignees.',
            ]);
        }

        WorkspaceBoardMember::updateOrCreate(
            [
                'board_id' => $board->id,
                'admin_user_id' => $validated['admin_user_id'],
            ],
            [
                'access_role' => $validated['access_role'],
                'team_role' => $validated['team_role'],
            ]
        );

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'board_id' => $board->id,
            'admin_user_id' => $admin->id,
            'action' => 'added_board_member',
            'meta' => [
                'member_name' => $targetUser?->name,
                'access_role' => $validated['access_role'],
                'team_role' => $validated['team_role'],
            ],
        ]);

        return back()->with('success', 'Member added to project.');
    }

    public function updateMember(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceBoardMember $member): RedirectResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $member->board_id === $board->id, 404);
        $admin = $this->resolveActor($request);
        abort_unless($workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can update project members.');

        $validated = $request->validate([
            'access_role' => ['required', 'string', 'in:' . implode(',', Workspace::ACCESS_ROLES)],
            'team_role' => ['required', 'string', 'max:80'],
        ]);

        $member->update($validated);

        return back()->with('success', 'Project member role updated.');
    }

    public function removeMember(Request $request, Workspace $workspace, WorkspaceBoard $board, WorkspaceBoardMember $member): RedirectResponse
    {
        abort_unless($board->workspace_id === $workspace->id && $member->board_id === $board->id, 404);
        $admin = $this->resolveActor($request);
        abort_unless($workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can remove project members.');

        $member->delete();

        return back()->with('success', 'Member removed from project.');
    }
}
