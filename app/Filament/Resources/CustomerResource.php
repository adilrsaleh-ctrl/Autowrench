<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Forms\CarPicker;
use App\Filament\Forms\PhoneInput;
use App\Filament\Resources\CustomerResource\Pages;
use App\Models\Customer;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

class CustomerResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = Customer::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-user-group';
    protected static ?int $navigationSort = 1;
    protected static ?string $recordTitleAttribute = 'name';
    protected static ?string $viewPermission = 'customers.view';
    protected static ?string $editPermission = 'customers.edit';
    protected static ?string $deletePermission = 'customers.delete';

    public static function getNavigationGroup(): ?string { return __('Customers'); }
    public static function getModelLabel(): string { return __('customer'); }
    public static function getPluralModelLabel(): string { return __('Customers'); }
    public static function getGloballySearchableAttributes(): array { return ['name', 'phone', 'code', 'vehicles.plate']; }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make(__('Customer'))->columns(2)->schema([
                Forms\Components\TextInput::make('name')->label(__('Full name'))->required()->maxLength(120),
                PhoneInput::make('phone', 'customers', __('A customer with this phone number is already registered.'))->required(),
                Forms\Components\TextInput::make('phone_alt')->label(__('Alternative phone (optional)'))->tel()->prefix('+255')
                    ->placeholder('7XX XXX XXX')->maxLength(20)
                    ->formatStateUsing(fn (?string $state) => $state ? \App\Support\Phone::digits9($state) : null)
                    ->dehydrateStateUsing(fn (?string $state) => $state ? \App\Support\Phone::normalize($state) : null)
                    ->rule(fn () => function (string $attribute, $value, \Closure $fail) {
                        if ($value && ! \App\Support\Phone::valid($value)) {
                            $fail(__('Enter 9 digits, for example 712 345 678.'));
                        }
                    }),
                Forms\Components\TextInput::make('email')->label(__('Email (optional)'))->email()->maxLength(160),
                Forms\Components\Select::make('locale')->label(__('Message language'))->options(['sw' => 'Kiswahili', 'en' => 'English'])->default('sw')->required(),
                Forms\Components\Textarea::make('notes')->label(__('Notes'))->rows(2)->columnSpanFull(),
            ]),
            Forms\Components\Section::make(__('Cars'))->description(__('A customer can have many cars. Press "Add another car" for each one.'))->schema([
                Forms\Components\Repeater::make('vehicles')->relationship()->hiddenLabel()
                    ->addActionLabel(__('Add another car'))->defaultItems(1)->collapsible()
                    ->itemLabel(fn (array $state) => trim(($state['plate'] ?? '') . ' ' . ($state['make'] ?? '') . ' ' . ($state['model'] ?? '')) ?: __('Car'))
                    ->schema(CarPicker::vehicleFields()),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->defaultSort('total_spent', 'desc')
            ->modifyQueryUsing(fn (Builder $query) => $query->with('vehicles'))
            ->columns([
                Tables\Columns\TextColumn::make('name')->label(__('Customer'))->searchable()->sortable()->weight('semibold')
                    ->description(fn (Customer $c) => $c->code),
                Tables\Columns\TextColumn::make('phone')->label(__('Phone'))->searchable()->copyable(),
                Tables\Columns\TextColumn::make('vehicles.plate')->label(__('Cars'))->badge()->color('warning')->searchable()
                    ->listWithLineBreaks()->limitList(3)->expandableLimitedList(),
                Tables\Columns\TextColumn::make('cars_text')->label(__('Car models'))->toggleable()
                    ->state(fn (Customer $c) => $c->vehicles->map(fn ($v) => trim($v->make . ' ' . $v->model))->filter()->unique()->implode(', ')),
                Tables\Columns\TextColumn::make('total_spent')->label(__('Spent (TZS)'))->numeric()->sortable()->alignEnd(),
                Tables\Columns\TextColumn::make('locale')->label(__('Language'))->formatStateUsing(fn ($state) => $state === 'en' ? 'English' : 'Kiswahili')->toggleable(isToggledHiddenByDefault: true),
                Tables\Columns\TextColumn::make('email')->label(__('Email'))->toggleable(isToggledHiddenByDefault: true),
                Tables\Columns\TextColumn::make('created_at')->label(__('Customer since'))->date('d M Y')->sortable()->toggleable(),
            ])
            ->filters([
                Tables\Filters\Filter::make('has_spent')->label(__('Has spent money'))->query(fn (Builder $query) => $query->where('total_spent', '>', 0)),
                Tables\Filters\SelectFilter::make('locale')->label(__('Message language'))->options(['sw' => 'Kiswahili', 'en' => 'English']),
                Tables\Filters\SelectFilter::make('make')->label(__('Car make'))
                    ->options(fn () => \App\Models\CarMake::orderBy('name')->pluck('name', 'name')->all())
                    ->query(fn (Builder $query, array $data) => $data['value'] ? $query->whereHas('vehicles', fn ($v) => $v->where('make', $data['value'])) : $query),
            ])
            ->actions([Tables\Actions\EditAction::make()])
            ->bulkActions([Tables\Actions\DeleteBulkAction::make()]), 'Customers');
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListCustomers::route('/'),
            'create' => Pages\CreateCustomer::route('/create'),
            'edit' => Pages\EditCustomer::route('/{record}/edit'),
        ];
    }
}
