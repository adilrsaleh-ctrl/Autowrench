<?php

use App\Http\Controllers\Portal\HistoryController;
use App\Http\Controllers\Portal\LoginController;
use App\Http\Controllers\AppController;
use Illuminate\Support\Facades\Route;

// The AutoWrench app screens (public/app) and their server side
Route::get('/', [AppController::class, 'page']);
// addresses in messages sent to customers and fundis open the same app on the right screen
Route::get('portal/{ref}', [AppController::class, 'page'])->where('ref', '[A-Za-z0-9_\\-]{1,80}');
Route::get('r/{token}', [AppController::class, 'page'])->where('token', '[A-Za-z0-9]{6,64}');
Route::get('book', [AppController::class, 'page']);
Route::get('fundi', [AppController::class, 'page']);
Route::get('fundi/join', [AppController::class, 'page']);
Route::prefix('api')->group(function () {
    Route::get('boot', [AppController::class, 'boot']);
    Route::get('sync', [AppController::class, 'sync']);
    Route::post('login', [AppController::class, 'login']);
    Route::post('logout', [AppController::class, 'logout']);
    Route::post('owner-pin', [AppController::class, 'ownerPin']);
    Route::post('check-pin', [AppController::class, 'checkPin']);
    Route::post('put', [AppController::class, 'put'])->middleware('throttle:3000,1');
    Route::post('del', [AppController::class, 'del'])->middleware('throttle:300,1');
    Route::get('portal/{ref}', [AppController::class, 'portalHello'])->where('ref', '[A-Za-z0-9_\\-]{1,80}');
    Route::post('portal-open', [AppController::class, 'portalOpen']);
    Route::post('book', [AppController::class, 'book']);
    Route::get('link/{token}', [AppController::class, 'link'])->where('token', '[A-Za-z0-9]{6,64}');
    Route::post('fundi-join', [AppController::class, 'fundiJoin']);
    Route::post('fundi-login', [AppController::class, 'fundiLogin']);
    Route::post('fundi-logout', [AppController::class, 'fundiLogout']);
});

// Older customer page with SMS-code sign-in (service history), kept at /my
Route::prefix('my')->name('portal.')->middleware(\App\Http\Middleware\PortalLocale::class)->group(function () {
    Route::middleware('guest:customer')->group(function () {
        Route::get('login', [LoginController::class, 'show'])->name('login');
        Route::post('login', [LoginController::class, 'sendCode'])->name('send');
        Route::get('code', [LoginController::class, 'showCode'])->name('code');
        Route::post('code', [LoginController::class, 'verify'])->middleware('throttle:10,1')->name('verify');
    });
    Route::middleware('auth:customer')->group(function () {
        Route::post('logout', [LoginController::class, 'logout'])->name('logout');
        Route::get('/', [HistoryController::class, 'vehicles'])->name('vehicles');
        Route::get('vehicles/{vehicle}', [HistoryController::class, 'show'])->whereNumber('vehicle')->name('history');
        Route::get('vehicles/{vehicle}/service-history.pdf', [HistoryController::class, 'pdf'])->whereNumber('vehicle')->name('pdf');
    });
});
