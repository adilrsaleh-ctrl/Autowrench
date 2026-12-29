<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** The first version of the staff screens (Filament, at /backoffice) is switched off; the staff app is at /admin. */
class BackofficeOff
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless((bool) config('app.backoffice'), 404);
        return $next($request);
    }
}
