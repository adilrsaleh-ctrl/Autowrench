<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CustomerLoginCode extends Model
{
    protected $fillable = ['customer_id', 'code_hash', 'expires_at', 'attempts', 'used_at'];
    protected $casts = ['expires_at' => 'datetime', 'used_at' => 'datetime'];
}
