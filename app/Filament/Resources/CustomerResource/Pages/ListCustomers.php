<?php

namespace App\Filament\Resources\CustomerResource\Pages;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Resources\CustomerResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListCustomers extends ListRecords
{
    use ExportsReport;

    protected static string $resource = CustomerResource::class;

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()->label(__('New customer'))];
    }
}
