<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminUser;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceMember;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        $canMonitorAll = $admin->isSuperAdmin() || $admin->hasPermission('monitor_workspaces');
        $canCreateWorkspace = $admin->isSuperAdmin() || $admin->hasPermission('manage_workspaces');

        $query = Workspace::query()
            ->where('is_archived', false)
            ->with([
                'members.adminUser:id,name,email,role',
                'boards' => function ($q) {
                    $q->where('is_archived', false)
                        ->with(['members.adminUser:id,name,email,role'])
                        ->withCount('cards');
                },
            ])
            ->orderBy('name');

        if (!$canMonitorAll) {
            $query->whereHas('members', fn ($q) => $q->where('admin_user_id', $admin->id));
        }

        $workspaces = $query->get()->map(function (Workspace $ws) use ($admin) {
            $visibleBoards = $ws->boards
                ->filter(fn (WorkspaceBoard $board) => $board->canView($admin))
                ->map(fn (WorkspaceBoard $board) => [
                    'id' => $board->id,
                    'workspace_id' => $ws->id,
                    'workspace_name' => $ws->name,
                    'title' => $board->title,
                    'description' => $board->description,
                    'visibility' => $board->visibility,
                    'cover_theme' => $board->cover_theme,
                    'is_starred' => $board->is_starred,
                    'cards_count' => $board->cards_count ?? 0,
                    'access_role' => $board->effectiveAccessRole($admin),
                    'can_edit' => $board->canEdit($admin),
                    'can_manage' => $board->canManage($admin),
                    'members_count' => $board->visibility === 'private'
                        ? $board->members->count()
                        : $ws->members->count(),
                ])
                ->values();

            $myMembership = $ws->membershipFor($admin);

            return [
                'id' => $ws->id,
                'name' => $ws->name,
                'slug' => $ws->slug,
                'description' => $ws->description,
                'accent_color' => $ws->accent_color,
                'icon' => $ws->icon,
                'can_manage' => $ws->canManage($admin),
                'can_edit' => $ws->canEdit($admin),
                'my_access_role' => $myMembership?->access_role ?? ($ws->canMonitor($admin) ? 'monitor' : null),
                'my_team_role' => $myMembership?->team_role ?? ($admin->isSuperAdmin() ? 'Admin' : null),
                'members' => $ws->members->map(fn (WorkspaceMember $m) => [
                    'id' => $m->id,
                    'admin_user_id' => $m->admin_user_id,
                    'name' => $m->adminUser?->name ?? 'Unknown',
                    'email' => $m->adminUser?->email ?? '',
                    'access_role' => $m->access_role,
                    'team_role' => $m->team_role,
                ])->values(),
                'boards' => $visibleBoards,
            ];
        })->values();

        $starredBoards = $workspaces
            ->flatMap(fn (array $ws) => $ws['boards'])
            ->where('is_starred', true)
            ->values();

        // Admin Monitoring Overview Metrics
        $monitoring = null;
        if ($canMonitorAll) {
            $totalWorkspaces = Workspace::where('is_archived', false)->count();
            $totalBoards = WorkspaceBoard::where('is_archived', false)->count();
            $openCards = WorkspaceCard::where('is_archived', false)->count();
            $overdueCards = WorkspaceCard::where('is_archived', false)
                ->whereNotNull('due_date')
                ->where('due_date', '<', now())
                ->count();

            $roleCounts = WorkspaceMember::query()
                ->selectRaw('team_role, COUNT(DISTINCT admin_user_id) as total')
                ->groupBy('team_role')
                ->pluck('total', 'team_role')
                ->all();

            $recentActivities = WorkspaceActivity::query()
                ->with(['actor:id,name,email', 'workspace:id,name', 'board:id,title'])
                ->latest('created_at')
                ->take(10)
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
                ->values();

            $monitoring = [
                'total_workspaces' => $totalWorkspaces,
                'total_boards' => $totalBoards,
                'open_cards' => $openCards,
                'overdue_cards' => $overdueCards,
                'role_counts' => $roleCounts,
                'recent_activities' => $recentActivities,
            ];
        }

        $staffUsers = AdminUser::query()
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role'])
            ->map(fn (AdminUser $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role,
            ])
            ->values();

        return Inertia::render('Admin/Workspace/Index', [
            'workspaces' => $workspaces,
            'starredBoards' => $starredBoards,
            'monitoring' => $monitoring,
            'staffUsers' => $staffUsers,
            'canCreateWorkspace' => $canCreateWorkspace,
            'canMonitorAll' => $canMonitorAll,
            'teamRoles' => Workspace::TEAM_ROLES,
            'accessRoles' => Workspace::ACCESS_ROLES,
            'coverThemes' => WorkspaceBoard::COVER_THEMES,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($admin->isSuperAdmin() || $admin->hasPermission('manage_workspaces'), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'accent_color' => ['nullable', 'string', 'max:32'],
            'team_role' => ['nullable', 'string', 'in:' . implode(',', Workspace::TEAM_ROLES)],
        ]);

        $baseSlug = Str::slug($validated['name']) ?: 'workspace';
        $slug = $baseSlug;
        $suffix = 1;
        while (Workspace::where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$suffix}";
            $suffix++;
        }

        $workspace = Workspace::create([
            'name' => trim($validated['name']),
            'slug' => $slug,
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'accent_color' => $validated['accent_color'] ?: 'amber',
            'created_by' => $admin->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $admin->id,
            'access_role' => 'owner',
            'team_role' => $validated['team_role'] ?? ($admin->isSuperAdmin() ? 'Admin' : 'Team Lead'),
        ]);

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $admin->id,
            'action' => 'created_workspace',
            'meta' => ['name' => $workspace->name],
        ]);

        return back()->with('success', "Workspace \"{$workspace->name}\" created.");
    }

    public function update(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManage($admin), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'accent_color' => ['nullable', 'string', 'max:32'],
        ]);

        $workspace->update([
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'accent_color' => $validated['accent_color'] ?: $workspace->accent_color,
        ]);

        return back()->with('success', 'Workspace updated.');
    }

    public function destroy(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManage($admin), 403);

        $workspace->delete();

        return back()->with('success', 'Workspace deleted.');
    }

    public function addMember(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManage($admin), 403);

        $validated = $request->validate([
            'admin_user_id' => ['required', 'integer', 'exists:admin_users,id'],
            'access_role' => ['required', 'string', 'in:' . implode(',', Workspace::ACCESS_ROLES)],
            'team_role' => ['required', 'string', 'in:' . implode(',', Workspace::TEAM_ROLES)],
        ]);

        $member = WorkspaceMember::updateOrCreate(
            [
                'workspace_id' => $workspace->id,
                'admin_user_id' => $validated['admin_user_id'],
            ],
            [
                'access_role' => $validated['access_role'],
                'team_role' => $validated['team_role'],
            ]
        );

        $targetUser = AdminUser::find($validated['admin_user_id']);
        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $admin->id,
            'action' => 'added_workspace_member',
            'meta' => [
                'member_name' => $targetUser?->name,
                'access_role' => $member->access_role,
                'team_role' => $member->team_role,
            ],
        ]);

        return back()->with('success', 'Member added to workspace.');
    }

    public function updateMember(Request $request, Workspace $workspace, WorkspaceMember $member): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManage($admin), 403);
        abort_unless($member->workspace_id === $workspace->id, 404);

        $validated = $request->validate([
            'access_role' => ['required', 'string', 'in:' . implode(',', Workspace::ACCESS_ROLES)],
            'team_role' => ['required', 'string', 'in:' . implode(',', Workspace::TEAM_ROLES)],
        ]);

        $member->update($validated);

        return back()->with('success', 'Member role updated.');
    }

    public function removeMember(Request $request, Workspace $workspace, WorkspaceMember $member): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManage($admin), 403);
        abort_unless($member->workspace_id === $workspace->id, 404);

        $member->delete();

        return back()->with('success', 'Member removed from workspace.');
    }
}
