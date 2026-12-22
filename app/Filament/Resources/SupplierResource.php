<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Resources\SupplierResource\Pages;
use App\Models\Supplier;
use Illuminate\Database\Eloquent\Builder;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class SupplierResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = Supplier::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-building-storefront';
    protected static ?int $navigationSort = 4;
    protected static ?string $viewPermission = 'suppliers.view';
    protected static ?string $editPermission = 'suppliers.edit';

    public static function getNavigationGroup(): ?string { return __('Parts'); }
    public static function getModelLabel(): string { return __('supplier'); }
    public static function getPluralModelLabel(): string { return __('Suppliers'); }

    public static function form(Form $form): Form
    {
        $pay = ['Bank transfer' => __('Bank transfer'), 'M-Pesa' => 'M-Pesa', 'Tigo Pesa' => 'Tigo Pesa', 'Airtel Money' => 'Airtel Money', 'Cash' => __('Cash'), 'Alipay' => 'Alipay', 'WeChat Pay' => 'WeChat Pay', 'Western Union' => 'Western Union'];

        return $form->schema([
            Forms\Components\Section::make()->columns(2)->schema([
                Forms\Components\TextInput::make('name')->label(__('Supplier name'))->required()->maxLength(160),
                Forms\Components\TextInput::make('contact')->label(__('Contact person'))->maxLength(120),
                Forms\Components\TextInput::make('phone')->label(__('Phone (any country)'))->tel()->maxLength(30),
                Forms\Components\TextInput::make('email')->label(__('Email'))->email()->maxLength(160),
                Forms\Components\Select::make('payment_1')->label(__('Payment method 1'))->options($pay),
                Forms\Components\TextInput::make('payment_1_details')->label(__('Details (account, number)'))->maxLength(255),
                Forms\Components\Select::make('payment_2')->label(__('Payment method 2'))->options($pay),
                Forms\Components\TextInput::make('payment_2_details')->label(__('Details (account, number)'))->maxLength(255),
                Forms\Components\Textarea::make('notes')->label(__('Notes'))->rows(2)->columnSpanFull(),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->modifyQueryUsing(fn (Builder $query) => $query->withCount('parts'))
            ->columns([
                Tables\Columns\TextColumn::make('name')->label(__('Supplier'))->searchable()->sortable()->weight('semibold')->wrap(),
                Tables\Columns\TextColumn::make('contact')->label(__('Contact'))->searchable(),
                Tables\Columns\TextColumn::make('phone')->label(__('Phone')),
                Tables\Columns\TextColumn::make('email')->label(__('Email'))->toggleable(),
                Tables\Columns\TextColumn::make('payment_1')->label(__('Payment'))->description(fn ($record) => $record->payment_2),
                Tables\Columns\TextColumn::make('parts_count')->label(__('Parts'))->numeric()->sortable()->alignEnd(),
            ])
            ->actions([Tables\Actions\EditAction::make()]), 'Suppliers');
    }

    public static function getPages(): array
    {
        return ['index' => Pages\ListSuppliers::route('/'), 'create' => Pages\CreateSupplier::route('/create'), 'edit' => Pages\EditSupplier::route('/{record}/edit')];
    }
}
