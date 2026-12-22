<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Each staff member chooses English or Swahili in their profile. */
class SetLocale
{
    public function handle(Request $request, Closure $next)
    {
        $locale = $request->user()?->locale ?? session('locale', config('app.locale'));
        if (in_array($locale, ['en', 'sw'], true)) {
            app()->setLocale($locale);
        }

        return $next($request);
    }
}
