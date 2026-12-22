<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Concerns\ExportsReport;
use App\Filament\Resources\UserResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListUsers extends ListRecords
{
    use ExportsReport;

    protected static string $resource = UserResource::class;

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()->label(__('Add staff login'))];
    }
}
