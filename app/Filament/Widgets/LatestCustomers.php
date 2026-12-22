<?php

namespace App\Filament\Widgets;

use App\Filament\Resources\CustomerResource;
use App\Models\Customer;
use Illuminate\Database\Eloquent\Builder;
use Filament\Tables;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget as BaseWidget;

class LatestCustomers extends BaseWidget
{
    protected static ?int $sort = 3;
    protected int|string|array $columnSpan = 'full';

    public static function canView(): bool
    {
        return (bool) auth()->user()?->can('customers.view');
    }

    public function table(Table $table): Table
    {
        return $table->heading(__('Newest customers'))
            ->query(Customer::query()->with('vehicles')->latest())
            ->paginated(false)
            ->modifyQueryUsing(fn (Builder $query) => $query->limit(5))
            ->emptyStateHeading(__('No customers yet'))
            ->columns([
                Tables\Columns\TextColumn::make('name')->label(__('Name'))->weight('semibold')->wrap(),
                Tables\Columns\TextColumn::make('phone')->label(__('Phone')),
                Tables\Columns\TextColumn::make('vehicles.plate')->label(__('Cars'))->badge()->color('gray'),
                Tables\Columns\TextColumn::make('created_at')->label(__('Added'))->since(),
            ])
            ->recordUrl(fn (Customer $c) => CustomerResource::getUrl('edit', ['record' => $c]));
    }
}
