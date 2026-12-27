<?php

namespace App\Filament\Forms;

use App\Models\CarMake;
use App\Models\CarModel;
use App\Models\CarVariant;
use Filament\Forms;
use Filament\Forms\Get;
use Filament\Forms\Set;
use Illuminate\Support\Collection;

/** Shared car fields: pick make, then model, then variant (chassis / engine / years). */
class CarPicker
{
    public static function makes(): array
    {
        return CarMake::orderBy('name')->pluck('name', 'name')->all();
    }

    public static function models(?string $make): array
    {
        if (! $make) {
            return [];
        }

        return CarModel::whereHas('make', fn ($q) => $q->where('name', $make))->orderBy('name')->pluck('name', 'name')->all();
    }

    public static function variantOptions(?string $make, ?string $model): array
    {
        if (! $make || ! $model) {
            return [];
        }

        return CarVariant::whereHas('carModel', fn ($q) => $q->where('name', $model)->whereHas('make', fn ($m) => $m->where('name', $make)))
            ->orderBy('chassis')->get()
            ->mapWithKeys(fn (CarVariant $v) => [$v->id => collect([$v->chassis, $v->engine, $v->fuel_size, $v->years])->filter()->implode(' · ')])
            ->all();
    }

    /** Fields for one car of a customer (used inside the customer form). */
    public static function vehicleFields(): array
    {
        return [
            Forms\Components\Grid::make(['default' => 1, 'sm' => 2, 'lg' => 4])->schema([
                Forms\Components\TextInput::make('plate')->label(__('Plate number'))->required()->maxLength(20)
                    ->placeholder('T 123 ABC')->extraInputAttributes(['style' => 'text-transform:uppercase']),
                Forms\Components\Select::make('make')->label(__('Make'))->options(fn () => static::makes())->searchable()->live()
                    ->afterStateUpdated(function (Set $set) {
                        $set('model', null);
                        $set('car_variant_id', null);
                    }),
                Forms\Components\Select::make('model')->label(__('Model'))->options(fn (Get $get) => static::models($get('make')))->searchable()->live()
                    ->afterStateUpdated(fn (Set $set) => $set('car_variant_id', null))->disabled(fn (Get $get) => ! $get('make')),
                Forms\Components\TextInput::make('year')->label(__('Year'))->maxLength(10)->placeholder('2008'),
            ]),
            Forms\Components\Select::make('car_variant_id')->label(__('Variant (chassis, engine, years)'))
                ->options(fn (Get $get) => static::variantOptions($get('make'), $get('model')))->searchable()
                ->helperText(__('Choosing the variant lets the app show the parts that fit this car.'))
                ->disabled(fn (Get $get) => ! $get('model')),
            Forms\Components\Grid::make(['default' => 1, 'sm' => 2])->schema([
                Forms\Components\TextInput::make('vin')->label(__('Chassis number / VIN (optional)'))->maxLength(40),
                Forms\Components\TextInput::make('colour')->label(__('Colour (optional)'))->maxLength(30),
            ]),
            Forms\Components\Grid::make(['default' => 1, 'sm' => 3])->schema([
                Forms\Components\TextInput::make('engine')->label(__('Engine size (optional)'))->maxLength(60)->placeholder('1.5 L'),
                Forms\Components\Select::make('fuel')->label(__('Fuel (optional)'))
                    ->options(['petrol' => __('Petrol'), 'diesel' => __('Diesel'), 'hybrid' => __('Hybrid'), 'electric' => __('Electric'), 'gas' => __('Gas (CNG/LPG)')]),
                Forms\Components\Select::make('transmission')->label(__('Gearbox (optional)'))
                    ->options(['manual' => __('Manual'), 'automatic' => __('Automatic')]),
            ]),
        ];
    }

    /**
     * "Match with" fields for a part: tick several makes, several models, then variants.
     * Every model gets an "All variants" toggle, and "Tick every variant" ticks the whole list.
     */
    public static function matchFields(): array
    {
        return [
            Forms\Components\Select::make('match_makes')->label(__('1. Makes: choose as many as you need'))->multiple()
                ->options(fn () => static::makes())->searchable()->live()->dehydrated(false)
                ->afterStateUpdated(function (Get $get, Set $set) {
                    $makes = $get('match_makes') ?? [];
                    $set('match_models', collect($get('match_models') ?? [])->filter(fn ($k) => in_array(explode('|', $k)[0], $makes, true))->values()->all());
                    static::keepVisibleFits($get, $set);
                }),
            Forms\Components\CheckboxList::make('match_models')->label(__('2. Models'))
                ->options(fn (Get $get) => static::modelChoices($get('match_makes') ?? []))
                ->columns(['default' => 2, 'md' => 4, 'xl' => 6])->bulkToggleable()->searchable()->live()->dehydrated(false)
                ->visible(fn (Get $get) => filled($get('match_makes')))
                ->helperText(__('"Select all" ticks every model of the makes you chose.'))
                ->afterStateUpdated(fn (Get $get, Set $set) => static::keepVisibleFits($get, $set)),
            Forms\Components\CheckboxList::make('fit_ids')->label(__('3. Variants'))
                ->options(fn (Get $get) => static::variantChoices($get('match_models') ?? []))
                ->descriptions(fn (Get $get) => static::variantDescriptions($get('match_models') ?? []))
                ->columns(['default' => 1, 'md' => 2, 'xl' => 3])->bulkToggleable()->searchable()
                ->visible(fn (Get $get) => filled($get('match_models')))
                ->helperText(__('"Select all" ticks every variant of every model you chose.')),
        ];
    }

    public static function modelChoices(array $makes): array
    {
        if (! $makes) {
            return [];
        }

        return CarModel::with('make')->whereHas('make', fn ($q) => $q->whereIn('name', $makes))->get()
            ->sortBy(fn ($m) => $m->make->name . ' ' . $m->name)
            ->mapWithKeys(fn ($m) => [$m->make->name . '|' . $m->name => count($makes) > 1 ? $m->make->name . ' ' . $m->name : $m->name])->all();
    }

    protected static function variantsFor(array $modelKeys): Collection
    {
        if (! $modelKeys) {
            return collect();
        }
        $pairs = collect($modelKeys)->map(fn ($k) => explode('|', $k, 2))->filter(fn ($p) => count($p) === 2);

        return CarVariant::with('carModel.make')
            ->whereHas('carModel', function ($q) use ($pairs) {
                $q->where(function ($w) use ($pairs) {
                    foreach ($pairs as [$mk, $md]) {
                        $w->orWhere(fn ($o) => $o->where('name', $md)->whereHas('make', fn ($m) => $m->where('name', $mk)));
                    }
                });
            })->get()->sortBy(fn ($v) => $v->carModel->make->name . ' ' . $v->carModel->name . ' ' . $v->chassis);
    }

    public static function variantChoices(array $modelKeys): array
    {
        return static::variantsFor($modelKeys)->mapWithKeys(fn ($v) => [$v->id => $v->carModel->make->name . ' ' . $v->carModel->name . ' ' . $v->chassis])->all();
    }

    public static function variantDescriptions(array $modelKeys): array
    {
        return static::variantsFor($modelKeys)->mapWithKeys(fn ($v) => [$v->id => collect([$v->engine, $v->fuel_size, $v->drive, $v->years])->filter()->implode(' · ')])->all();
    }

    /** Untick variants whose model is no longer chosen, so the list and the saved matches agree. */
    protected static function keepVisibleFits(Get $get, Set $set): void
    {
        $allowed = array_map('strval', array_keys(static::variantChoices($get('match_models') ?? [])));
        $set('fit_ids', collect($get('fit_ids') ?? [])->map(fn ($x) => (string) $x)->intersect($allowed)->values()->all());
    }

    /** Pre-fill makes and models from a part's existing matches. */
    public static function fillFromFits(array $fitIds): array
    {
        $vs = CarVariant::with('carModel.make')->whereIn('id', $fitIds)->get();

        return [
            'match_makes' => $vs->map(fn ($v) => $v->carModel->make->name)->unique()->values()->all(),
            'match_models' => $vs->map(fn ($v) => $v->carModel->make->name . '|' . $v->carModel->name)->unique()->values()->all(),
            'fit_ids' => $vs->pluck('id')->map(fn ($x) => (string) $x)->values()->all(),
        ];
    }
}
