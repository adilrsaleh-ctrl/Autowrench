<?php

use App\Http\Controllers\Portal\HistoryController;
use App\Http\Controllers\Portal\LoginController;
use App\Http\Controllers\AppController;
use App\Http\Controllers\SiteController;
use Illuminate\Support\Facades\Route;

// The AutoWrench app screens (public/app) and their server side
// The public website for customers
Route::get('/', [SiteController::class, 'home']);
// private preview of the new website: only browsers that opened /preview see it
Route::get('preview', [SiteController::class, 'preview']);
Route::get('preview/off', [SiteController::class, 'previewOff']);
Route::get('services', [SiteController::class, 'services_']);
Route::get('parts', [SiteController::class, 'parts']);
Route::get('contact', [SiteController::class, 'contact']);
Route::get('sitemap.xml', [SiteController::class, 'sitemap']);
Route::get('robots.txt', [SiteController::class, 'robots']);
Route::get('login', [SiteController::class, 'login']);
Route::post('login', [SiteController::class, 'sendCode']);
Route::get('login/code', [SiteController::class, 'showCode']);
Route::post('login/code', [SiteController::class, 'verify'])->middleware('throttle:10,1');
Route::get('register', [SiteController::class, 'register']);
Route::get('cars/frame', [SiteController::class, 'frame'])->middleware('throttle:60,1');
Route::get('cars/versions', [SiteController::class, 'versions'])->middleware('throttle:120,1');
Route::post('register', [SiteController::class, 'registerSend'])->middleware('throttle:20,1');
Route::get('register/code', [SiteController::class, 'registerCode']);
Route::post('register/code', [SiteController::class, 'registerVerify'])->middleware('throttle:10,1');
Route::post('logout', [SiteController::class, 'logout']);
Route::get('account', [SiteController::class, 'account']);
// The staff app (owner and staff only)
Route::get('admin', [AppController::class, 'page']);
// addresses in messages sent to customers and fundis open the right screen
Route::get('portal/{ref}', [SiteController::class, 'portalLink'])->where('ref', '[A-Za-z0-9_\\-]{1,80}');
Route::get('r/{token}', [AppController::class, 'page'])->where('token', '[A-Za-z0-9]{6,64}');
Route::get('book', [SiteController::class, 'book']);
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
    Route::get('parts-for', [SiteController::class, 'partsFor'])->middleware('throttle:120,1');
    Route::post('reserve', [AppController::class, 'reserve'])->middleware('throttle:30,1');
    Route::post('reserve-cancel', [AppController::class, 'reserveCancel'])->middleware('throttle:30,1');
    Route::get('link/{token}', [AppController::class, 'link'])->where('token', '[A-Za-z0-9]{6,64}');
    Route::post('fundi-join', [AppController::class, 'fundiJoin']);
    Route::post('fundi-login', [AppController::class, 'fundiLogin']);
    Route::post('fundi-logout', [AppController::class, 'fundiLogout']);
    Route::post('sms/send', [AppController::class, 'smsSend'])->middleware('throttle:120,1');
    Route::get('sms/log', [AppController::class, 'smsLog']);
    Route::post('sms/cancel', [AppController::class, 'smsCancel']);
});

// Older customer page with SMS-code sign-in (service history), kept at /my
Route::prefix('my')->name('portal.')->middleware([\App\Http\Middleware\BackofficeOff::class, \App\Http\Middleware\PortalLocale::class])->group(function () {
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
