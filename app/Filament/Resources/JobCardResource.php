<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Resources\JobCardResource\Pages;
use App\Models\JobCard;
use App\Models\Part;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\ServiceHistory;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Forms\Set;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\HtmlString;

class JobCardResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = JobCard::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-clipboard-document-list';
    protected static ?int $navigationSort = 0;
    protected static ?string $recordTitleAttribute = 'number';
    protected static ?string $viewPermission = 'jobs.view';
    protected static ?string $editPermission = 'jobs.edit';

    public static function getNavigationGroup(): ?string { return __('Workshop'); }
    public static function getModelLabel(): string { return __('job card'); }
    public static function getPluralModelLabel(): string { return __('Job cards'); }

    protected static function closingService(Get $get): bool
    {
        return $get('status') === 'closed' && $get('work_type') === 'Servicing';
    }

    protected static function unusualKm(Get $get): bool
    {
        $km = (int) $get('next_service_after_km');

        return $get('work_type') === 'Servicing' && $km > 0 && ($km < 1000 || $km > 20000);
    }

    public static function nextPreview(Get $get): string
    {
        $km = is_numeric($get('next_service_after_km')) ? (int) $get('next_service_after_km') : null;
        $odo = is_numeric($get('odometer_km')) ? (int) $get('odometer_km') : null;
        $n = ServiceHistory::nextServiceFor('Servicing', $get('visit_on'), $odo, $km > 0 ? $km : null);
        if (! $n['on']) {
            return __('Enter the visit date to see the next service.');
        }
        $date = $n['on']->translatedFormat('j M Y');

        return $n['km']
            ? __('Next service due: :km km or :date, whichever comes first', ['km' => number_format($n['km']), 'date' => $date])
            : __('Next service due: :date. Enter the odometer and the km to add the km reading.', ['date' => $date]);
    }

    public static function form(Form $form): Form
    {
        $choices = collect(ServiceHistory::kmChoices())->mapWithKeys(fn ($v) => [(string) $v => number_format($v) . ' km'])->all();

        return $form->schema([
            Forms\Components\Section::make(__('Visit'))->columns(['default' => 1, 'md' => 2])->schema([
                Forms\Components\Select::make('vehicle_id')->label(__('Car'))->required()->searchable()
                    ->getSearchResultsUsing(fn (string $search) => Vehicle::with('customer')
                        ->where('plate', 'like', '%' . strtoupper($search) . '%')
                        ->orWhereHas('customer', fn ($q) => $q->where('name', 'like', "%$search%")->orWhere('phone', 'like', "%$search%"))
                        ->limit(30)->get()->mapWithKeys(fn (Vehicle $v) => [$v->id => $v->plate . ' · ' . trim($v->make . ' ' . $v->model) . ' · ' . $v->customer?->name])->all())
                    ->getOptionLabelUsing(fn ($value) => ($v = Vehicle::with('customer')->find($value)) ? $v->plate . ' · ' . trim($v->make . ' ' . $v->model) . ' · ' . $v->customer?->name : null),
                Forms\Components\DatePicker::make('visit_on')->label(__('Visit date'))->required()->default(today())->native(false)->displayFormat('d M Y')->live(),
                Forms\Components\TextInput::make('title')->label(__('Work done (title)'))->required()->maxLength(160)->placeholder(__('Major service')),
                Forms\Components\Select::make('work_type')->label(__('Type of work'))->required()->live()
                    ->options(collect(JobCard::WORK_TYPES)->mapWithKeys(fn ($t) => [$t => __($t)])->all()),
                Forms\Components\TextInput::make('odometer_km')->label(__('Odometer reading (km)'))->numeric()->integer()->minValue(0)->maxValue(2000000)
                    ->live(debounce: 400)->required(fn (Get $get) => static::closingService($get)),
                Forms\Components\Group::make()->visible(fn (Get $get) => $get('work_type') === 'Servicing')->schema([
                    Forms\Components\TextInput::make('next_service_after_km')->label(__('Next service after (km)'))
                        ->helperText(__('Choose from the oil used. Required before closing a servicing job card.'))
                        ->numeric()->integer()->minValue(1)->maxValue(100000)->live(debounce: 400)
                        ->required(fn (Get $get) => static::closingService($get))
                        ->afterStateUpdated(fn (Set $set, $state) => $set('km_quick', (string) $state)),
                    Forms\Components\ToggleButtons::make('km_quick')->hiddenLabel()->inline()->options($choices)->dehydrated(false)->live()
                        ->afterStateHydrated(fn (Forms\Components\ToggleButtons $c, Get $get) => $c->state((string) $get('next_service_after_km')))
                        ->afterStateUpdated(fn (Set $set, $state) => $state ? $set('next_service_after_km', (int) $state) : null),
                ]),
                Forms\Components\Placeholder::make('next_preview')->hiddenLabel()->columnSpanFull()
                    ->visible(fn (Get $get) => $get('work_type') === 'Servicing')
                    ->content(fn (Get $get) => new HtmlString('<strong>' . e(static::nextPreview($get)) . '</strong>')),
                Forms\Components\Checkbox::make('confirm_unusual')->columnSpanFull()->dehydrated(false)
                    ->label(fn (Get $get) => __(':km km is unusual. Tick to confirm it is correct.', ['km' => number_format((int) $get('next_service_after_km'))]))
                    ->visible(fn (Get $get) => static::unusualKm($get))->accepted(fn (Get $get) => static::unusualKm($get)),
                Forms\Components\Select::make('technician_id')->label(__('Technician'))->searchable()->preload()
                    ->options(fn () => User::where('active', true)->orderBy('name')->pluck('name', 'id')->all()),
                Forms\Components\Select::make('status')->label(__('Status'))->required()->default('open')->live()
                    ->options(collect(JobCard::STATUSES)->map(fn ($s) => __($s))->all())
                    ->helperText(__('Only closed job cards appear in the customer\'s service history.')),
                Forms\Components\Textarea::make('technician_note')->label(__("Technician's note"))->rows(2)->columnSpanFull(),
            ]),
            Forms\Components\Section::make(__('Parts and labour'))->schema([
                Forms\Components\Repeater::make('lines')->relationship()->hiddenLabel()->orderColumn('sort')
                    ->addActionLabel(__('Add a line'))->defaultItems(0)->columns(['default' => 1, 'md' => 12])->live()
                    ->schema([
                        Forms\Components\Select::make('kind')->label(__('Part or labour'))->options(['part' => __('Part'), 'labour' => __('Labour')])
                            ->default('part')->required()->live()->columnSpan(['md' => 2]),
                        Forms\Components\Select::make('part_id')->label(__('Part (optional)'))->searchable()->columnSpan(['md' => 3])
                            ->visible(fn (Get $get) => $get('kind') === 'part')
                            ->getSearchResultsUsing(fn (string $s) => Part::where('number', 'like', "%$s%")->orWhere('name', 'like', "%$s%")->limit(30)->get()
                                ->mapWithKeys(fn (Part $p) => [$p->id => trim($p->number . ' · ' . $p->name)])->all())
                            ->getOptionLabelUsing(fn ($v) => ($p = Part::find($v)) ? trim($p->number . ' · ' . $p->name) : null)
                            ->afterStateUpdated(function (Set $set, Get $get, $state) {
                                if ($state && ($p = Part::find($state)) && ! $get('description')) {
                                    $set('description', $p->name);
                                }
                            })->live(),
                        Forms\Components\TextInput::make('description')->label(__('Description'))->required()->maxLength(200)->columnSpan(['md' => 4]),
                        Forms\Components\TextInput::make('quantity')->label(__('Qty'))->numeric()->default(1)->minValue(0.01)->columnSpan(['md' => 1]),
                        Forms\Components\TextInput::make('amount')->label(__('TZS incl. VAT'))->numeric()->integer()->minValue(0)->required()
                            ->live(debounce: 500)->columnSpan(['md' => 2]),
                    ]),
                Forms\Components\Placeholder::make('lines_total')->label(__('Total, including VAT'))
                    ->content(fn (Get $get) => 'TZS ' . number_format(collect($get('lines') ?? [])->sum(fn ($l) => (int) ($l['amount'] ?? 0)))),
            ]),
            Forms\Components\Section::make(__('Recommendations'))->description(__('Work advised but not done yet. Set the date when it is done.'))->collapsible()->schema([
                Forms\Components\Repeater::make('recommendations')->relationship()->hiddenLabel()->defaultItems(0)
                    ->addActionLabel(__('Add a recommendation'))->columns(['default' => 1, 'md' => 4])
                    ->mutateRelationshipDataBeforeCreateUsing(function (array $data, Get $get) {
                        $data['vehicle_id'] = $get('vehicle_id');

                        return $data;
                    })
                    ->schema([
                        Forms\Components\Textarea::make('description')->label(__('Recommendation'))->required()->rows(2)->columnSpan(['md' => 3]),
                        Forms\Components\DatePicker::make('done_on')->label(__('Done on (leave empty if not yet)'))->native(false)->displayFormat('d M Y'),
                    ]),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->defaultSort('visit_on', 'desc')
            ->modifyQueryUsing(fn (Builder $q) => $q->with(['vehicle', 'customer', 'technician', 'lines']))
            ->columns([
                Tables\Columns\TextColumn::make('number')->label(__('Job card'))->searchable()->sortable()->weight('semibold'),
                Tables\Columns\TextColumn::make('visit_on')->label(__('Date'))->date('d M Y')->sortable(),
                Tables\Columns\TextColumn::make('vehicle.plate')->label(__('Car'))->badge()->color('warning')->searchable(),
                Tables\Columns\TextColumn::make('customer.name')->label(__('Customer'))->searchable()->toggleable(),
                Tables\Columns\TextColumn::make('title')->label(__('Work'))->description(fn (JobCard $j) => __($j->work_type))->wrap(),
                Tables\Columns\TextColumn::make('odometer_km')->label(__('Odometer'))->numeric()->toggleable(),
                Tables\Columns\TextColumn::make('total')->label(__('TZS'))->alignEnd()
                    ->state(fn (JobCard $j) => number_format(ServiceHistory::visitTotal($j))),
                Tables\Columns\TextColumn::make('status')->label(__('Status'))->badge()
                    ->formatStateUsing(fn ($state) => __(JobCard::STATUSES[$state] ?? $state))
                    ->color(fn ($state) => ['draft' => 'gray', 'open' => 'warning', 'closed' => 'success'][$state] ?? 'gray'),
                Tables\Columns\TextColumn::make('next_service_on')->label(__('Next service'))->toggleable()
                    ->state(fn (JobCard $j) => $j->work_type === 'Servicing' && $j->next_service_on
                        ? trim($j->next_service_on->format('d M Y') . ($j->next_service_km ? ' / ' . number_format($j->next_service_km) . ' km' : ''))
                        : null),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('status')->label(__('Status'))->options(collect(JobCard::STATUSES)->map(fn ($s) => __($s))->all()),
                Tables\Filters\SelectFilter::make('work_type')->label(__('Type of work'))->options(collect(JobCard::WORK_TYPES)->mapWithKeys(fn ($t) => [$t => __($t)])->all()),
            ])
            ->actions([Tables\Actions\EditAction::make()]), 'Job cards');
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListJobCards::route('/'),
            'create' => Pages\CreateJobCard::route('/create'),
            'edit' => Pages\EditJobCard::route('/{record}/edit'),
        ];
    }
}
