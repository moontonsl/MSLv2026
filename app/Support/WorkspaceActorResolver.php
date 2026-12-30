<?php

namespace App\Support;

use App\Models\AdminUser;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceBoardMember;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceMember;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class WorkspaceActorResolver
{
    /**
     * Resolve the acting AdminUser for workspace routes:
     * - On `/team-workspace*` routes, strictly resolve from the portal (`web`) guard.
     * - On `/admin/workspaces*` routes, strictly resolve from the `admin` guard.
     */
    public static function resolve(Request $request): ?AdminUser
    {
        $path = trim($request->path(), '/');
        $isPortalRoute = str_starts_with($path, 'team-workspace');

        if (! $isPortalRoute) {
            $admin = $request->user('admin');

            return $admin instanceof AdminUser ? $admin : null;
        }

        $portalUser = $request->user('web');
        if (! ($portalUser instanceof User)) {
            return null;
        }

        $linked = self::findLinkedAdminUser($portalUser);
        if (! $linked) {
            return null;
        }

        return self::hasAssignedWorkspaceOrBoard($linked) ? $linked : null;
    }

    /**
     * Find an AdminUser linked to a portal User by portal_user_id or email.
     */
    public static function findLinkedAdminUser(User $portalUser): ?AdminUser
    {
        $normalizedEmail = mb_strtolower(trim((string) $portalUser->email));

        return AdminUser::query()
            ->where(function ($query) use ($portalUser, $normalizedEmail) {
                $query->where('portal_user_id', $portalUser->id);
                if ($normalizedEmail !== '') {
                    $query->orWhereRaw('LOWER(email) = ?', [$normalizedEmail]);
                }
            })
            ->first();
    }

    /**
     * Check whether an AdminUser belongs to at least one active department or project.
     */
    public static function hasAssignedWorkspaceOrBoard(AdminUser $admin): bool
    {
        if ($admin->isSuperAdmin() || $admin->hasPermission('monitor_workspaces')) {
            return true;
        }

        $inWorkspace = WorkspaceMember::query()
            ->where('admin_user_id', $admin->id)
            ->whereHas('workspace', fn ($q) => $q->where('is_archived', false))
            ->exists();

        if ($inWorkspace) {
            return true;
        }

        return WorkspaceBoardMember::query()
            ->where('admin_user_id', $admin->id)
            ->whereHas('board', fn ($q) => $q->where('is_archived', false))
            ->exists();
    }

    /**
     * Fast check for portal navbar dropdown visibility ("Team Workspace").
     */
    public static function portalUserHasWorkspace(?User $portalUser): bool
    {
        if (! $portalUser) {
            return false;
        }

        $linked = self::findLinkedAdminUser($portalUser);
        if (! $linked) {
            return false;
        }

        return self::hasAssignedWorkspaceOrBoard($linked);
    }

    /**
     * Classify a Kanban list title into 'completed', 'ongoing', or 'pending'.
     */
    public static function classifyListStatus(?string $listTitle): string
    {
        $normalized = mb_strtolower(trim((string) $listTitle));

        foreach (['done', 'complete', 'completed', 'finish', 'finished', 'shipped', 'closed', 'resolved'] as $keyword) {
            if (str_contains($normalized, $keyword)) {
                return 'completed';
            }
        }

        foreach (['progress', 'ongoing', 'doing', 'review', 'testing', 'qa', 'active', 'working'] as $keyword) {
            if (str_contains($normalized, $keyword)) {
                return 'ongoing';
            }
        }

        return 'pending';
    }

    /**
     * Build the workspace list + role-specific overview payload for any actor
     * (Super Admin / Monitor, Department Team Leader, or Regular Member).
     *
     * @return array{
     *   workspaces: \Illuminate\Support\Collection,
     *   starredBoards: \Illuminate\Support\Collection,
     *   monitoring: array|null,
     *   overview: array,
     *   actorRole: string
     * }
     */
    public static function buildHubPayload(AdminUser $actor): array
    {
        $isSuperAdmin = $actor->isSuperAdmin();
        $canMonitorAll = $isSuperAdmin || $actor->hasPermission('monitor_workspaces');

        $query = Workspace::query()
            ->where('is_archived', false)
            ->with([
                'members.adminUser:id,name,email,role,account_source,portal_user_id',
                'titles:id,workspace_id,name,color',
                'boards' => function ($q) {
                    $q->where('is_archived', false)
                        ->with([
                            'members.adminUser:id,name,email,role,account_source',
                            'lists:id,board_id,title',
                            'cards:id,board_id,list_id,due_date,assignee_ids,approval_status,is_archived',
                        ])
                        ->withCount([
                            'cards' => fn ($cq) => $cq->where('is_archived', false)->where('approval_status', WorkspaceCard::APPROVAL_APPROVED),
                        ]);
                },
            ])
            ->orderBy('name');

        if (! $canMonitorAll) {
            $query->where(function ($q) use ($actor) {
                $q->whereHas('members', fn ($mq) => $mq->where('admin_user_id', $actor->id))
                    ->orWhereHas('boards', fn ($bq) => $bq
                        ->where('is_archived', false)
                        ->whereHas('members', fn ($bmq) => $bmq->where('admin_user_id', $actor->id)));
            });
        }

        $workspaceModels = $query->get();

        // Determine actor workspace role
        $isTeamLeader = ! $canMonitorAll && $workspaceModels->contains(function (Workspace $ws) use ($actor) {
            $membership = $ws->membershipFor($actor);

            return $membership !== null && ($membership->is_team_leader || $membership->access_role === 'owner');
        });

        $actorRole = $canMonitorAll
            ? 'admin'
            : ($isTeamLeader ? 'team_leader' : 'member');

        $visibleBoardModels = collect();

        $workspaces = $workspaceModels->map(function (Workspace $ws) use ($actor, $isSuperAdmin, &$visibleBoardModels) {
            $visibleBoards = $ws->boards
                ->filter(fn (WorkspaceBoard $board) => $board->canView($actor))
                ->values();

            $visibleBoardModels = $visibleBoardModels->merge($visibleBoards);

            $myMembership = $ws->membershipFor($actor);
            $teamLeader = $ws->teamLeader();

            $sortedMembers = $ws->members
                ->reject(fn (WorkspaceMember $m) => $m->adminUser?->isSuperAdmin())
                ->sortByDesc(fn (WorkspaceMember $m) => $m->is_team_leader ? 1 : 0)
                ->values();

            return [
                'id' => $ws->id,
                'name' => $ws->name,
                'slug' => $ws->slug,
                'description' => $ws->description,
                'accent_color' => $ws->accent_color,
                'icon' => $ws->icon,
                'can_manage_department' => $ws->canManageDepartment($actor),
                'can_manage_members' => $ws->canManageMembers($actor),
                'can_manage' => $ws->canManage($actor),
                'can_create_project' => $isSuperAdmin,
                'can_edit' => $ws->canEdit($actor),
                'my_access_role' => $myMembership?->access_role ?? ($ws->canMonitor($actor) ? 'monitor' : null),
                'my_team_role' => $myMembership?->team_role,
                'is_my_team_leader' => (bool) ($myMembership && ($myMembership->is_team_leader || $myMembership->access_role === 'owner')),
                'has_team_leader' => $teamLeader !== null,
                'team_leader' => $teamLeader ? [
                    'id' => $teamLeader->id,
                    'admin_user_id' => $teamLeader->admin_user_id,
                    'name' => $teamLeader->adminUser?->name ?? 'Unknown',
                    'email' => $teamLeader->adminUser?->email ?? '',
                    'account_source' => $teamLeader->adminUser?->account_source ?? 'admin',
                ] : null,
                'titles' => $ws->titles->map(fn ($t) => [
                    'id' => $t->id,
                    'name' => $t->name,
                    'color' => $t->color,
                ])->values(),
                'members' => $sortedMembers->map(fn (WorkspaceMember $m) => [
                    'id' => $m->id,
                    'admin_user_id' => $m->admin_user_id,
                    'name' => $m->adminUser?->name ?? 'Unknown',
                    'email' => $m->adminUser?->email ?? '',
                    'account_source' => $m->adminUser?->account_source ?? 'admin',
                    'access_role' => $m->access_role,
                    'is_team_leader' => (bool) $m->is_team_leader,
                    'team_role' => $m->is_team_leader ? Workspace::TEAM_LEADER_TITLE : $m->team_role,
                ])->values(),
                'boards' => $visibleBoards->map(function (WorkspaceBoard $board) use ($ws, $actor) {
                    $visibleCardsCount = $board->cards_count ?? 0;
                    if ($board->isRegularMember($actor)) {
                        $visibleCardsCount = $board->cards
                            ->filter(function (WorkspaceCard $card) use ($actor) {
                                if ($card->is_archived || ($card->approval_status && $card->approval_status !== WorkspaceCard::APPROVAL_APPROVED)) {
                                    return false;
                                }
                                $assignees = array_values(array_filter(array_map(
                                    'intval',
                                    is_array($card->assignee_ids) ? $card->assignee_ids : []
                                )));

                                return empty($assignees) || in_array((int) $actor->id, $assignees, true);
                            })
                            ->count();
                    }

                    return [
                        'id' => $board->id,
                        'workspace_id' => $ws->id,
                        'workspace_name' => $ws->name,
                        'title' => $board->title,
                        'description' => $board->description,
                        'visibility' => $board->visibility,
                        'cover_theme' => $board->cover_theme,
                        'is_starred' => $board->is_starred,
                        'cards_count' => $visibleCardsCount,
                        'access_role' => $board->effectiveAccessRole($actor),
                        'can_edit' => $board->canEdit($actor),
                        'can_manage' => $board->canManage($actor),
                        'members_count' => $board->visibility === 'private'
                            ? $board->members->reject(fn ($m) => $m->adminUser?->isSuperAdmin())->count()
                            : $ws->members->reject(fn ($m) => $m->adminUser?->isSuperAdmin())->count(),
                    ];
                })->values(),
            ];
        })->values();

        $starredBoards = $workspaces
            ->flatMap(fn (array $ws) => $ws['boards'])
            ->where('is_starred', true)
            ->values();

        // Build role-specific overview
        $monitoring = null;
        if ($actorRole === 'admin') {
            $monitoring = self::buildAdminOverview();
            $overview = array_merge(['mode' => 'admin'], $monitoring);
        } elseif ($actorRole === 'team_leader') {
            $overview = self::buildTeamLeaderOverview($actor, $workspaceModels, $visibleBoardModels);
        } else {
            $overview = self::buildMemberOverview($actor, $workspaceModels, $visibleBoardModels);
        }

        return [
            'workspaces' => $workspaces,
            'starredBoards' => $starredBoards,
            'monitoring' => $monitoring,
            'overview' => $overview,
            'actorRole' => $actorRole,
        ];
    }

    private static function buildAdminOverview(): array
    {
        $totalWorkspaces = Workspace::where('is_archived', false)->count();
        $totalBoards = WorkspaceBoard::where('is_archived', false)->count();
        $openCards = WorkspaceCard::where('is_archived', false)->count();
        $overdueCards = WorkspaceCard::where('is_archived', false)
            ->whereNotNull('due_date')
            ->where('due_date', '<', now()->startOfDay())
            ->count();

        $teamLeadersCount = WorkspaceMember::query()
            ->where('is_team_leader', true)
            ->count();

        $totalMembersCount = WorkspaceMember::query()
            ->where('is_team_leader', false)
            ->count();

        $roleCounts = WorkspaceMember::query()
            ->selectRaw('team_role, COUNT(DISTINCT admin_user_id) as total')
            ->whereRaw('LOWER(team_role) NOT IN (?, ?, ?, ?)', ['super admin', 'super_admin', 'core admin', 'core_admin'])
            ->groupBy('team_role')
            ->orderByDesc('total')
            ->pluck('total', 'team_role')
            ->all();

        $recentActivities = self::fetchRecentActivities(null, null);

        return [
            'total_workspaces' => $totalWorkspaces,
            'total_boards' => $totalBoards,
            'open_cards' => $openCards,
            'overdue_cards' => $overdueCards,
            'team_leaders_count' => $teamLeadersCount,
            'total_members_count' => $totalMembersCount,
            'role_counts' => $roleCounts,
            'recent_activities' => $recentActivities,
        ];
    }

    /**
     * Team Leader overview: team-wide metrics across their led department(s) + member workload breakdown.
     */
    private static function buildTeamLeaderOverview(
        AdminUser $actor,
        Collection $workspaces,
        Collection $visibleBoards
    ): array {
        $workspaceIds = $workspaces->pluck('id')->all();
        $boardIds = $visibleBoards->pluck('id')->all();

        $listStatusMap = [];
        foreach ($visibleBoards as $board) {
            foreach ($board->lists as $list) {
                $listStatusMap[$list->id] = self::classifyListStatus($list->title);
            }
        }

        $completed = 0;
        $pending = 0;
        $ongoing = 0;
        $overdue = 0;
        $todayStart = now()->startOfDay();

        // Track per-member workload across the Team Leader's projects
        $memberRoster = [];
        $roleCounts = [];
        foreach ($workspaces as $ws) {
            foreach ($ws->members as $m) {
                if (! $m->adminUser || $m->adminUser->isSuperAdmin()) {
                    continue;
                }
                $roleLabel = $m->is_team_leader ? Workspace::TEAM_LEADER_TITLE : ($m->team_role ?: 'Member');
                $roleCounts[$roleLabel] = ($roleCounts[$roleLabel] ?? 0) + 1;

                if (! isset($memberRoster[$m->admin_user_id])) {
                    $memberRoster[$m->admin_user_id] = [
                        'admin_user_id' => $m->admin_user_id,
                        'name' => $m->adminUser->name,
                        'team_role' => $roleLabel,
                        'is_team_leader' => (bool) $m->is_team_leader,
                        'completed' => 0,
                        'pending' => 0,
                        'ongoing' => 0,
                        'overdue' => 0,
                        'total' => 0,
                    ];
                }
            }
        }

        foreach ($visibleBoards as $board) {
            foreach ($board->cards as $card) {
                if ($card->is_archived || ($card->approval_status && $card->approval_status !== WorkspaceCard::APPROVAL_APPROVED)) {
                    continue;
                }

                $status = $listStatusMap[$card->list_id] ?? 'pending';
                $isOverdue = $status !== 'completed'
                    && $card->due_date !== null
                    && $card->due_date->lt($todayStart);

                if ($status === 'completed') {
                    $completed++;
                } elseif ($status === 'ongoing') {
                    $ongoing++;
                } else {
                    $pending++;
                }

                if ($isOverdue) {
                    $overdue++;
                }

                $assignees = is_array($card->assignee_ids) ? $card->assignee_ids : [];
                foreach ($assignees as $assigneeId) {
                    $aid = (int) $assigneeId;
                    if (! isset($memberRoster[$aid])) {
                        continue;
                    }
                    $memberRoster[$aid]['total']++;
                    $memberRoster[$aid][$status]++;
                    if ($isOverdue) {
                        $memberRoster[$aid]['overdue']++;
                    }
                }
            }
        }

        $teamBreakdown = collect($memberRoster)
            ->sortByDesc(fn (array $row) => ($row['is_team_leader'] ? 100000 : 0) + $row['total'])
            ->values()
            ->all();

        $departmentNames = $workspaces->pluck('name')->values()->all();

        return [
            'mode' => 'team_leader',
            'department_names' => $departmentNames,
            'active_projects' => $visibleBoards->count(),
            'team_members' => count($memberRoster),
            'completed_tasks' => $completed,
            'pending_tasks' => $pending,
            'ongoing_tasks' => $ongoing,
            'overdue_tasks' => $overdue,
            'role_counts' => $roleCounts,
            'team_breakdown' => $teamBreakdown,
            'recent_activities' => self::fetchRecentActivities($workspaceIds, $boardIds),
        ];
    }

    /**
     * Regular Member overview: "My Projects Overview" with their assigned projects & personal task status counts.
     */
    private static function buildMemberOverview(
        AdminUser $actor,
        Collection $workspaces,
        Collection $visibleBoards
    ): array {
        $workspaceIds = $workspaces->pluck('id')->all();
        $boardIds = $visibleBoards->pluck('id')->all();

        $listStatusMap = [];
        foreach ($visibleBoards as $board) {
            foreach ($board->lists as $list) {
                $listStatusMap[$list->id] = self::classifyListStatus($list->title);
            }
        }

        $completed = 0;
        $pending = 0;
        $ongoing = 0;
        $overdue = 0;
        $todayStart = now()->startOfDay();

        foreach ($visibleBoards as $board) {
            foreach ($board->cards as $card) {
                if ($card->is_archived || ($card->approval_status && $card->approval_status !== WorkspaceCard::APPROVAL_APPROVED)) {
                    continue;
                }

                $assignees = collect(is_array($card->assignee_ids) ? $card->assignee_ids : [])
                    ->map(fn ($id) => (int) $id)
                    ->all();

                if (! in_array((int) $actor->id, $assignees, true)) {
                    continue;
                }

                $status = $listStatusMap[$card->list_id] ?? 'pending';
                $isOverdue = $status !== 'completed'
                    && $card->due_date !== null
                    && $card->due_date->lt($todayStart);

                if ($status === 'completed') {
                    $completed++;
                } elseif ($status === 'ongoing') {
                    $ongoing++;
                } else {
                    $pending++;
                }

                if ($isOverdue) {
                    $overdue++;
                }
            }
        }

        return [
            'mode' => 'member',
            'active_projects' => $visibleBoards->count(),
            'completed_tasks' => $completed,
            'pending_tasks' => $pending,
            'ongoing_tasks' => $ongoing,
            'overdue_tasks' => $overdue,
            'recent_activities' => self::fetchRecentActivities($workspaceIds, $boardIds),
        ];
    }

    private static function fetchRecentActivities(?array $workspaceIds, ?array $boardIds): array
    {
        $query = WorkspaceActivity::query()
            ->with(['actor:id,name,email', 'workspace:id,name', 'board:id,title'])
            ->latest('created_at');

        if ($workspaceIds !== null) {
            if (empty($workspaceIds) && empty($boardIds)) {
                return [];
            }
            $query->where(function ($q) use ($workspaceIds, $boardIds) {
                if (! empty($workspaceIds)) {
                    $q->whereIn('workspace_id', $workspaceIds);
                }
                if (! empty($boardIds)) {
                    $q->orWhereIn('board_id', $boardIds);
                }
            });
        }

        return $query->take(10)
            ->get()
            ->map(fn (WorkspaceActivity $a) => [
                'id' => $a->id,
                'actor_name' => $a->actor?->name ?? 'System',
                'workspace_name' => $a->workspace?->name,
                'board_title' => $a->board?->title,
                'action' => $a->action,
                'meta' => $a->meta ?? [],
                'created_at' => $a->created_at?->diffForHumans(),
            ])
            ->values()
            ->all();
    }
}
