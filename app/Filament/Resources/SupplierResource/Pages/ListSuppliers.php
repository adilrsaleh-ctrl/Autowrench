<?php

namespace App\Filament\Resources\SupplierResource\Pages;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Resources\SupplierResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListSuppliers extends ListRecords
{
    use ExportsReport;

    protected static string $resource = SupplierResource::class;

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()];
    }
}
