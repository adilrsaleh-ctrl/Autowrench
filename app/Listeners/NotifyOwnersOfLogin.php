<?php

namespace App\Listeners;

use App\Models\User;
use Filament\Notifications\Notification;
use Illuminate\Auth\Events\Login;

/** The owner asked to be told every time a staff member logs in. */
class NotifyOwnersOfLogin
{
    public function handle(Login $event): void
    {
        $user = $event->user;
        if (! $user instanceof User) {
            return;
        }
        $user->forceFill(['last_login_at' => now()])->saveQuietly();
        if ($user->is_owner) {
            return;
        }
        Notification::make()
            ->title(__(':name logged in', ['name' => $user->name]))
            ->body(__(':role · :time', ['role' => __($user->role), 'time' => now()->format('d M Y H:i')]))
            ->icon('heroicon-o-arrow-right-on-rectangle')
            ->sendToDatabase(User::owners()->get());
    }
}
