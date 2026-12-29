<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WorkspaceBoard extends Model
{
    public const VISIBILITIES = ['workspace', 'private'];

    public const COVER_THEMES = [
        'gold-obsidian',
        'emerald-night',
        'sapphire-dusk',
        'violet-nebula',
        'crimson-ember',
        'cyan-matrix',
        'slate-carbon',
        'sunset-amber',
    ];

    protected $fillable = [
        'workspace_id',
        'title',
        'description',
        'visibility',
        'cover_theme',
        'is_starred',
        'is_archived',
        'created_by',
    ];

    protected $casts = [
        'is_starred' => 'boolean',
        'is_archived' => 'boolean',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(AdminUser::class, 'created_by');
    }

    public function members(): HasMany
    {
        return $this->hasMany(WorkspaceBoardMember::class, 'board_id');
    }

    public function lists(): HasMany
    {
        return $this->hasMany(WorkspaceList::class, 'board_id')
            ->where('is_archived', false)
            ->orderBy('position')
            ->orderBy('id');
    }

    public function cards(): HasMany
    {
        return $this->hasMany(WorkspaceCard::class, 'board_id')
            ->where('is_archived', false);
    }

    public function activities(): HasMany
    {
        return $this->hasMany(WorkspaceActivity::class, 'board_id')->latest('created_at');
    }

    public function boardMembershipFor(AdminUser $user): ?WorkspaceBoardMember
    {
        if ($this->relationLoaded('members')) {
            return $this->members->firstWhere('admin_user_id', $user->id);
        }

        return $this->members()->where('admin_user_id', $user->id)->first();
    }

    public function effectiveAccessRole(AdminUser $user): ?string
    {
        if ($user->isSuperAdmin()) {
            return 'super_admin';
        }

        $boardMember = $this->boardMembershipFor($user);
        if ($boardMember) {
            return $boardMember->access_role;
        }

        if ($this->visibility === 'workspace') {
            $wsMember = $this->workspace?->membershipFor($user);
            if ($wsMember) {
                return $wsMember->access_role;
            }
        }

        if ($user->hasPermission('monitor_workspaces')) {
            return 'viewer';
        }

        return null;
    }

    public function canView(AdminUser $user): bool
    {
        return $this->effectiveAccessRole($user) !== null;
    }

    public function isTeamLeader(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return false;
        }

        if ($this->effectiveAccessRole($user) === 'owner') {
            return true;
        }

        $wsMember = $this->workspace?->membershipFor($user);

        return $wsMember !== null && ($wsMember->is_team_leader || $wsMember->access_role === 'owner');
    }

    public function isRegularMember(AdminUser $user): bool
    {
        if ($user->isSuperAdmin() || $this->isTeamLeader($user)) {
            return false;
        }

        return $this->effectiveAccessRole($user) === 'member';
    }

    /**
     * Task execution / collaboration (Team Leader + Regular Department Members).
     * Super Admins cannot grab/execute tasks or mark subtasks done.
     */
    public function canEdit(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return false;
        }

        return $this->isTeamLeader($user) || $this->isRegularMember($user);
    }

    /**
     * Full task management (create approved tasks directly, edit title/description/assignees/due date,
     * add/remove checklist items, delete tasks): Super Admin + Team Leader ONLY.
     */
    public function canManageTasks(AdminUser $user): bool
    {
        return $user->isSuperAdmin() || $this->isTeamLeader($user);
    }

    /**
     * Reviewing tasks in "In Review" -> "Done" or returning them to "Backlog / Revision":
     * Department Team Leader ONLY.
     */
    public function canReviewTasks(AdminUser $user): bool
    {
        return $this->isTeamLeader($user);
    }

    /**
     * Approving or rejecting member-proposed tasks: Super Admin OR Department Team Leader.
     */
    public function canApproveTaskProposals(AdminUser $user): bool
    {
        return $user->isSuperAdmin() || $this->isTeamLeader($user);
    }

    /**
     * Proposing a new task for Team Leader / Super Admin approval: Regular Department Members.
     */
    public function canProposeTask(AdminUser $user): bool
    {
        return $this->isRegularMember($user);
    }

    /**
     * Anyone who can submit the Create Task form (Super Admin & Team Leader create approved tasks;
     * Regular Members submit tasks for approval).
     */
    public function canCreateTask(AdminUser $user): bool
    {
        return $this->canManageTasks($user) || $this->canProposeTask($user);
    }

    public function canManage(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return true;
        }

        return $this->isTeamLeader($user);
    }
}
