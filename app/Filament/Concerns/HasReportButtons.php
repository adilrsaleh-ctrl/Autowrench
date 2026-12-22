<?php

namespace App\Filament\Concerns;

use Filament\Tables\Table;

/**
 * Names the report of a list. The list's page (or widget) uses ExportsReport, which shows the
 * "Report of this list" bar with PDF and Excel at the bottom of the list.
 */
trait HasReportButtons
{
    public static function withReportButtons(Table $table, string $title): Table
    {
        $livewire = $table->getLivewire();
        if (method_exists($livewire, 'setReportTitle')) {
            $livewire->setReportTitle($title);
        }

        return $table;
    }
}
