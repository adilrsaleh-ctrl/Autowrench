<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Service extends Model
{
    protected $fillable = ['category', 'name', 'minutes', 'price', 'bay_ids', 'part_types', 'active'];
    protected $casts = ['bay_ids' => 'array', 'part_types' => 'array', 'active' => 'boolean', 'price' => 'integer'];
}
