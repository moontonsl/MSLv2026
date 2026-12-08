<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AwardNomination extends Model
{
    protected $fillable = [
        'user_id',
        'ml_id',
        'ml_server',
        'ml_ign',
        'award_id',
        'award_type',
        'nominator_name',
        'nominee_name',
        'reason',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
