<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WorkspaceCard extends Model
{
    public const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

    protected $fillable = [
        'list_id',
        'board_id',
        'title',
        'description',
        'position',
        'priority',
        'labels',
        'assignee_ids',
        'due_date',
        'cover_color',
        'created_by',
        'is_archived',
    ];

    protected $casts = [
        'position' => 'integer',
        'labels' => 'array',
        'assignee_ids' => 'array',
        'due_date' => 'datetime',
        'is_archived' => 'boolean',
    ];

    public function list(): BelongsTo
    {
        return $this->belongsTo(WorkspaceList::class, 'list_id');
    }

    public function board(): BelongsTo
    {
        return $this->belongsTo(WorkspaceBoard::class, 'board_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(AdminUser::class, 'created_by');
    }

    public function checklists(): HasMany
    {
        return $this->hasMany(WorkspaceCardChecklist::class, 'card_id')
            ->orderBy('position')
            ->orderBy('id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(WorkspaceCardComment::class, 'card_id')
            ->latest('created_at');
    }
}
