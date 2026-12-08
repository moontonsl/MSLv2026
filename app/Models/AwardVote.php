<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AwardVote extends Model
{
    protected $fillable = [
        'user_id',
        'ml_id',
        'ml_server',
        'ml_ign',
        'category',
        'nominee_id',
        'nominee_key',
        'nominee_name',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function nominee(): BelongsTo
    {
        return $this->belongsTo(AwardNominee::class, 'nominee_id');
    }
}
