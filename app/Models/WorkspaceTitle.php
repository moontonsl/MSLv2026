<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkspaceTitle extends Model
{
    public const COLOR_OPTIONS = [
        'amber',
        'emerald',
        'sky',
        'violet',
        'pink',
        'rose',
        'cyan',
        'orange',
        'zinc',
    ];

    protected $fillable = [
        'workspace_id',
        'name',
        'color',
        'created_by',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(AdminUser::class, 'created_by');
    }
}
