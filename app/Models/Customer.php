<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Customer extends Model
{
    protected $fillable = ['code', 'name', 'phone', 'email', 'locale', 'notes', 'total_spent', 'created_by'];

    protected static function booted(): void
    {
        static::creating(function (Customer $c) {
            if (! $c->code) {
                do {
                    $code = strtoupper(Str::random(6));
                } while (static::where('code', $code)->exists() || preg_match('/[O0I1]/', $code));
                $c->code = $code;
            }
            $c->created_by ??= auth()->id();
        });
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
