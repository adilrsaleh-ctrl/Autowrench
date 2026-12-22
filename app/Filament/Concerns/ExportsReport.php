<?php

namespace App\Filament\Concerns;

use App\Support\TableReport;

/** Livewire side of the report bar: downloads what the list shows now as Excel or PDF. */
trait ExportsReport
{
    protected ?string $reportTitle = null;

    public function setReportTitle(string $title): void
    {
        $this->reportTitle = $title;
    }

    public function canExportReport(): bool
    {
        return (bool) auth()->user()?->can('reports.export');
    }

    public function exportReport(string $kind)
    {
        abort_unless($this->canExportReport(), 403);
        $this->getTable(); // builds the table, which names the report
        $report = new TableReport($this, __($this->reportTitle ?? 'Report'));

        return $kind === 'pdf' ? $report->pdf() : $report->excel();
    }
}
