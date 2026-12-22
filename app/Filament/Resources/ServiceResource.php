<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Resources\ServiceResource\Pages;
use App\Models\Bay;
use App\Models\PartType;
use App\Models\Service;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

/** Services with fixed labour prices and times. */
class ServiceResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = Service::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-wrench-screwdriver';
    protected static ?int $navigationSort = 9;
    protected static ?string $viewPermission = 'services.view';
    protected static ?string $editPermission = 'services.edit';

    public static function getNavigationGroup(): ?string { return __('Workshop'); }
    public static function getModelLabel(): string { return __('service'); }
    public static function getPluralModelLabel(): string { return __('Services and prices'); }

    public static function categories(): array
    {
        return Service::query()->distinct()->orderBy('category')->pluck('category', 'category')->all();
    }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make()->columns(['default' => 1, 'md' => 2])->schema([
                Forms\Components\TextInput::make('name')->label(__('Service'))->required()->maxLength(160),
                Forms\Components\Select::make('category')->label(__('Category'))->options(fn () => static::categories())->searchable()->required()
                    ->createOptionForm([Forms\Components\TextInput::make('category')->label(__('New category'))->required()])
                    ->createOptionUsing(fn (array $data) => $data['category']),
                Forms\Components\TextInput::make('minutes')->label(__('Time (minutes)'))->numeric()->minValue(5)->required()->default(30),
                Forms\Components\TextInput::make('price')->label(__('Labour price (TZS)'))->numeric()->minValue(0)->required()->default(0),
                Forms\Components\Select::make('bay_ids')->label(__('Bays (empty = all bays)'))->multiple()->options(fn () => Bay::orderBy('sort')->pluck('name', 'id')->all()),
                Forms\Components\Select::make('part_types')->label(__('Parts usually needed'))->multiple()->searchable()
                    ->options(fn () => PartType::orderBy('name')->pluck('name', 'name')->all()),
                Forms\Components\Toggle::make('active')->label(__('Offered'))->default(true),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->defaultSort('category')->defaultGroup('category')
            ->columns([
                Tables\Columns\TextColumn::make('name')->label(__('Service'))->searchable()->sortable()->weight('semibold')->wrap(),
                Tables\Columns\TextColumn::make('category')->label(__('Category'))->sortable()->toggleable(),
                Tables\Columns\TextColumn::make('minutes')->label(__('Minutes'))->numeric()->sortable()->alignEnd(),
                Tables\Columns\TextColumn::make('price')->label(__('Labour (TZS)'))->numeric()->sortable()->alignEnd(),
                Tables\Columns\TextColumn::make('bays')->label(__('Bays'))
                    ->state(fn (Service $s) => $s->bay_ids ? Bay::whereIn('id', $s->bay_ids)->pluck('name')->implode(', ') : __('All bays')),
                Tables\Columns\IconColumn::make('active')->label(__('Offered'))->boolean(),
            ])
            ->filters([Tables\Filters\SelectFilter::make('category')->label(__('Category'))->options(fn () => static::categories())])
            ->actions([Tables\Actions\EditAction::make()]), 'Services and prices');
    }

    public static function getPages(): array
    {
        return ['index' => Pages\ListServices::route('/'), 'create' => Pages\CreateService::route('/create'), 'edit' => Pages\EditService::route('/{record}/edit')];
    }
}
