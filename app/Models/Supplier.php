<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Supplier extends Model
{
    protected $fillable = ['name', 'contact', 'phone', 'email', 'payment_1', 'payment_1_details', 'payment_2', 'payment_2_details', 'notes'];

    public function parts(): HasMany
    {
        return $this->hasMany(Part::class);
    }
}
