<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\ChecksPermissions;
use App\Filament\Concerns\HasReportButtons;
use App\Filament\Resources\PartTypeResource\Pages;
use App\Models\PartGroup;
use App\Models\PartType;
use Illuminate\Database\Eloquent\Builder;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

/** The parts catalogue: 17 groups and every part type, with how many numbers each has. */
class PartTypeResource extends Resource
{
    use ChecksPermissions, HasReportButtons;

    protected static ?string $model = PartType::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-squares-2x2';
    protected static ?int $navigationSort = 2;
    protected static ?string $viewPermission = 'parts.view';
    protected static ?string $editPermission = 'parts.edit';

    public static function getNavigationGroup(): ?string { return __('Parts'); }
    public static function getNavigationLabel(): string { return __('Parts catalogue'); }
    public static function getModelLabel(): string { return __('part type'); }
    public static function getPluralModelLabel(): string { return __('Parts catalogue'); }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make()->columns(['default' => 1, 'md' => 3])->schema([
                Forms\Components\Select::make('part_group_id')->label(__('Group'))->relationship('group', 'name')->required()->preload(),
                Forms\Components\TextInput::make('section')->label(__('Section inside the group'))->maxLength(80)
                    ->datalist(fn () => PartType::query()->distinct()->pluck('section')->filter()->all()),
                Forms\Components\TextInput::make('name')->label(__('Part type'))->required()->unique(ignoreRecord: true)->maxLength(120),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->modifyQueryUsing(fn (Builder $query) => $query->with('group')->withCount(['parts', 'parts as stocked_count' => fn ($p) => $p->where('qty', '>', 0)]))
            ->defaultSort(fn (Builder $query) => $query->orderBy(PartGroup::select('sort')->whereColumn('part_groups.id', 'part_types.part_group_id'))->orderBy('sort'))
            ->defaultGroup(Tables\Grouping\Group::make('group.name')->label(__('Group'))->collapsible())
            ->columns([
                Tables\Columns\TextColumn::make('name')->label(__('Part type'))->searchable()->weight('semibold')->wrap(),
                Tables\Columns\TextColumn::make('section')->label(__('Section'))->searchable()->toggleable(),
                Tables\Columns\TextColumn::make('parts_count')->label(__('Part numbers'))->numeric()->sortable()->alignEnd()
                    ->formatStateUsing(fn ($state) => $state ?: __('No numbers yet'))->color(fn ($state) => $state ? null : 'gray'),
                Tables\Columns\TextColumn::make('stocked_count')->label(__('In stock'))->numeric()->alignEnd()
                    ->visible(fn () => auth()->user()->can('stock.view')),
            ])
            ->filters([Tables\Filters\SelectFilter::make('part_group_id')->label(__('Group'))->relationship('group', 'name')])
            ->actions([
                Tables\Actions\Action::make('numbers')->label(__('See numbers'))->icon('heroicon-o-list-bullet')->color('gray')
                    ->url(fn (PartType $t) => PartResource::getUrl('index', ['tableFilters' => ['part_type_id' => ['value' => $t->id]]])),
                Tables\Actions\Action::make('add')->label(__('Add a number'))->icon('heroicon-o-plus')
                    ->visible(fn () => auth()->user()->can('parts.edit'))
                    ->url(fn (PartType $t) => PartResource::getUrl('create', ['type' => $t->id])),
                Tables\Actions\EditAction::make(),
            ]), 'Parts catalogue');
    }

    public static function getPages(): array
    {
        return ['index' => Pages\ListPartTypes::route('/'), 'create' => Pages\CreatePartType::route('/create'), 'edit' => Pages\EditPartType::route('/{record}/edit')];
    }
}
