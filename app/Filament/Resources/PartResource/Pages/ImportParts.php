<?php

namespace App\Filament\Resources\PartResource\Pages;

use App\Filament\Resources\PartResource;
use App\Models\Part;
use App\Models\PartType;
use App\Support\PartMatcher;
use Filament\Forms;
use Filament\Forms\Concerns\InteractsWithForms;
use Filament\Forms\Contracts\HasForms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\Page;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\IOFactory;

/** Import a supplier's Excel or CSV list: the app maps the columns, places each line in a part group and matches chassis codes. */
class ImportParts extends Page implements HasForms
{
    use InteractsWithForms;

    protected static string $resource = PartResource::class;
    protected static string $view = 'filament.pages.import-parts';

    public ?array $data = [];
    public array $headers = [];
    public array $preview = [];
    public int $total = 0;

    public static function canAccess(array $parameters = []): bool
    {
        return (bool) auth()->user()?->can('parts.edit');
    }

    public function getTitle(): string
    {
        return __('Import a supplier list');
    }

    public function mount(): void
    {
        $this->form->fill(['currency' => 'TZS', 'rate' => 1, 'header_row' => 1]);
    }

    public function form(Form $form): Form
    {
        $cols = fn () => $this->headers;

        return $form->statePath('data')->schema([
            Forms\Components\Section::make(__('1. The file'))->schema([
                Forms\Components\FileUpload::make('file')->label(__('Excel or CSV file'))->disk('local')->directory('imports')
                    ->acceptedFileTypes(['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/csv', 'text/plain'])
                    ->maxSize(20480)->required()->live()->afterStateUpdated(fn () => $this->readHeaders()),
                Forms\Components\TextInput::make('header_row')->label(__('Row with the column names'))->numeric()->minValue(1)->live(onBlur: true)
                    ->afterStateUpdated(fn () => $this->readHeaders()),
                Forms\Components\TextInput::make('source')->label(__('Supplier or list name'))->placeholder(__('e.g. Winners order SO-234055'))->maxLength(200),
            ])->columns(3),
            Forms\Components\Section::make(__('2. Which column is which'))->visible(fn () => filled($this->headers))->columns(3)->schema([
                Forms\Components\Select::make('map.number')->label(__('Part number'))->options($cols)->required()->live(),
                Forms\Components\Select::make('map.desc')->label(__('Description / part name'))->options($cols)->live(),
                Forms\Components\Select::make('map.app')->label(__('Application (cars, chassis)'))->options($cols)->live(),
                Forms\Components\Select::make('map.cost')->label(__('Cost price'))->options($cols)->live(),
                Forms\Components\Select::make('map.brand')->label(__('Brand'))->options($cols)->live(),
                Forms\Components\Select::make('map.bin')->label(__('Bin location'))->options($cols)->live(),
                Forms\Components\Select::make('currency')->label(__('Prices in the file are in'))->options(['TZS' => 'TZS', 'USD' => 'USD', 'CNY' => 'CNY (yuan)'])->live(),
                Forms\Components\TextInput::make('rate')->label(__('1 unit = how many TZS'))->numeric()->minValue(0)->visible(fn (Get $get) => $get('currency') !== 'TZS'),
            ]),
        ]);
    }

    protected function path(): ?string
    {
        $f = $this->data['file'] ?? null;
        if (is_array($f)) {
            $f = reset($f);
        }
        if ($f instanceof \Livewire\Features\SupportFileUploads\TemporaryUploadedFile) {
            return $f->getRealPath();
        }

        return $f ? Storage::disk('local')->path($f) : null;
    }

    protected function rows(): array
    {
        $p = $this->path();
        if (! $p || ! is_file($p)) {
            return [];
        }
        $sheet = IOFactory::load($p)->getActiveSheet();

        return $sheet->toArray(null, true, true, false);
    }

    public function readHeaders(): void
    {
        $rows = $this->rows();
        $hr = max(1, (int) ($this->data['header_row'] ?? 1)) - 1;
        $head = $rows[$hr] ?? [];
        $this->headers = collect($head)->mapWithKeys(fn ($h, $i) => [$i => trim((string) $h) !== '' ? (string) $h : __('Column :n', ['n' => $i + 1])])->all();
        $this->total = max(0, count($rows) - $hr - 1);
        $find = function (string $re) use ($head) {
            foreach ($head as $i => $h) {
                if (preg_match($re, mb_strtolower((string) $h))) {
                    return $i;
                }
            }

            return null;
        };
        $this->data['map'] = [
            'number' => $find('/part ?no|part ?number|oem|^no\.?$|code|item/'),
            'desc' => $find('/desc|name|product/'),
            'app' => $find('/applic|model|car|vehicle|fit/'),
            'cost' => $find('/price|cost|unit/'),
            'brand' => $find('/brand|make/'),
            'bin' => $find('/bin|shelf|location|rack/'),
        ];
        $this->buildPreview();
    }

    public function updatedData(): void
    {
        $this->buildPreview();
    }

    protected function money($v): int
    {
        $n = (float) preg_replace('/[^\d.]/', '', (string) $v);
        $rate = ($this->data['currency'] ?? 'TZS') === 'TZS' ? 1 : (float) ($this->data['rate'] ?? 1);

        return (int) round($n * $rate);
    }

    protected function buildPreview(): void
    {
        $map = $this->data['map'] ?? [];
        if (! isset($map['number'])) {
            $this->preview = [];

            return;
        }
        $rows = array_slice($this->rows(), max(1, (int) ($this->data['header_row'] ?? 1)), 6);
        $this->preview = collect($rows)->map(function ($r) use ($map) {
            $desc = isset($map['desc']) ? (string) ($r[$map['desc']] ?? '') : '';
            $type = PartMatcher::guessType($desc);
            $app = isset($map['app']) ? (string) ($r[$map['app']] ?? '') : '';

            return [
                'number' => (string) ($r[$map['number']] ?? ''),
                'desc' => mb_strimwidth($desc, 0, 50, '…'),
                'goes_to' => $type ? $type->group->name . ' › ' . $type->name : __('Unsorted (choose later)'),
                'cars' => count(PartMatcher::matchFits($app . ' ' . $desc)),
                'cost' => isset($map['cost']) ? $this->money($r[$map['cost']] ?? 0) : 0,
            ];
        })->all();
    }

    public function import(): void
    {
        $this->form->validate();
        $map = $this->data['map'];
        $rows = array_slice($this->rows(), max(1, (int) $this->data['header_row']));
        $unsorted = PartType::where('name', 'Unsorted part')->value('id');
        $source = $this->data['source'] ?: __('Imported list');
        $new = $updated = 0;
        DB::transaction(function () use ($rows, $map, $unsorted, $source, &$new, &$updated) {
            $seen = [];
            foreach ($rows as $r) {
                $number = strtoupper(trim((string) ($r[$map['number']] ?? '')));
                if ($number === '' || isset($seen[Part::key($number)])) {
                    continue;
                }
                $seen[Part::key($number)] = true;
                $desc = isset($map['desc']) ? trim((string) ($r[$map['desc']] ?? '')) : '';
                $app = isset($map['app']) ? trim((string) ($r[$map['app']] ?? '')) : '';
                $part = Part::where('number_key', Part::key($number))->first() ?? new Part(['number' => $number]);
                $part->exists ? $updated++ : $new++;
                $part->part_type_id ??= PartMatcher::guessType($desc)?->id ?? $unsorted;
                $part->description = $part->description ?: ($desc ?: null);
                $part->brand = $part->brand ?: (isset($map['brand']) ? trim((string) ($r[$map['brand']] ?? '')) ?: null : null);
                $part->bin_location = $part->bin_location ?: (isset($map['bin']) ? trim((string) ($r[$map['bin']] ?? '')) ?: null : null);
                $part->fits_text = $app ?: $part->fits_text;
                $cost = isset($map['cost']) ? $this->money($r[$map['cost']] ?? 0) : 0;
                if ($cost) {
                    $part->cost = $cost;
                }
                $part->source = $source;
                $part->in_inventory = true;
                $part->save();
                $fits = PartMatcher::matchFits($app . ' ' . $desc);
                if ($fits) {
                    $part->fits()->syncWithoutDetaching($fits);
                }
            }
        });
        Notification::make()->success()->title(__('Imported: :new new part numbers, :upd updated', ['new' => $new, 'upd' => $updated]))
            ->body(__('Parts the app could not place are in the "Unsorted" group. Parts without a photo show in "Needs a photo".'))->send();
        $this->redirect(PartResource::getUrl('index'));
    }
}
