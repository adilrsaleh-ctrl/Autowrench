<?php

use App\Http\Controllers\Portal\HistoryController;
use App\Http\Controllers\Portal\LoginController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Customer portal
Route::prefix('portal')->name('portal.')->middleware(\App\Http\Middleware\PortalLocale::class)->group(function () {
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
