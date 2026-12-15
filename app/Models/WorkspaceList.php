<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WorkspaceList extends Model
{
    protected $fillable = [
        'board_id',
        'title',
        'position',
        'is_archived',
    ];

    protected $casts = [
        'position' => 'integer',
        'is_archived' => 'boolean',
    ];

    public function board(): BelongsTo
    {
        return $this->belongsTo(WorkspaceBoard::class, 'board_id');
    }

    public function cards(): HasMany
    {
        return $this->hasMany(WorkspaceCard::class, 'list_id')
            ->where('is_archived', false)
            ->orderBy('position')
            ->orderBy('id');
    }
}
