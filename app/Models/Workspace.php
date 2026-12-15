<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Workspace extends Model
{
    public const ACCESS_ROLES = ['owner', 'member', 'viewer'];

    public const TEAM_ROLES = [
        'Admin',
        'Team Lead',
        'Backend Dev',
        'Frontend Dev',
        'UI/UX Designer',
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

    public function boards(): HasMany
    {
        return $this->hasMany(WorkspaceBoard::class)->orderByDesc('is_starred')->orderBy('title');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(WorkspaceActivity::class)->latest('created_at');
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

    public function canManage(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return true;
        }

        $membership = $this->membershipFor($user);

        return $membership !== null && $membership->access_role === 'owner';
    }
}
