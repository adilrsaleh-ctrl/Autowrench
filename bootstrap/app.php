<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->redirectGuestsTo(fn ($request) => $request->is('portal', 'portal/*') ? route('portal.login') : route('filament.admin.auth.login'));
        $middleware->redirectUsersTo(fn ($request) => $request->is('portal', 'portal/*') ? route('portal.vehicles') : '/admin');
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
