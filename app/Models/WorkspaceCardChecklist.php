<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkspaceCardChecklist extends Model
{
    protected $fillable = [
        'card_id',
        'title',
        'is_completed',
        'position',
    ];

    protected $casts = [
        'is_completed' => 'boolean',
        'position' => 'integer',
    ];

    public function card(): BelongsTo
    {
        return $this->belongsTo(WorkspaceCard::class, 'card_id');
    }
}
