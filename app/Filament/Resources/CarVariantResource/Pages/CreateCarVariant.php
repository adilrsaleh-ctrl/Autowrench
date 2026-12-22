<?php

namespace App\Filament\Resources\CarVariantResource\Pages;

use App\Filament\Resources\CarVariantResource;
use Filament\Resources\Pages\CreateRecord;

class CreateCarVariant extends CreateRecord
{
    protected static string $resource = CarVariantResource::class;

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        $data['custom'] = true;

        return $data;
    }
}
