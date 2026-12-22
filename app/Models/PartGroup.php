<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

class PartGroup extends Model
{
    protected $fillable = ['name', 'sort'];

    public function types(): HasMany
    {
        return $this->hasMany(PartType::class);
    }

    public function parts(): HasManyThrough
    {
        return $this->hasManyThrough(Part::class, PartType::class);
    }
}
