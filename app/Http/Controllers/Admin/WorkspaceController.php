<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminUser;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceMember;
use App\Models\WorkspaceTitle;
use App\Support\WorkspaceActorResolver;
use App\Support\WorkspaceProgressReportWorkbook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WorkspaceController extends Controller
{
    private const DEFAULT_TITLE_PALETTE = [
        'sky',
        'emerald',
        'pink',
        'violet',
        'cyan',
        'orange',
        'amber',
        'rose',
    ];

    public function index(Request $request): Response
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        $isSuperAdmin = $admin->isSuperAdmin();
        $canMonitorAll = $isSuperAdmin || $admin->hasPermission('monitor_workspaces');
        $canCreateWorkspace = $isSuperAdmin;

        $payload = WorkspaceActorResolver::buildHubPayload($admin);

        return Inertia::render('Admin/Workspace/Index', [
            'workspaces' => $payload['workspaces'],
            'starredBoards' => $payload['starredBoards'],
            'monitoring' => $payload['monitoring'],
            'overview' => $payload['overview'],
            'actorRole' => $payload['actorRole'],
            'projectUrlPrefix' => '/admin/workspaces',
            'isSuperAdmin' => $isSuperAdmin,
            'canCreateWorkspace' => $canCreateWorkspace,
            'canMonitorAll' => $canMonitorAll,
            'memberAccessRoles' => Workspace::MEMBER_ACCESS_ROLES,
            'titleColors' => WorkspaceTitle::COLOR_OPTIONS,
            'coverThemes' => WorkspaceBoard::COVER_THEMES,
        ]);
    }

    /**
     * Export an Excel (.xlsx) team progress report for this department (or a single project via ?board_id=).
     * Accessible only to the department's Team Leader (and Super Admin).
     */
    public function exportProgress(
        Request $request,
        Workspace $workspace,
        WorkspaceProgressReportWorkbook $workbook,
    ): StreamedResponse {
        $actor = WorkspaceActorResolver::resolve($request);
        abort_unless(
            $actor !== null && $workspace->canManageMembers($actor),
            403,
            'Only the department Team Leader or Super Admin can export the team progress report.'
        );

        $board = null;
        if ($request->filled('board_id')) {
            $board = WorkspaceBoard::query()
                ->where('workspace_id', $workspace->id)
                ->findOrFail((int) $request->query('board_id'));
        }

        return $workbook->download($workspace, $actor, $board);
    }

    /**
     * Resolve the acting AdminUser and check whether they are a Super Admin or a Team Leader of any department.
     */
    private function resolveMemberManager(Request $request): AdminUser
    {
        $actor = WorkspaceActorResolver::resolve($request);
        abort_unless($actor !== null, 403);

        if ($actor->isSuperAdmin()) {
            return $actor;
        }

        $isTeamLeader = WorkspaceMember::query()
            ->where('admin_user_id', $actor->id)
            ->where(function ($q) {
                $q->where('is_team_leader', true)
                    ->orWhere('access_role', 'owner');
            })
            ->exists();

        abort_unless($isTeamLeader, 403, 'Only Super Admins and Team Leaders can search or add team members.');

        return $actor;
    }

    /**
     * Unified user search across Admin Accounts, Outside Hired Accounts, and Portal Users.
     */
    public function searchUsers(Request $request): JsonResponse
    {
        $this->resolveMemberManager($request);

        $q = trim((string) $request->query('q', ''));
        $results = [];
        $seenEmails = [];

        $adminQuery = AdminUser::query()->orderBy('name');
        if ($q !== '') {
            $adminQuery->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('role', 'like', "%{$q}%");
            });
        }

        foreach ($adminQuery->limit(25)->get(['id', 'portal_user_id', 'name', 'email', 'role', 'account_source']) as $au) {
            // Super Admins oversee departments/projects and cannot be assigned as Team Leaders or task assignees
            if ($au->isSuperAdmin()) {
                continue;
            }

            $emailKey = mb_strtolower(trim((string) $au->email));
            if ($emailKey !== '') {
                $seenEmails[$emailKey] = true;
            }

            $source = $au->account_source ?: 'admin';
            $badge = match ($source) {
                'outside' => 'Outside Hire',
                'portal' => 'Linked Portal',
                default => $au->role ? "Admin · {$au->role}" : 'Admin Account',
            };

            $results[] = [
                'key' => "admin:{$au->id}",
                'source' => $source,
                'admin_user_id' => $au->id,
                'portal_user_id' => $au->portal_user_id,
                'name' => $au->name,
                'email' => $au->email,
                'username' => null,
                'badge' => $badge,
                'subtitle' => $au->email,
            ];
        }

        $portalQuery = User::query()
            ->whereNotNull('email')
            ->where('email', '!=', '')
            ->orderBy('name');

        if ($q !== '') {
            $portalQuery->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('username', 'like', "%{$q}%")
                    ->orWhere('ml_ign', 'like', "%{$q}%")
                    ->orWhere('university', 'like', "%{$q}%");
            });
        }

        foreach ($portalQuery->limit(20)->get(['id', 'name', 'email', 'username', 'user_type', 'university']) as $pu) {
            $emailKey = mb_strtolower(trim((string) $pu->email));
            if ($emailKey !== '' && isset($seenEmails[$emailKey])) {
                continue;
            }
            if ($emailKey !== '') {
                $seenEmails[$emailKey] = true;
            }

            $roleLabel = $pu->user_type ?: 'Student';
            $subtitleParts = array_filter([
                $pu->username ? "@{$pu->username}" : null,
                $pu->email,
                $pu->university ?: null,
            ]);

            $results[] = [
                'key' => "portal:{$pu->id}",
                'source' => 'portal',
                'admin_user_id' => null,
                'portal_user_id' => $pu->id,
                'name' => $pu->name ?: ($pu->username ?: $pu->email),
                'email' => $pu->email,
                'username' => $pu->username,
                'badge' => "Portal · {$roleLabel}",
                'subtitle' => implode(' · ', $subtitleParts),
            ];
        }

        return response()->json([
            'users' => array_slice($results, 0, 25),
        ]);
    }

    /**
     * Quick-create an outside / newly hired non-ML user so they can be assigned to any department.
     */
    public function quickCreateUser(Request $request): JsonResponse
    {
        $this->resolveMemberManager($request);

        $request->merge([
            'email' => mb_strtolower(trim((string) $request->input('email'))),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:admin_users,email'],
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ]);

        $user = AdminUser::create([
            'name' => trim($validated['name']),
            'email' => $validated['email'],
            'password' => $validated['password'],
            'role' => 'Workspace Member',
            'account_source' => 'outside',
            'permissions' => ['access_workspace'],
        ]);

        return response()->json([
            'user' => [
                'key' => "admin:{$user->id}",
                'source' => 'outside',
                'admin_user_id' => $user->id,
                'portal_user_id' => null,
                'name' => $user->name,
                'email' => $user->email,
                'username' => null,
                'badge' => 'Outside Hire',
                'subtitle' => $user->email,
            ],
            'message' => "Account for {$user->name} created and ready to assign.",
        ], 201);
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($admin->isSuperAdmin(), 403, 'Only Super Admins can create departments.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'accent_color' => ['nullable', 'string', 'max:32'],
            'team_leader_admin_user_id' => ['nullable', 'integer', 'exists:admin_users,id'],
            'team_leader_portal_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'initial_titles' => ['nullable', 'array', 'max:25'],
            'initial_titles.*' => ['nullable', 'string', 'max:80'],
        ]);

        $workspace = DB::transaction(function () use ($validated, $admin) {
            $baseSlug = Str::slug($validated['name']) ?: 'department';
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
                'accent_color' => ($validated['accent_color'] ?? null) ?: 'amber',
                'created_by' => $admin->id,
            ]);

            // Create optional initial custom member titles for this department
            $titles = collect($validated['initial_titles'] ?? [])
                ->map(fn ($t) => trim((string) $t))
                ->filter(fn (string $t) => $t !== '' && ! in_array(mb_strtolower($t), ['team leader', 'team lead'], true))
                ->unique(fn (string $t) => mb_strtolower($t))
                ->values();

            foreach ($titles as $index => $titleName) {
                WorkspaceTitle::create([
                    'workspace_id' => $workspace->id,
                    'name' => $titleName,
                    'color' => self::DEFAULT_TITLE_PALETTE[$index % count(self::DEFAULT_TITLE_PALETTE)],
                    'created_by' => $admin->id,
                ]);
            }

            // Optionally assign the 1 Team Leader during creation
            $leaderAdminId = $validated['team_leader_admin_user_id'] ?? null;
            $leaderPortalId = $validated['team_leader_portal_user_id'] ?? null;

            if ($leaderAdminId || $leaderPortalId) {
                $leaderUser = $this->resolveOrProvisionAdminUser($leaderAdminId, $leaderPortalId);
                $this->setDepartmentTeamLeader($workspace, $leaderUser, $admin);
            }

            WorkspaceActivity::create([
                'workspace_id' => $workspace->id,
                'admin_user_id' => $admin->id,
                'action' => 'created_workspace',
                'meta' => ['name' => $workspace->name],
            ]);

            return $workspace;
        });

        return back()->with('success', "Department \"{$workspace->name}\" created.");
    }

    public function update(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManageDepartment($admin), 403, 'Only Super Admins can update departments.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'accent_color' => ['nullable', 'string', 'max:32'],
        ]);

        $workspace->update([
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'accent_color' => ($validated['accent_color'] ?? null) ?: $workspace->accent_color,
        ]);

        return back()->with('success', 'Department updated.');
    }

    public function destroy(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManageDepartment($admin), 403, 'Only Super Admins can delete departments.');

        $workspace->delete();

        return back()->with('success', 'Department deleted.');
    }

    /**
     * Assign or replace the single Team Leader for a department (Super Admin ONLY).
     */
    public function assignTeamLeader(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManageDepartment($admin), 403, 'Only Super Admins can assign a Team Leader.');

        $validated = $request->validate([
            'admin_user_id' => ['nullable', 'integer', 'exists:admin_users,id', 'required_without:portal_user_id'],
            'portal_user_id' => ['nullable', 'integer', 'exists:users,id', 'required_without:admin_user_id'],
        ]);

        $leaderUser = DB::transaction(function () use ($workspace, $validated, $admin) {
            $targetUser = $this->resolveOrProvisionAdminUser(
                $validated['admin_user_id'] ?? null,
                $validated['portal_user_id'] ?? null,
            );

            if ($targetUser->isSuperAdmin()) {
                return null;
            }

            $this->setDepartmentTeamLeader($workspace, $targetUser, $admin);

            return $targetUser;
        });

        if (! $leaderUser) {
            return back()->withErrors([
                'member' => 'Super Admins cannot be assigned as a department Team Leader.',
            ]);
        }

        return back()->with('success', "{$leaderUser->name} assigned as Team Leader of \"{$workspace->name}\".");
    }

    /**
     * Remove the current Team Leader from a department (Super Admin ONLY).
     */
    public function removeTeamLeader(Request $request, Workspace $workspace): RedirectResponse
    {
        /** @var AdminUser $admin */
        $admin = $request->user('admin');
        abort_unless($workspace->canManageDepartment($admin), 403, 'Only Super Admins can remove a Team Leader.');

        $leader = $workspace->members()->where('is_team_leader', true)->first();
        if ($leader) {
            $leaderName = $leader->adminUser?->name ?? 'Team Leader';
            $leader->delete();

            WorkspaceActivity::create([
                'workspace_id' => $workspace->id,
                'admin_user_id' => $admin->id,
                'action' => 'removed_team_leader',
                'meta' => ['member_name' => $leaderName],
            ]);
        }

        return back()->with('success', 'Team Leader removed from department.');
    }

    /**
     * Create a per-department custom job description (Super Admin or Department Team Leader, requires Team Leader first).
     */
    public function storeTitle(Request $request, Workspace $workspace): RedirectResponse
    {
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can create job descriptions.');

        if (! $workspace->hasTeamLeader()) {
            return back()->withErrors([
                'title' => 'Please assign a Team Leader for this department before adding job descriptions.',
            ]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'color' => ['nullable', 'string', Rule::in(WorkspaceTitle::COLOR_OPTIONS)],
        ]);

        $name = trim($validated['name']);
        if (in_array(mb_strtolower($name), ['team leader', 'team lead'], true)) {
            return back()->withErrors([
                'title' => '"Team Leader" is reserved for the single department Team Leader slot.',
            ]);
        }

        $exists = $workspace->titles()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            return back()->withErrors([
                'title' => "Job description \"{$name}\" already exists in this department.",
            ]);
        }

        $existingCount = $workspace->titles()->count();
        WorkspaceTitle::create([
            'workspace_id' => $workspace->id,
            'name' => $name,
            'color' => ($validated['color'] ?? null) ?: self::DEFAULT_TITLE_PALETTE[$existingCount % count(self::DEFAULT_TITLE_PALETTE)],
            'created_by' => $admin->id,
        ]);

        return back()->with('success', "Job description \"{$name}\" added to {$workspace->name}.");
    }

    /**
     * Delete a per-department custom job description (Super Admin or Department Team Leader).
     */
    public function destroyTitle(Request $request, Workspace $workspace, WorkspaceTitle $title): RedirectResponse
    {
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can delete job descriptions.');
        abort_unless($title->workspace_id === $workspace->id, 404);

        $title->delete();

        return back()->with('success', 'Job description removed.');
    }

    /**
     * Add a member with a job description to a department (Super Admin or Department Team Leader, requires Team Leader first).
     */
    public function addMember(Request $request, Workspace $workspace): RedirectResponse
    {
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can add department members.');

        if (! $workspace->hasTeamLeader()) {
            return back()->withErrors([
                'member' => 'Please assign a Team Leader for this department before adding members.',
            ]);
        }

        $validated = $request->validate([
            'admin_user_id' => ['nullable', 'integer', 'exists:admin_users,id', 'required_without:portal_user_id'],
            'portal_user_id' => ['nullable', 'integer', 'exists:users,id', 'required_without:admin_user_id'],
            'access_role' => ['required', 'string', Rule::in(Workspace::MEMBER_ACCESS_ROLES)],
            'team_role' => ['required', 'string', 'max:80'],
        ]);

        $titleName = trim($validated['team_role']);
        if (in_array(mb_strtolower($titleName), ['team leader', 'team lead'], true)) {
            return back()->withErrors([
                'team_role' => 'Use the Team Leader section to assign the department Team Leader (1 per department).',
            ]);
        }

        $targetUser = $this->resolveOrProvisionAdminUser(
            $validated['admin_user_id'] ?? null,
            $validated['portal_user_id'] ?? null,
        );

        if ($targetUser->isSuperAdmin()) {
            return back()->withErrors([
                'member' => 'Super Admins oversee departments and cannot be added as department members or task assignees.',
            ]);
        }

        $existingLeader = $workspace->members()
            ->where('admin_user_id', $targetUser->id)
            ->where('is_team_leader', true)
            ->first();

        if ($existingLeader) {
            return back()->withErrors([
                'member' => "{$targetUser->name} is already assigned as the Team Leader of this department.",
            ]);
        }

        // Auto-save custom title into workspace_titles if not yet registered
        $titleExists = $workspace->titles()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($titleName)])
            ->exists();

        if (! $titleExists) {
            $count = $workspace->titles()->count();
            WorkspaceTitle::create([
                'workspace_id' => $workspace->id,
                'name' => $titleName,
                'color' => self::DEFAULT_TITLE_PALETTE[$count % count(self::DEFAULT_TITLE_PALETTE)],
                'created_by' => $admin->id,
            ]);
        }

        $member = WorkspaceMember::updateOrCreate(
            [
                'workspace_id' => $workspace->id,
                'admin_user_id' => $targetUser->id,
            ],
            [
                'access_role' => $validated['access_role'],
                'is_team_leader' => false,
                'team_role' => $titleName,
            ]
        );

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $admin->id,
            'action' => 'added_workspace_member',
            'meta' => [
                'member_name' => $targetUser->name,
                'access_role' => $member->access_role,
                'team_role' => $member->team_role,
            ],
        ]);

        return back()->with('success', "{$targetUser->name} added as {$member->team_role}.");
    }

    public function updateMember(Request $request, Workspace $workspace, WorkspaceMember $member): RedirectResponse
    {
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can update member roles or access.');
        abort_unless($member->workspace_id === $workspace->id, 404);

        if ($member->is_team_leader) {
            return back()->withErrors([
                'member' => 'Only Super Admins can change or replace the department Team Leader.',
            ]);
        }

        $validated = $request->validate([
            'access_role' => ['required', 'string', Rule::in(Workspace::MEMBER_ACCESS_ROLES)],
            'team_role' => ['required', 'string', 'max:80'],
        ]);

        $titleName = trim($validated['team_role']);
        if (in_array(mb_strtolower($titleName), ['team leader', 'team lead'], true)) {
            return back()->withErrors([
                'team_role' => 'Use the Team Leader section to promote a member to Team Leader.',
            ]);
        }

        $member->update([
            'access_role' => $validated['access_role'],
            'team_role' => $titleName,
        ]);

        return back()->with('success', 'Member job description and access updated.');
    }

    public function removeMember(Request $request, Workspace $workspace, WorkspaceMember $member): RedirectResponse
    {
        $admin = WorkspaceActorResolver::resolve($request);
        abort_unless($admin !== null && $workspace->canManageMembers($admin), 403, 'Only Super Admins or this department\'s Team Leader can remove department members.');
        abort_unless($member->workspace_id === $workspace->id, 404);

        if ($member->is_team_leader && ! $admin->isSuperAdmin()) {
            abort(403, 'Only Super Admins can remove a department Team Leader.');
        }

        $member->delete();

        return back()->with('success', 'Member removed from department.');
    }

    /**
     * Resolve an existing AdminUser or provision one from an existing Portal User account.
     */
    private function resolveOrProvisionAdminUser(?int $adminUserId, ?int $portalUserId): AdminUser
    {
        if ($adminUserId) {
            $adminUser = AdminUser::findOrFail($adminUserId);
            $this->ensureWorkspaceAccessPermission($adminUser);

            return $adminUser;
        }

        $portalUser = User::findOrFail($portalUserId);
        $normalizedEmail = mb_strtolower(trim((string) $portalUser->email));
        if ($normalizedEmail === '') {
            $normalizedEmail = "portal-user-{$portalUser->id}@msl.local";
        }

        $existing = AdminUser::query()
            ->where('portal_user_id', $portalUser->id)
            ->orWhereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->first();

        if ($existing) {
            if (! $existing->portal_user_id) {
                $existing->portal_user_id = $portalUser->id;
                $existing->save();
            }
            $this->ensureWorkspaceAccessPermission($existing);

            return $existing;
        }

        $rawPassword = $portalUser->getRawOriginal('password');
        $passwordToStore = is_string($rawPassword) && $rawPassword !== ''
            ? $rawPassword
            : Hash::make(Str::random(16));

        return AdminUser::create([
            'portal_user_id' => $portalUser->id,
            'name' => $portalUser->name ?: ($portalUser->username ?: $normalizedEmail),
            'email' => $normalizedEmail,
            'password' => $passwordToStore,
            'role' => 'Workspace Member',
            'account_source' => 'portal',
            'permissions' => ['access_workspace'],
        ]);
    }

    private function ensureWorkspaceAccessPermission(AdminUser $user): void
    {
        if ($user->isSuperAdmin()) {
            return;
        }

        $perms = $user->permissions ?? [];
        if (! in_array('access_workspace', $perms, true)) {
            $perms[] = 'access_workspace';
            $user->permissions = array_values(array_unique($perms));
            $user->save();
        }
    }

    /**
     * Enforce strictly 1 Team Leader per department.
     */
    private function setDepartmentTeamLeader(Workspace $workspace, AdminUser $leaderUser, AdminUser $actor): void
    {
        // Demote any existing Team Leader in this department to a regular member
        $previousLeaders = $workspace->members()
            ->where('is_team_leader', true)
            ->where('admin_user_id', '!=', $leaderUser->id)
            ->get();

        $fallbackTitle = $workspace->titles()->value('name') ?: 'Member';

        foreach ($previousLeaders as $prev) {
            $prev->update([
                'is_team_leader' => false,
                'access_role' => 'member',
                'team_role' => in_array(mb_strtolower((string) $prev->team_role), ['team leader', 'team lead'], true)
                    ? $fallbackTitle
                    : $prev->team_role,
            ]);
        }

        WorkspaceMember::updateOrCreate(
            [
                'workspace_id' => $workspace->id,
                'admin_user_id' => $leaderUser->id,
            ],
            [
                'access_role' => 'owner',
                'is_team_leader' => true,
                'team_role' => Workspace::TEAM_LEADER_TITLE,
            ]
        );

        WorkspaceActivity::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $actor->id,
            'action' => 'assigned_team_leader',
            'meta' => [
                'member_name' => $leaderUser->name,
            ],
        ]);
    }
}
