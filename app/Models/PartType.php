<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PartType extends Model
{
    protected $fillable = ['part_group_id', 'section', 'name', 'sort'];

    public function group(): BelongsTo
    {
        return $this->belongsTo(PartGroup::class, 'part_group_id');
    }

    public function parts(): HasMany
    {
        return $this->hasMany(Part::class);
    }
}
