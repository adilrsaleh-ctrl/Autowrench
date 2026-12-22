<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Resources\CarVariantResource\Pages;
use App\Models\CarMake;
use App\Models\CarModel;
use App\Models\CarVariant;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

/** Car makes, models and variants. 3,794 are built in; the shop can add more. */
class CarVariantResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = CarVariant::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-truck';
    protected static ?int $navigationSort = 3;
    protected static ?string $viewPermission = 'parts.view';
    protected static ?string $editPermission = 'cars.edit';

    public static function getNavigationGroup(): ?string { return __('Parts'); }
    public static function getNavigationLabel(): string { return __('Car models'); }
    public static function getModelLabel(): string { return __('car variant'); }
    public static function getPluralModelLabel(): string { return __('Car models'); }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make()->columns(['default' => 1, 'md' => 2])->schema([
                Forms\Components\Select::make('make_id')->label(__('Make'))->options(fn () => CarMake::orderBy('name')->pluck('name', 'id')->all())
                    ->searchable()->required()->live()->dehydrated(false)
                    ->afterStateHydrated(fn ($component, ?CarVariant $record) => $component->state($record?->carModel?->car_make_id))
                    ->createOptionForm([Forms\Components\TextInput::make('name')->label(__('New make'))->required()->maxLength(60)])
                    ->createOptionUsing(fn (array $data) => CarMake::firstOrCreate(['name' => trim($data['name'])])->id),
                Forms\Components\Select::make('car_model_id')->label(__('Model'))
                    ->options(fn (Get $get) => $get('make_id') ? CarModel::where('car_make_id', $get('make_id'))->orderBy('name')->pluck('name', 'id')->all() : [])
                    ->searchable()->required()->disabled(fn (Get $get) => ! $get('make_id'))
                    ->createOptionForm([Forms\Components\TextInput::make('name')->label(__('New model'))->required()->maxLength(80)])
                    ->createOptionUsing(fn (array $data, Get $get) => CarModel::firstOrCreate(['car_make_id' => $get('make_id'), 'name' => trim($data['name'])])->id),
                Forms\Components\TextInput::make('chassis')->label(__('Chassis code'))->required()->maxLength(80)->placeholder('NCP131'),
                Forms\Components\TextInput::make('engine')->label(__('Engine'))->maxLength(255)->placeholder('1NZ-FE'),
                Forms\Components\TextInput::make('fuel_size')->label(__('Fuel and size'))->maxLength(120)->placeholder('1.5 petrol'),
                Forms\Components\TextInput::make('drive')->label(__('Drive'))->maxLength(40)->placeholder('2WD / 4WD'),
                Forms\Components\TextInput::make('years')->label(__('Years'))->maxLength(40)->placeholder('2010-2014'),
                Forms\Components\TextInput::make('generation')->label(__('Generation (optional)'))->maxLength(80),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->modifyQueryUsing(fn (Builder $query) => $query->with('carModel.make')->withCount('parts'))
            ->defaultSort('id')
            ->columns([
                Tables\Columns\TextColumn::make('carModel.make.name')->label(__('Make'))->sortable()->searchable(),
                Tables\Columns\TextColumn::make('carModel.name')->label(__('Model'))->sortable()->searchable()->weight('semibold'),
                Tables\Columns\TextColumn::make('chassis')->label(__('Chassis'))->searchable()->sortable(),
                Tables\Columns\TextColumn::make('engine')->label(__('Engine'))->searchable()->wrap()->limit(60),
                Tables\Columns\TextColumn::make('fuel_size')->label(__('Fuel and size'))->toggleable(),
                Tables\Columns\TextColumn::make('years')->label(__('Years')),
                Tables\Columns\TextColumn::make('parts_count')->label(__('Parts matched'))->numeric()->sortable()->alignEnd(),
                Tables\Columns\IconColumn::make('custom')->label(__('Added by you'))->boolean()->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('make')->label(__('Make'))->options(fn () => CarMake::orderBy('name')->pluck('name', 'id')->all())->searchable()
                    ->query(fn (Builder $query, array $data) => $data['value'] ? $query->whereHas('carModel', fn ($m) => $m->where('car_make_id', $data['value'])) : $query),
                Tables\Filters\Filter::make('has_parts')->label(__('Has parts matched'))->query(fn (Builder $query) => $query->has('parts')),
                Tables\Filters\TernaryFilter::make('custom')->label(__('Added by you')),
            ])
            ->actions([Tables\Actions\EditAction::make()]), 'Car models');
    }

    public static function getPages(): array
    {
        return ['index' => Pages\ListCarVariants::route('/'), 'create' => Pages\CreateCarVariant::route('/create'), 'edit' => Pages\EditCarVariant::route('/{record}/edit')];
    }
}
