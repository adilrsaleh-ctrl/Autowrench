<?php

namespace App\Filament\Concerns;

use Illuminate\Database\Eloquent\Model;

/**
 * Resources set $viewPermission / $editPermission / $deletePermission.
 * Owners pass every check (Gate::before in AppServiceProvider).
 */
trait ChecksPermissions
{
    protected static function allows(?string $perm): bool
    {
        $u = auth()->user();

        return $u && ($perm === null || $u->can($perm));
    }

    public static function canViewAny(): bool
    {
        return static::allows(static::$viewPermission ?? null);
    }

    public static function canView(Model $record): bool
    {
        return static::canViewAny();
    }

    public static function canCreate(): bool
    {
        return static::allows(static::$editPermission ?? null);
    }

    public static function canEdit(Model $record): bool
    {
        return static::allows(static::$editPermission ?? null);
    }

    public static function canDelete(Model $record): bool
    {
        return static::allows(static::$deletePermission ?? static::$editPermission ?? null);
    }

    public static function canDeleteAny(): bool
    {
        return static::allows(static::$deletePermission ?? static::$editPermission ?? null);
    }
}
