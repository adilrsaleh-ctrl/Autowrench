<?php

namespace App\Filament\Widgets;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Resources\PartResource;
use App\Models\Part;
use Filament\Tables;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget as BaseWidget;

class LowStockTable extends BaseWidget
{
    use ExportsReport;

    use HasReportButtons;

    protected static string $view = 'filament.widgets.table-with-report';

    protected static ?int $sort = 2;
    protected int|string|array $columnSpan = 'full';

    public static function canView(): bool
    {
        return (bool) auth()->user()?->can('stock.view');
    }

    public function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->heading(__('Running low'))
            ->query(Part::query()->lowStock()->with('type'))
            ->defaultSort('qty')
            ->paginated([5, 10, 25])->defaultPaginationPageOption(5)
            ->emptyStateHeading(__('Nothing is running low'))->emptyStateIcon('heroicon-o-check-circle')
            ->columns([
                Tables\Columns\TextColumn::make('type.name')->label(__('Part'))->description(fn (Part $p) => $p->number)->wrap(),
                Tables\Columns\TextColumn::make('brand')->label(__('Brand'))->toggleable(),
                Tables\Columns\TextColumn::make('bin_location')->label(__('Bin')),
                Tables\Columns\TextColumn::make('qty')->label(__('In stock'))->numeric()->alignEnd()->color('danger')->weight('bold'),
                Tables\Columns\TextColumn::make('alert_qty')->label(__('Alert at'))->numeric()->alignEnd(),
            ])
            ->recordUrl(fn (Part $p) => PartResource::getUrl('edit', ['record' => $p])), 'Low stock');
    }
}
