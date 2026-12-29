<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WorkspaceCard extends Model
{
    public const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

    public const APPROVAL_APPROVED = 'approved';

    public const APPROVAL_PENDING = 'pending_approval';

    public const DELIVERABLE_TYPES = ['link', 'attachment', 'notes'];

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
        'approval_status',
        'approved_by',
        'approved_at',
        'revision_note',
        'reference_links',
        'reference_attachments',
        'required_deliverables',
        'deliverable_instructions',
        'submission_links',
        'submission_attachments',
        'submission_notes',
        'submitted_by',
        'submitted_at',
        'created_by',
        'is_archived',
    ];

    protected $casts = [
        'position' => 'integer',
        'labels' => 'array',
        'assignee_ids' => 'array',
        'due_date' => 'datetime',
        'approved_at' => 'datetime',
        'reference_links' => 'array',
        'reference_attachments' => 'array',
        'required_deliverables' => 'array',
        'submission_links' => 'array',
        'submission_attachments' => 'array',
        'submitted_at' => 'datetime',
        'is_archived' => 'boolean',
    ];

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(AdminUser::class, 'submitted_by');
    }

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
