<?php

namespace App\Filament\Widgets;

use App\Filament\Resources\CustomerResource;
use App\Filament\Resources\PartResource;
use App\Models\Customer;
use App\Models\Part;
use App\Models\Vehicle;
use Filament\Widgets\StatsOverviewWidget as BaseWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

class ShopStats extends BaseWidget
{
    protected static ?int $sort = 1;
    protected int|string|array $columnSpan = 'full';

    protected function getStats(): array
    {
        $u = auth()->user();
        $stats = [];
        if ($u->can('customers.view')) {
            $new = Customer::where('created_at', '>=', now()->startOfMonth())->count();
            $stats[] = Stat::make(__('Customers'), number_format(Customer::count()))
                ->description(__(':count new this month', ['count' => $new]))
                ->icon('heroicon-o-users')->url(CustomerResource::getUrl());
            $stats[] = Stat::make(__('Cars registered'), number_format(Vehicle::count()))->icon('heroicon-o-truck');
        }
        if ($u->can('parts.view')) {
            $stats[] = Stat::make(__('Part numbers'), number_format(Part::count()))
                ->description(__(':n have no price yet', ['n' => Part::where('price', '<=', 0)->count()]))
                ->icon('heroicon-o-cube')->url(PartResource::getUrl());
        }
        if ($u->can('stock.view')) {
            $low = Part::lowStock()->count();
            $stats[] = Stat::make(__('Low stock'), number_format($low))
                ->description($low ? __('Parts at or below their alert') : __('Nothing is running low'))
                ->color($low ? 'danger' : 'success')->icon('heroicon-o-exclamation-triangle')
                ->url(PartResource::getUrl('index', ['activeTab' => 'low']));
        }
        if ($u->can('cost.view')) {
            $value = (int) Part::where('qty', '>', 0)->selectRaw('COALESCE(SUM(qty * cost),0) v')->value('v');
            $stats[] = Stat::make(__('Stock value at cost'), 'TZS ' . number_format($value))->icon('heroicon-o-banknotes');
        }

        return $stats;
    }
}
