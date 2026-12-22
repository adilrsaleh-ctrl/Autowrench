<?php

namespace App\Filament\Resources\ServiceResource\Pages;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Resources\ServiceResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListServices extends ListRecords
{
    use ExportsReport;

    protected static string $resource = ServiceResource::class;

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()];
    }
}
