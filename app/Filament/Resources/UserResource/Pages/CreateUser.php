<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use Filament\Resources\Pages\CreateRecord;

class CreateUser extends CreateRecord
{
    protected static string $resource = UserResource::class;

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        if (! empty($data['is_owner'])) {
            $data['role'] = 'Owner';
        }

        return $data;
    }

    protected function afterCreate(): void
    {
        UserResource::savePerms($this->record, $this->data);
    }
}
