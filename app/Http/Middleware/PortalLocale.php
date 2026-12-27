<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/** Portal language: ?lang=en|sw, else the last choice, else the customer's message language, else Kiswahili. */
class PortalLocale
{
    public function handle(Request $request, Closure $next)
    {
        if (in_array($request->query('lang'), ['en', 'sw'], true)) {
            $request->session()->put('portal.locale', $request->query('lang'));
        }
        app()->setLocale($request->session()->get('portal.locale') ?? Auth::guard('customer')->user()?->locale ?? 'sw');

        return $next($request);
    }
}
