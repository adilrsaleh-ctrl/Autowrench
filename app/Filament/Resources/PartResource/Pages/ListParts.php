<?php

namespace App\Filament\Resources\PartResource\Pages;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Resources\PartResource;
use App\Models\Part;
use Filament\Actions;
use Filament\Resources\Components\Tab;
use Filament\Resources\Pages\ListRecords;
use Illuminate\Database\Eloquent\Builder;

class ListParts extends ListRecords
{
    use ExportsReport;

    protected static string $resource = PartResource::class;

    public function getSubheading(): ?string
    {
        $all = Part::count();
        $in = Part::where('qty', '>', 0)->count();
        $pcs = Part::where('qty', '>', 0)->sum('qty');

        return __(':all part numbers in the catalogue · :in in stock · :pcs pieces', ['all' => number_format($all), 'in' => number_format($in), 'pcs' => number_format($pcs)]);
    }

    protected function getHeaderActions(): array
    {
        return [
            Actions\Action::make('import')->label(__('Import supplier list'))->icon('heroicon-o-arrow-up-tray')->color('gray')
                ->url(fn () => PartResource::getUrl('import'))->visible(fn () => auth()->user()->can('parts.edit')),
            Actions\CreateAction::make()->label(__('Add a part')),
        ];
    }

    public function getTabs(): array
    {
        $tabs = ['all' => Tab::make(__('All'))->badge(Part::count())];
        if (auth()->user()->can('stock.view')) {
            $tabs['in_stock'] = Tab::make(__('In stock'))->modifyQueryUsing(fn (Builder $query) => $query->where('qty', '>', 0))->badge(Part::where('qty', '>', 0)->count());
            $tabs['low'] = Tab::make(__('Low stock'))->modifyQueryUsing(fn (Builder $query) => $query->lowStock())->badge(Part::lowStock()->count())->badgeColor('warning');
        }
        $tabs['no_price'] = Tab::make(__('No price yet'))->modifyQueryUsing(fn (Builder $query) => $query->where('price', '<=', 0))->badge(Part::where('price', '<=', 0)->count())->badgeColor('gray');
        $tabs['no_cars'] = Tab::make(__('Not matched to cars'))->modifyQueryUsing(fn (Builder $query) => $query->where('universal', false)->doesntHave('fits'))->badgeColor('gray');

        return $tabs;
    }
}
