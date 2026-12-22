<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Forms\CarPicker;
use App\Filament\Resources\PartResource\Pages;
use App\Filament\Resources\PartResource\RelationManagers\MovementsRelationManager;
use App\Models\CarMake;
use App\Models\Part;
use App\Models\PartGroup;
use App\Models\PartType;
use App\Models\StockMovement;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

/** Inventory: every part number in the catalogue, with or without price or stock. */
class PartResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = Part::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-cube';
    protected static ?int $navigationSort = 1;
    protected static ?string $recordTitleAttribute = 'number';
    protected static ?string $viewPermission = 'parts.view';
    protected static ?string $editPermission = 'parts.edit';

    public static function getNavigationGroup(): ?string { return __('Parts'); }
    public static function getNavigationLabel(): string { return __('Inventory'); }
    public static function getModelLabel(): string { return __('part'); }
    public static function getPluralModelLabel(): string { return __('Inventory'); }
    public static function getGloballySearchableAttributes(): array { return ['number', 'other_numbers', 'number_key', 'bin_location', 'brand']; }

    public static function userCan(string $p): bool
    {
        return (bool) auth()->user()?->can($p);
    }

    public static function typeOptions(): array
    {
        return PartGroup::with(['types' => fn ($q) => $q->orderBy('sort')])->orderBy('sort')->get()
            ->mapWithKeys(fn ($g) => [$g->name => $g->types->pluck('name', 'id')->all()])->all();
    }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make(__('Part'))->columns(['default' => 1, 'md' => 2])->schema([
                Forms\Components\TextInput::make('number')->label(__('Part number'))->required()->maxLength(60)
                    ->unique(ignoreRecord: true)->extraInputAttributes(['style' => 'text-transform:uppercase'])->placeholder('04465-52260'),
                Forms\Components\Select::make('part_type_id')->label(__('Part type'))->options(fn () => static::typeOptions())->searchable()->required(),
                Forms\Components\TextInput::make('brand')->label(__('Brand (optional)'))->maxLength(80),
                Forms\Components\TextInput::make('other_numbers')->label(__('Other numbers for the same part (optional)'))->maxLength(255),
                Forms\Components\Textarea::make('description')->label(__('Description (optional)'))->rows(2)->columnSpanFull()
                    ->placeholder(__('e.g. Front, left side. Ceramic pads with wear sensor.')),
                Forms\Components\TextInput::make('bin_location')->label(__('Bin location (optional)'))->maxLength(60)
                    ->placeholder(__('e.g. Shelf B, row 3, bin 12'))->extraInputAttributes(['style' => 'text-transform:uppercase']),
                Forms\Components\Select::make('supplier_id')->label(__('Main supplier (optional)'))->relationship('supplier', 'name')->searchable()->preload(),
                Forms\Components\FileUpload::make('photo')->label(__('Photo'))->image()->imageEditor()->directory('parts')->disk('public')
                    ->maxSize(4096)->columnSpanFull(),
            ]),
            Forms\Components\Section::make(__('Stock and prices'))->columns(['default' => 1, 'sm' => 2, 'lg' => 4])
                ->visible(fn () => static::userCan('stock.view'))
                ->schema([
                    Forms\Components\TextInput::make('cost')->label(__('Cost price (TZS)'))->numeric()->minValue(0)->default(0)
                        ->visible(fn () => static::userCan('cost.view'))->disabled(fn () => ! static::userCan('stock.edit')),
                    Forms\Components\TextInput::make('price')->label(__('Selling price (TZS)'))->numeric()->minValue(0)->default(0)
                        ->disabled(fn () => ! static::userCan('stock.edit')),
                    Forms\Components\TextInput::make('qty')->label(fn (?Part $record) => $record ? __('In stock') : __('Opening stock'))->numeric()->default(0)
                        ->disabled(fn (?Part $record) => $record !== null || ! static::userCan('stock.edit'))
                        ->dehydrated(fn (?Part $record) => $record === null)
                        ->helperText(fn (?Part $record) => $record ? __('Use "Change stock" to add or remove pieces.') : null),
                    Forms\Components\Toggle::make('alert_on')->label(__('Low stock alert'))->live()->inline(false),
                    Forms\Components\TextInput::make('alert_qty')->label(__('Alert when stock is at or below'))->numeric()->minValue(0)->default(2)
                        ->visible(fn (Get $get) => $get('alert_on')),
                    Forms\Components\Toggle::make('universal')->label(__('Fits all cars (universal)'))->inline(false),
                ]),
            Forms\Components\Section::make(__('Match with cars'))
                ->description(__('Tick every make and model this part fits, then the variants.'))
                ->collapsible()
                ->visible(fn (Get $get) => ! $get('universal'))
                ->schema(array_merge(CarPicker::matchFields(), [
                    Forms\Components\Textarea::make('fits_text')->label(__("Supplier's note on fitment (optional)"))->rows(2),
                ])),
        ]);
    }

    public static function table(Table $table): Table
    {
        $cost = fn () => static::userCan('cost.view');
        $stock = fn () => static::userCan('stock.view');

        return static::withReportButtons($table
            ->modifyQueryUsing(fn (Builder $query) => $query->with(['type.group'])->withCount('fits'))
            ->defaultSort('number')
            ->searchable()
            ->columns([
                Tables\Columns\ImageColumn::make('photo')->label('')->disk('public')->square()->size(44)
                    ->defaultImageUrl(fn () => 'data:image/svg+xml;utf8,' . rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><rect width="44" height="44" rx="8" fill="#F6EEDA"/><path d="M14 18l8-4 8 4v8l-8 4-8-4z" fill="none" stroke="#C8963A" stroke-width="1.6"/></svg>')),
                Tables\Columns\TextColumn::make('type.name')->label(__('Part'))->weight('semibold')->sortable()->wrap()->extraAttributes(['style' => 'min-width:9.5rem'])
                    ->description(fn (Part $p) => $p->type?->group?->name),
                Tables\Columns\TextColumn::make('number')->label(__('Part number'))->sortable()->copyable()->fontFamily('mono')
                    ->description(fn (Part $p) => $p->brand),
                Tables\Columns\TextColumn::make('description')->label(__('Description'))->limit(60)->wrap()->toggleable(),
                Tables\Columns\TextColumn::make('bin_location')->label(__('Bin'))->badge()->color('gray')->sortable()->toggleable()->placeholder('—'),
                Tables\Columns\TextColumn::make('fits_count')->label(__('Cars'))->numeric()->sortable()->alignEnd()->toggleable()
                    ->formatStateUsing(fn ($state, Part $p) => $p->universal ? __('All') : $state),
                Tables\Columns\TextColumn::make('qty')->label(__('In stock'))->numeric()->sortable()->alignEnd()->visible($stock)
                    ->color(fn (Part $p) => $p->qty <= 0 ? 'danger' : ($p->alert_on && $p->qty <= $p->alert_qty ? 'warning' : null))->weight('bold'),
                Tables\Columns\TextColumn::make('cost')->label(__('Cost'))->numeric()->sortable()->alignEnd()->visible($cost)->toggleable(),
                Tables\Columns\TextColumn::make('price')->label(__('Price'))->numeric()->sortable()->alignEnd()
                    ->formatStateUsing(fn ($state) => $state > 0 ? number_format($state) : __('No price yet'))
                    ->color(fn ($state) => $state > 0 ? null : 'gray'),
                Tables\Columns\TextColumn::make('profit')->label(__('Profit'))->numeric()->alignEnd()->visible($cost)->toggleable()
                    ->state(fn (Part $p) => $p->profit ?: null)->placeholder('—'),
                Tables\Columns\TextColumn::make('alert')->label(__('Alert'))->visible($stock)->toggleable(isToggledHiddenByDefault: true)
                    ->state(fn (Part $p) => $p->alert_on ? __('at :n', ['n' => $p->alert_qty]) : __('Off')),
                Tables\Columns\TextColumn::make('supplier.name')->label(__('Supplier'))->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('group')->label(__('Group'))
                    ->options(fn () => PartGroup::orderBy('sort')->pluck('name', 'id')->all())
                    ->query(fn (Builder $query, array $data) => $data['value'] ? $query->whereHas('type', fn ($t) => $t->where('part_group_id', $data['value'])) : $query),
                Tables\Filters\SelectFilter::make('part_type_id')->label(__('Part type'))->options(fn () => static::typeOptions())->searchable(),
                Tables\Filters\SelectFilter::make('make')->label(__('Fits make'))
                    ->options(fn () => CarMake::orderBy('name')->pluck('name', 'id')->all())->searchable()
                    ->query(fn (Builder $query, array $data) => $data['value'] ? $query->where(fn ($w) => $w->where('universal', true)
                        ->orWhereHas('fits', fn ($f) => $f->whereHas('carModel', fn ($m) => $m->where('car_make_id', $data['value']))))
                        : $query),
                Tables\Filters\SelectFilter::make('supplier_id')->label(__('Supplier'))->relationship('supplier', 'name'),
                Tables\Filters\TernaryFilter::make('has_photo')->label(__('Photo'))->trueLabel(__('Has a photo'))->falseLabel(__('Needs a photo'))
                    ->queries(true: fn (Builder $query) => $query->whereNotNull('photo'), false: fn (Builder $query) => $query->whereNull('photo')),
            ])
            ->actions([
                Tables\Actions\Action::make('stock')->label(__('Change stock'))->icon('heroicon-o-arrows-up-down')->color('gray')
                    ->visible(fn () => static::userCan('stock.edit'))
                    ->form(static::stockForm())
                    ->action(fn (Part $record, array $data) => static::applyStock($record, $data)),
                Tables\Actions\EditAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkAction::make('bin')->label(__('Set bin location'))->icon('heroicon-o-map-pin')
                    ->visible(fn () => static::userCan('stock.edit'))
                    ->form([Forms\Components\TextInput::make('bin_location')->label(__('Bin location'))->required()->maxLength(60)])
                    ->action(fn ($records, array $data) => $records->each(fn (Part $p) => $p->update(['bin_location' => $data['bin_location']])))
                    ->deselectRecordsAfterCompletion(),
                Tables\Actions\DeleteBulkAction::make()->visible(fn () => static::userCan('parts.edit')),
            ]), 'Inventory');
    }

    public static function stockForm(): array
    {
        return [
            Forms\Components\Radio::make('direction')->label(__('What happened?'))->options(['in' => __('Pieces came in'), 'out' => __('Pieces went out'), 'set' => __('I counted the stock')])
                ->default('in')->required()->live()->inline(),
            Forms\Components\TextInput::make('qty')->label(fn (Get $get) => $get('direction') === 'set' ? __('Pieces counted on the shelf') : __('How many pieces'))
                ->numeric()->minValue(0)->required(),
            Forms\Components\Select::make('reason')->label(__('Reason'))->required()
                ->options(fn (Get $get) => match ($get('direction')) {
                    'in' => ['purchase' => __(StockMovement::REASONS['purchase']), 'return' => __(StockMovement::REASONS['return']), 'opening' => __(StockMovement::REASONS['opening']), 'adjust' => __(StockMovement::REASONS['adjust'])],
                    'out' => ['damage' => __(StockMovement::REASONS['damage']), 'adjust' => __(StockMovement::REASONS['adjust'])],
                    default => ['count' => __(StockMovement::REASONS['count'])],
                })->default(fn (Get $get) => $get('direction') === 'set' ? 'count' : null),
            Forms\Components\TextInput::make('note')->label(__('Note (optional)'))->maxLength(255),
        ];
    }

    public static function applyStock(Part $part, array $data): void
    {
        $n = (int) $data['qty'];
        $change = match ($data['direction']) {
            'in' => $n,
            'out' => -$n,
            default => $n - $part->qty,
        };
        if ($change === 0) {
            Notification::make()->title(__('Nothing changed: stock is already :n.', ['n' => $part->qty]))->send();

            return;
        }
        $part->moveStock($change, $data['reason'] ?? 'adjust', $data['note'] ?? null, $part->cost ?: null);
        Notification::make()->success()->title(__('Stock is now :n', ['n' => $part->qty]))->send();
    }

    public static function getRelations(): array
    {
        return [MovementsRelationManager::class];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListParts::route('/'),
            'create' => Pages\CreatePart::route('/create'),
            'edit' => Pages\EditPart::route('/{record}/edit'),
            'import' => Pages\ImportParts::route('/import'),
        ];
    }
}
