<?php

namespace App\Models;

use Filament\Models\Contracts\FilamentUser;
use Filament\Models\Contracts\HasName;
use Filament\Panel;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements FilamentUser, HasName
{
    use HasFactory, Notifiable, HasRoles;

    protected $fillable = ['name', 'email', 'phone', 'password', 'role', 'is_owner', 'active', 'locale', 'last_login_at'];

    protected $attributes = ['active' => true, 'is_owner' => false, 'locale' => 'en', 'role' => 'Technician'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_owner' => 'boolean',
            'active' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    public function canAccessPanel(Panel $panel): bool
    {
        return (bool) ($this->active ?? true);
    }

    public function getFilamentName(): string
    {
        return $this->name;
    }

    public function scopeOwners($q)
    {
        return $q->where('is_owner', true)->where('active', true);
    }
}
