<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/** Customers sign in to the portal with their phone and an SMS code (guard "customer"). */
class Customer extends Authenticatable
{
    protected $fillable = ['code', 'name', 'phone', 'phone_alt', 'email', 'locale', 'notes', 'total_spent', 'created_by'];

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
        static::saving(function (Customer $c) {
            $c->phone_alt = $c->phone_alt ? \App\Support\Phone::normalize($c->phone_alt) : null;
        });
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function ownerships(): HasMany
    {
        return $this->hasMany(VehicleOwner::class);
    }

    /** No passwords and no "remember me" for customers. */
    public function getAuthPassword(): string { return ''; }
    public function getRememberTokenName(): string { return ''; }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
