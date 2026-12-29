<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Workspace extends Model
{
    public const ACCESS_ROLES = ['owner', 'member', 'viewer'];

    public const MEMBER_ACCESS_ROLES = ['member', 'viewer'];

    public const TEAM_LEADER_TITLE = 'Team Leader';

    public const TEAM_ROLES = [
        'Admin',
        'Team Leader',
        'Team Lead',
        'Member',
    ];

    protected $fillable = [
        'name',
        'slug',
        'description',
        'accent_color',
        'icon',
        'created_by',
        'is_archived',
    ];

    protected $casts = [
        'is_archived' => 'boolean',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(AdminUser::class, 'created_by');
    }

    public function members(): HasMany
    {
        return $this->hasMany(WorkspaceMember::class);
    }

    public function titles(): HasMany
    {
        return $this->hasMany(WorkspaceTitle::class)->orderBy('name');
    }

    public function boards(): HasMany
    {
        return $this->hasMany(WorkspaceBoard::class)->orderByDesc('is_starred')->orderBy('title');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(WorkspaceActivity::class)->latest('created_at');
    }

    public function teamLeader(): ?WorkspaceMember
    {
        if ($this->relationLoaded('members')) {
            return $this->members->firstWhere('is_team_leader', true);
        }

        return $this->members()->where('is_team_leader', true)->first();
    }

    public function hasTeamLeader(): bool
    {
        return $this->teamLeader() !== null;
    }

    public function membershipFor(AdminUser $user): ?WorkspaceMember
    {
        if ($this->relationLoaded('members')) {
            return $this->members->firstWhere('admin_user_id', $user->id);
        }

        return $this->members()->where('admin_user_id', $user->id)->first();
    }

    public function canMonitor(AdminUser $user): bool
    {
        return $user->isSuperAdmin() || $user->hasPermission('monitor_workspaces');
    }

    public function canView(AdminUser $user): bool
    {
        if ($this->canMonitor($user)) {
            return true;
        }

        return $this->membershipFor($user) !== null;
    }

    public function canEdit(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return true;
        }

        $membership = $this->membershipFor($user);

        return $membership !== null && in_array($membership->access_role, ['owner', 'member'], true);
    }

    /**
     * Super Admin ONLY: create/edit/delete departments and assign/replace/remove Team Leader.
     */
    public function canManageDepartment(AdminUser $user): bool
    {
        return $user->isSuperAdmin();
    }

    /**
     * Super Admin OR assigned Team Leader of this department:
     * manage department Job Descriptions and add/update/remove department members.
     */
    public function canManageMembers(AdminUser $user): bool
    {
        return $this->canManage($user);
    }

    /**
     * Board & workspace operational management: Super Admin or assigned Team Leader (owner).
     */
    public function canManage(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return true;
        }

        $membership = $this->membershipFor($user);

        return $membership !== null && ($membership->is_team_leader || $membership->access_role === 'owner');
    }
}
