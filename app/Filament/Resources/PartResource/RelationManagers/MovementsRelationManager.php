<?php

namespace App\Filament\Resources\PartResource\RelationManagers;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Concerns\HasReportButtons;
use App\Models\StockMovement;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

class MovementsRelationManager extends RelationManager
{
    use ExportsReport;

    protected static bool $isLazy = false;

    use HasReportButtons;

    protected static string $relationship = 'movements';

    public static function getTitle(Model $ownerRecord, string $pageClass): string
    {
        return __('Stock history');
    }

    public static function canViewForRecord(Model $ownerRecord, string $pageClass): bool
    {
        return (bool) auth()->user()?->can('stock.view');
    }

    public function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->defaultSort('created_at', 'desc')
            ->columns([
                Tables\Columns\TextColumn::make('created_at')->label(__('Date'))->dateTime('d M Y H:i'),
                Tables\Columns\TextColumn::make('reason')->label(__('What'))->formatStateUsing(fn ($state) => __(StockMovement::REASONS[$state] ?? $state)),
                Tables\Columns\TextColumn::make('change')->label(__('Change'))->numeric()->alignEnd()
                    ->formatStateUsing(fn ($state) => ($state > 0 ? '+' : '') . $state)->color(fn ($state) => $state < 0 ? 'danger' : 'success')->weight('bold'),
                Tables\Columns\TextColumn::make('qty_after')->label(__('Stock after'))->numeric()->alignEnd(),
                Tables\Columns\TextColumn::make('note')->label(__('Note'))->wrap(),
                Tables\Columns\TextColumn::make('user.name')->label(__('By')),
            ]), 'Stock history');
    }
}
