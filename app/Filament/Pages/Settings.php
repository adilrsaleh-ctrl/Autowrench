<?php

namespace App\Filament\Pages;

use App\Models\Bay;
use App\Models\Setting;
use Filament\Forms;
use Filament\Forms\Concerns\InteractsWithForms;
use Filament\Forms\Contracts\HasForms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Illuminate\Support\Facades\DB;

class Settings extends Page implements HasForms
{
    use InteractsWithForms;

    protected static ?string $navigationIcon = 'heroicon-o-cog-6-tooth';
    protected static ?int $navigationSort = 20;
    protected static string $view = 'filament.pages.settings';

    public ?array $data = [];

    public static function getNavigationGroup(): ?string { return __('Business'); }
    public static function getNavigationLabel(): string { return __('Settings'); }
    public function getTitle(): string { return __('Settings'); }

    public static function canAccess(): bool
    {
        return (bool) auth()->user()?->can('settings.manage');
    }

    public function mount(): void
    {
        $vals = [];
        foreach (array_keys(Setting::DEFAULTS) as $k) {
            $vals[$k] = Setting::get($k);
        }
        $vals['service_km_choices'] = array_map('strval', \App\Services\ServiceHistory::kmChoices());
        $vals['bays'] = Bay::orderBy('sort')->get(['id', 'name', 'active'])->toArray();
        $this->form->fill($vals);
    }

    public function form(Form $form): Form
    {
        return $form->statePath('data')->schema([
            Forms\Components\Section::make(__('Business'))->columns(['default' => 1, 'md' => 2])->schema([
                Forms\Components\TextInput::make('business_name')->label(__('Business name'))->required()->maxLength(120),
                Forms\Components\TextInput::make('business_tagline')->label(__('Line under the name'))->maxLength(120),
                Forms\Components\TextInput::make('phone')->label(__('Phone'))->maxLength(40),
                Forms\Components\TextInput::make('email')->label(__('Email'))->email()->maxLength(160),
                Forms\Components\Textarea::make('address')->label(__('Address'))->rows(2)->columnSpanFull(),
                Forms\Components\TextInput::make('tin')->label(__('TIN'))->maxLength(30),
                Forms\Components\TextInput::make('vrn')->label(__('VRN'))->maxLength(30),
                Forms\Components\TimePicker::make('open_from')->label(__('Opens at'))->seconds(false),
                Forms\Components\TimePicker::make('open_to')->label(__('Closes at'))->seconds(false),
            ]),
            Forms\Components\Section::make(__('VAT'))->columns(2)->schema([
                Forms\Components\Toggle::make('vat_on')->label(__('Add VAT to bills'))->live()->inline(false),
                Forms\Components\TextInput::make('vat_rate')->label(__('VAT rate (%)'))->numeric()->minValue(0)->maxValue(50)->visible(fn (Get $get) => $get('vat_on')),
            ]),
            Forms\Components\Section::make(__('Workshop bays'))->schema([
                Forms\Components\Repeater::make('bays')->hiddenLabel()->addActionLabel(__('Add a bay'))->reorderable()->columns(2)
                    ->schema([
                        Forms\Components\Hidden::make('id'),
                        Forms\Components\TextInput::make('name')->label(__('Bay name'))->required()->maxLength(60),
                        Forms\Components\Toggle::make('active')->label(__('In use'))->default(true)->inline(false),
                    ]),
            ]),
            Forms\Components\Section::make(__('Stock'))->columns(3)->schema([
                Forms\Components\TextInput::make('low_stock_default')->label(__('Default low stock alert'))->numeric()->minValue(0),
                Forms\Components\TextInput::make('slow_stock_days')->label(__('Slow stock after (days without a sale)'))->numeric()->minValue(7),
                Forms\Components\TextInput::make('dead_stock_days')->label(__('Dead stock after (days without a sale)'))->numeric()->minValue(14),
            ]),
            Forms\Components\Section::make(__('Servicing'))->columns(['default' => 1, 'md' => 2])
                ->description(__('Next service is due at the km staff choose on the job card, or after these months, whichever comes first.'))->schema([
                Forms\Components\TextInput::make('service_months')->label(__('Next service after (months)'))->numeric()->integer()->minValue(1)->maxValue(24)->required(),
                Forms\Components\TagsInput::make('service_km_choices')->label(__('Quick km choices on the job card'))
                    ->placeholder(__('Type a number and press Enter'))->splitKeys([',', ' '])
                    ->nestedRecursiveRules(['integer', 'min:1', 'max:100000']),
            ]),
        ]);
    }

    public function save(): void
    {
        $data = $this->form->getState();
        $data['service_months'] = (int) $data['service_months'];
        $data['service_km_choices'] = collect($data['service_km_choices'] ?? [])->map(fn ($v) => (int) preg_replace('/\D/', '', (string) $v))
            ->filter(fn ($v) => $v > 0)->unique()->sort()->values()->all();
        DB::transaction(function () use ($data) {
            foreach (array_keys(Setting::DEFAULTS) as $k) {
                if (array_key_exists($k, $data)) {
                    Setting::put($k, $data[$k]);
                }
            }
            $keep = [];
            foreach (array_values($data['bays'] ?? []) as $i => $b) {
                $bay = ! empty($b['id']) ? Bay::find($b['id']) : null;
                $bay ??= new Bay();
                $bay->fill(['name' => $b['name'], 'active' => (bool) ($b['active'] ?? true), 'sort' => $i])->save();
                $keep[] = $bay->id;
            }
            Bay::whereNotIn('id', $keep)->update(['active' => false]);
        });
        Notification::make()->success()->title(__('Settings saved'))->send();
    }
}
