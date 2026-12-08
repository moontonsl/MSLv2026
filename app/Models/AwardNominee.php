<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AwardNominee extends Model
{
    protected $fillable = [
        'category',
        'type',
        'name',
        'school',
        'image_path',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];

    protected $appends = [
        'image_url',
    ];

    public function votes(): HasMany
    {
        return $this->hasMany(AwardVote::class, 'nominee_id');
    }

    public function getImageUrlAttribute(): string
    {
        if (!empty($this->image_path)) {
            if (str_starts_with($this->image_path, 'http://')
                || str_starts_with($this->image_path, 'https://')
                || str_starts_with($this->image_path, '/')) {
                return $this->image_path;
            }

            return '/storage/' . ltrim($this->image_path, '/');
        }

        return $this->type === 'individual'
            ? '/Images/NetworkAwards/individual-nominee.png'
            : '/Images/NetworkAwards/org-nominee.png';
    }
}
