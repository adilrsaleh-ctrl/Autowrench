<?php

namespace App\Providers\Filament;

use App\Filament\Pages\Auth\Login;
use App\Models\Setting;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Navigation\NavigationGroup;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('backoffice')
            ->login(Login::class)
            ->passwordReset()
            ->profile(\App\Filament\Pages\Auth\EditProfile::class, isSimple: false)
            ->brandName('AutoWrench')
            ->brandLogo(fn () => view('filament.brand'))
            ->darkModeBrandLogo(fn () => view('filament.brand'))
            ->brandLogoHeight('2.6rem')
            ->favicon(asset('favicon.png'))
            ->colors([
                'primary' => Color::hex('#F6C945'),
                'gray' => Color::hex('#7A7058'),
                'danger' => Color::Rose,
                'warning' => Color::hex('#C8963A'),
                'success' => Color::Emerald,
                'info' => Color::hex('#15130F'),
            ])
            ->font('Inter')
            ->darkMode(false)
            ->viteTheme('resources/css/filament/admin/theme.css')
            ->spa()
            ->sidebarCollapsibleOnDesktop()
            ->maxContentWidth('full')
            ->defaultAvatarProvider(\App\Filament\InitialsAvatar::class)
            ->renderHook(\Filament\View\PanelsRenderHook::RESOURCE_PAGES_LIST_RECORDS_TABLE_AFTER, fn () => static::reportBar())
            ->renderHook(\Filament\View\PanelsRenderHook::RESOURCE_RELATION_MANAGER_AFTER, fn () => static::reportBar())
            ->renderHook(\Filament\View\PanelsRenderHook::BODY_END, fn () => new \Illuminate\Support\HtmlString(
                // phones and tablets: start with the menu closed, and close it after a menu item is pressed
                "<script>(function(){function c(){if(window.innerWidth<1024&&window.Alpine&&Alpine.store('sidebar'))Alpine.store('sidebar').close()}document.addEventListener('alpine:initialized',c);document.addEventListener('livewire:navigated',c)})()</script>"))
            ->databaseNotifications()
            ->databaseNotificationsPolling('60s')
            ->navigationGroups([
                NavigationGroup::make(fn () => __('Overview')),
                NavigationGroup::make(fn () => __('Customers')),
                NavigationGroup::make(fn () => __('Parts')),
                NavigationGroup::make(fn () => __('Workshop')),
                NavigationGroup::make(fn () => __('Business')),
            ])
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\\Filament\\Resources')
            ->discoverPages(in: app_path('Filament/Pages'), for: 'App\\Filament\\Pages')
            ->discoverWidgets(in: app_path('Filament/Widgets'), for: 'App\\Filament\\Widgets')
            ->middleware([
                \App\Http\Middleware\BackofficeOff::class,
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                VerifyCsrfToken::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
                \App\Http\Middleware\SetLocale::class,
            ])
            ->authMiddleware([
                Authenticate::class,
            ]);
    }

    /** The "Report of this list" bar under every list whose page can export it. */
    protected static function reportBar(): ?\Illuminate\Contracts\View\View
    {
        $lw = \Livewire\Livewire::current();

        return $lw && method_exists($lw, 'canExportReport') && $lw->canExportReport()
            ? view('filament.report-bar') : null;
    }
}
