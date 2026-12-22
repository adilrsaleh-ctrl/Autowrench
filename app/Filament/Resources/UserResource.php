<?php

namespace App\Filament\Resources;

use App\Filament\Concerns\HasReportButtons;
use App\Filament\Forms\PhoneInput;
use App\Filament\Resources\UserResource\Pages;
use App\Models\User;
use App\Support\Perms;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Forms\Set;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Staff logins with detailed permissions. Only the owner (or someone given "Manage staff") sees this. */
class UserResource extends Resource
{
    use HasReportButtons;

    protected static ?string $model = User::class;
    protected static bool $hasTitleCaseModelLabel = false;
    protected static ?string $navigationIcon = 'heroicon-o-identification';
    protected static ?int $navigationSort = 8;

    public static function getNavigationGroup(): ?string { return __('Business'); }
    public static function getNavigationLabel(): string { return __('Staff and logins'); }
    public static function getModelLabel(): string { return __('staff login'); }
    public static function getPluralModelLabel(): string { return __('Staff and logins'); }

    public static function canViewAny(): bool { return (bool) auth()->user()?->can('staff.manage'); }
    public static function canCreate(): bool { return static::canViewAny(); }
    public static function canEdit(Model $record): bool { return static::canViewAny() && (! $record->is_owner || auth()->user()->is_owner); }
    public static function canDelete(Model $record): bool { return static::canViewAny() && $record->id !== auth()->id() && ! $record->is_owner; }

    public static function roleOptions(): array
    {
        return collect(array_keys(Perms::ROLES))->mapWithKeys(fn ($r) => [$r => __($r)])->put('Other', __('Other'))->all();
    }

    public static function form(Form $form): Form
    {
        $groups = [];
        foreach (Perms::GROUPS as $g => $items) {
            $groups[] = Forms\Components\CheckboxList::make('perm_' . md5($g))->label(__($g))
                ->options(collect($items)->map(fn ($l) => __($l))->all())->columns(['default' => 1, 'md' => 2])->bulkToggleable()
                ->dehydrated(false)->visible(fn (Get $get) => ! $get('is_owner'));
        }

        return $form->schema([
            Forms\Components\Section::make(__('Login'))->columns(['default' => 1, 'md' => 2])->schema([
                Forms\Components\TextInput::make('name')->label(__('Full name'))->required()->maxLength(120),
                Forms\Components\Select::make('role')->label(__('Role'))->options(fn () => static::roleOptions())->required()->live()
                    ->disabled(fn (Get $get) => $get('is_owner'))
                    ->afterStateUpdated(function (?string $state, Set $set) {
                        $defaults = Perms::ROLES[$state] ?? [];
                        foreach (Perms::GROUPS as $g => $items) {
                            $set('perm_' . md5($g), array_values(array_intersect(array_keys($items), $defaults)));
                        }
                    })
                    ->helperText(__('Choosing a role ticks its usual permissions. You can change them below.')),
                PhoneInput::make('phone', 'users')->required()->helperText(__('Staff log in with this phone number.')),
                Forms\Components\TextInput::make('email')->label(__('Email (optional)'))->email()->unique(ignoreRecord: true),
                Forms\Components\TextInput::make('password')->label(fn (?User $record) => $record ? __('New password (leave empty to keep)') : __('Password'))
                    ->password()->revealable()->minLength(8)->required(fn (?User $record) => $record === null)
                    ->dehydrated(fn ($state) => filled($state))
                    ->helperText(__('At least 8 characters. Give it to the staff member in person.')),
                Forms\Components\Select::make('locale')->label(__('Language'))->options(['en' => 'English', 'sw' => 'Kiswahili'])->default('en')->required(),
                Forms\Components\Toggle::make('active')->label(__('Login is active'))->default(true)->inline(false)
                    ->helperText(__('Turn off to block the login without deleting it.')),
                Forms\Components\Toggle::make('is_owner')->label(__('Co-owner (full access)'))->inline(false)->live()
                    ->visible(fn () => auth()->user()->is_owner),
            ]),
            Forms\Components\Section::make(__('Permissions'))->description(__('Give each person only what they need.'))
                ->visible(fn (Get $get) => ! $get('is_owner'))->schema($groups),
        ]);
    }

    /** Spread a user's permissions over the grouped checkboxes. */
    public static function permState(?User $user): array
    {
        $have = $user ? $user->getAllPermissions()->pluck('name')->all() : [];
        $out = [];
        foreach (Perms::GROUPS as $g => $items) {
            $out['perm_' . md5($g)] = array_values(array_intersect(array_keys($items), $have));
        }

        return $out;
    }

    public static function savePerms(User $user, array $data): void
    {
        if ($user->is_owner) {
            $user->syncRoles([]);
            $user->syncPermissions([]);

            return;
        }
        $perms = [];
        foreach (Perms::GROUPS as $g => $items) {
            $perms = array_merge($perms, array_intersect(array_keys($items), $data['perm_' . md5($g)] ?? []));
        }
        $user->syncRoles([]);           // permissions are stored per person, so changes never affect others
        $user->syncPermissions($perms);
    }

    public static function table(Table $table): Table
    {
        return static::withReportButtons($table
            ->modifyQueryUsing(fn (Builder $query) => $query->with(['roles.permissions', 'permissions']))
            ->columns([
                Tables\Columns\TextColumn::make('name')->label(__('Name'))->searchable()->sortable()->weight('semibold'),
                Tables\Columns\TextColumn::make('role')->label(__('Role'))->badge()->color(fn (User $u) => $u->is_owner ? 'primary' : 'gray')
                    ->formatStateUsing(fn ($state, User $record) => $record->is_owner ? __('Owner') : __($state)),
                Tables\Columns\TextColumn::make('phone')->label(__('Phone')),
                Tables\Columns\TextColumn::make('email')->label(__('Email'))->toggleable(),
                Tables\Columns\TextColumn::make('perm_count')->label(__('Permissions'))->alignEnd()
                    ->state(fn (User $u) => $u->is_owner ? __('All') : $u->getAllPermissions()->count()),
                Tables\Columns\IconColumn::make('active')->label(__('Active'))->boolean(),
                Tables\Columns\TextColumn::make('last_login_at')->label(__('Last login'))->since()->sortable(),
            ])
            ->actions([Tables\Actions\EditAction::make()]), 'Staff and logins');
    }

    public static function getPages(): array
    {
        return ['index' => Pages\ListUsers::route('/'), 'create' => Pages\CreateUser::route('/create'), 'edit' => Pages\EditUser::route('/{record}/edit')];
    }
}
