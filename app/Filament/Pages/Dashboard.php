<?php

namespace App\Filament\Pages;

use Filament\Pages\Dashboard as BaseDashboard;

class Dashboard extends BaseDashboard
{
    public static function canAccess(): bool
    {
        return (bool) auth()->user()?->can('dashboard.view');
    }

    public function getTitle(): string
    {
        $h = (int) now()->format('G');
        $greet = $h < 12 ? __('Good morning') : ($h < 17 ? __('Good afternoon') : __('Good evening'));

        return $greet . ', ' . explode(' ', auth()->user()->name)[0];
    }

    public function getColumns(): int|string|array
    {
        return ['default' => 1, 'md' => 2];
    }
}
