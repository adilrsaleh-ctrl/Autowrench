<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Bay extends Model
{
    protected $fillable = ['name', 'active', 'sort'];
    protected $casts = ['active' => 'boolean'];
}
