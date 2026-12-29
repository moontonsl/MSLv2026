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

    /**
     * Task execution / board collaboration (move cards, edit cards, checklists, comments, lists).
     * Super Admins are view-only for task execution (they create departments, projects, Team Leaders, and tasks only).
     */
    public function canEdit(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return false;
        }

        return in_array($this->effectiveAccessRole($user), ['owner', 'member'], true);
    }

    /**
     * Creating, editing, commenting on, and deleting task cards (plus adding/removing checklist items):
     * Super Admin + Team Leader + Department Members.
     * Note: Moving/grabbing cards across columns and marking checklist items complete remain team-only (canEdit).
     */
    public function canManageTasks(AdminUser $user): bool
    {
        return $user->isSuperAdmin() || $this->canEdit($user);
    }

    public function canCreateTask(AdminUser $user): bool
    {
        return $this->canManageTasks($user);
    }

    public function canManage(AdminUser $user): bool
    {
        if ($user->isSuperAdmin()) {
            return true;
        }

        if ($this->effectiveAccessRole($user) === 'owner') {
            return true;
        }

        return $this->workspace?->canManage($user) ?? false;
    }
}
