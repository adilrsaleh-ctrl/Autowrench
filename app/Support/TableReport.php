<?php

namespace App\Support;

use App\Models\Setting;
use Barryvdh\DomPDF\Facade\Pdf;
use Filament\Tables\Columns\Column;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Contracts\HasTable;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Turns whatever a list shows (its filters, search, sort and visible columns) into a report.
 * Used by the Excel and PDF buttons at the bottom of every list.
 */
class TableReport
{
    public const MAX_ROWS = 20000;
    public const PDF_MAX_ROWS = 1000;

    public function __construct(protected HasTable $livewire, protected string $title) {}

    /** @return Collection<int, Column> */
    protected function columns(): Collection
    {
        return collect($this->livewire->getTable()->getColumns())
            ->reject(fn (Column $c) => $c->isHidden() || $c instanceof ImageColumn
                || ($c->isToggleable() && $this->livewire->isTableColumnToggledHidden($c->getName()))
                || ($c->getExtraAttributes()['data-no-report'] ?? false))
            ->values();
    }

    public function rows(): array
    {
        $cols = $this->columns();
        $query = $this->livewire->getFilteredSortedTableQuery();
        $records = $query->limit(self::MAX_ROWS)->get();
        $rows = [];
        foreach ($records as $i => $record) {
            $row = [];
            foreach ($cols as $c) {
                $c->record($record)->rowLoop((object) ['index' => $i, 'iteration' => $i + 1]);
                $state = $c->getState();
                $row[] = $this->cell($c, $state);
            }
            $rows[] = $row;
        }

        return [$cols->map(fn (Column $c) => strip_tags((string) $c->getLabel()))->all(), $rows, $cols->map(fn ($c) => $this->isNumeric($c))->all()];
    }

    protected function isNumeric(Column $c): bool
    {
        return $c instanceof TextColumn && ($c->getExtraAttributes()['data-numeric'] ?? false || $c->isNumeric());
    }

    protected function cell(Column $c, mixed $state): mixed
    {
        if ($state instanceof Collection) {
            $state = $state->all();
        }
        if (is_array($state)) {
            return implode(', ', array_map(fn ($s) => $this->plain($c, $s), $state));
        }
        if ($this->isNumeric($c) && is_numeric($state)) {
            return 0 + $state;
        }

        return $this->plain($c, $state);
    }

    protected function plain(Column $c, mixed $state): string
    {
        if ($state instanceof \BackedEnum) {
            $state = $state->value;
        }
        if ($state instanceof \DateTimeInterface) {
            return $state->format('d M Y H:i');
        }
        if (is_bool($state)) {
            return $state ? __('Yes') : __('No');
        }
        if ($c instanceof TextColumn) {
            $state = $c->formatState($state);
        }
        $s = $state instanceof \Illuminate\Contracts\Support\Htmlable ? $state->toHtml() : (string) $state;

        return trim(html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", $s))));
    }

    protected function meta(): array
    {
        $filters = collect($this->livewire->getTable()->getFilters())
            ->map(fn ($f) => $f->getIndicators())->flatten()
            ->map(fn ($i) => strip_tags((string) (is_object($i) && method_exists($i, 'getLabel') ? $i->getLabel() : $i)))
            ->filter()->values()->all();
        $search = $this->livewire->getTableSearch();
        if ($search) {
            $filters[] = __('Search') . ': ' . $search;
        }

        return [
            'business' => Setting::get('business_name'),
            'title' => $this->title,
            'filters' => $filters ? implode(' · ', $filters) : __('None'),
            'generated' => now()->format('d M Y H:i') . ' · ' . auth()->user()?->name,
        ];
    }

    public function fileName(string $ext): string
    {
        return 'auto-wrench_' . Str::slug($this->title) . '_' . now()->format('Y-m-d') . '.' . $ext;
    }

    public function excel(): StreamedResponse
    {
        [$head, $rows, $num] = $this->rows();
        $m = $this->meta();
        $book = new Spreadsheet();
        $sh = $book->getActiveSheet();
        $sh->setTitle(Str::limit(preg_replace('/[\\\\\/?*\[\]:]/', ' ', $this->title), 28, ''));
        $sh->setCellValue('A1', $m['business'])->setCellValue('A2', $this->title)
            ->setCellValue('A3', __('Filters') . ': ' . $m['filters'])->setCellValue('A4', __('Made') . ': ' . $m['generated']);
        $sh->getStyle('A1:A2')->getFont()->setBold(true)->setSize(13);
        $r0 = 6;
        $sh->fromArray($head, null, 'A' . $r0);
        $last = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex(max(1, count($head)));
        $sh->getStyle("A{$r0}:{$last}{$r0}")->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'F6C945']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '15130F']],
        ]);
        if ($rows) {
            $sh->fromArray($rows, null, 'A' . ($r0 + 1), true);
            $sh->setAutoFilter("A{$r0}:{$last}" . ($r0 + count($rows)));
        } else {
            $sh->setCellValue('A' . ($r0 + 1), __('Nothing to show'));
        }
        foreach ($num as $i => $isNum) {
            $col = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($i + 1);
            $sh->getColumnDimension($col)->setAutoSize(true);
            if ($isNum && $rows) {
                $sh->getStyle("{$col}" . ($r0 + 1) . ":{$col}" . ($r0 + count($rows)))->getNumberFormat()->setFormatCode('#,##0');
                $sh->getStyle("{$col}{$r0}:{$col}" . ($r0 + count($rows)))->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
                $sum = "=SUBTOTAL(9,{$col}" . ($r0 + 1) . ":{$col}" . ($r0 + count($rows)) . ')';
                $sh->setCellValue($col . ($r0 + count($rows) + 1), $sum);
            }
        }
        if ($rows && in_array(true, $num, true)) {
            $tr = $r0 + count($rows) + 1;
            if (! $num[0]) {
                $sh->setCellValue('A' . $tr, __('Total'));
            }
            $sh->getStyle("A{$tr}:{$last}{$tr}")->applyFromArray(['font' => ['bold' => true], 'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FFF1BE']]]);
        }
        $sh->freezePane('A' . ($r0 + 1));
        $name = $this->fileName('xlsx');

        return response()->streamDownload(function () use ($book) {
            (new Xlsx($book))->save('php://output');
        }, $name, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }

    public function pdf(): StreamedResponse
    {
        [$head, $rows, $num] = $this->rows();
        $all = count($rows);
        $rows = array_slice($rows, 0, self::PDF_MAX_ROWS);   // very long lists: PDF shows the first rows, Excel has them all
        $totals = [];
        foreach ($num as $i => $isNum) {
            $totals[$i] = $isNum ? array_sum(array_map(fn ($r) => is_numeric($r[$i]) ? $r[$i] : 0, $rows)) : null;
        }
        $html = view('reports.table-pdf', ['m' => $this->meta(), 'head' => $head, 'rows' => $rows, 'num' => $num, 'totals' => in_array(true, $num, true) ? $totals : null, 'logo' => public_path('images/logo.png'), 'cut' => $all > count($rows) ? $all : null])->render();
        @set_time_limit(120);
        $pdf = Pdf::setOption(['isFontSubsettingEnabled' => true, 'isRemoteEnabled' => false])->loadHTML($html)->setPaper('a4', count($head) > 6 ? 'landscape' : 'portrait');
        $name = $this->fileName('pdf');

        return response()->streamDownload(fn () => print($pdf->output()), $name, ['Content-Type' => 'application/pdf']);
    }
}
