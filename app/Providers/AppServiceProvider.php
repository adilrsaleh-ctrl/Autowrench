<?php

namespace App\Providers;

use App\Listeners\NotifyOwnersOfLogin;
use App\Models\User;
use Illuminate\Auth\Events\Login;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
    }

    public function boot(): void
    {
        // Owners can do everything.
        Gate::before(fn (User $user) => $user->is_owner ? true : null);

        Event::listen(Login::class, NotifyOwnersOfLogin::class);

        Model::preventLazyLoading(! app()->isProduction());

        if (app()->isProduction()) {
            URL::forceScheme('https');
        }
    }
}
