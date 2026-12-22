<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use Filament\Actions;
use Filament\Resources\Pages\EditRecord;

class EditUser extends EditRecord
{
    protected static string $resource = UserResource::class;

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return array_merge($data, UserResource::permState($this->record));
    }

    protected function mutateFormDataBeforeSave(array $data): array
    {
        if (! empty($data['is_owner'])) {
            $data['role'] = 'Owner';
        }
        if ($this->record->id === auth()->id()) {
            $data['active'] = true;   // you cannot lock yourself out
            $data['is_owner'] = $this->record->is_owner;
        }

        return $data;
    }

    protected function afterSave(): void
    {
        UserResource::savePerms($this->record, $this->data);
    }

    protected function getHeaderActions(): array
    {
        return [Actions\DeleteAction::make()];
    }
}
