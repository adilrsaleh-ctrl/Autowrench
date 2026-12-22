<?php

namespace App\Filament\Concerns;

use App\Support\TableReport;
use Filament\Tables\Actions\Action;
use Filament\Tables\Table;

/**
 * Adds "Excel" and "PDF" to a list. The buttons sit in a bar at the bottom of the list
 * (and in the list's header). They download exactly what the list shows.
 */
trait HasReportButtons
{
    public static function withReportButtons(Table $table, string $title): Table
    {
        $can = fn () => auth()->user()?->can('reports.export') ?? false;

        return $table
            ->headerActions(array_merge($table->getHeaderActions(), [
                Action::make('aw_excel')->label(__('Excel'))->icon('heroicon-o-table-cells')->color('gray')->visible($can)
                    ->action(fn ($livewire) => (new TableReport($livewire, __($title)))->excel()),
                Action::make('aw_pdf')->label(__('PDF'))->icon('heroicon-o-document-arrow-down')->color('gray')->visible($can)
                    ->action(fn ($livewire) => (new TableReport($livewire, __($title)))->pdf()),
            ]))
            ->contentFooter(fn () => $can() ? view('filament.report-bar', ['title' => __($title)]) : null);
    }
}
