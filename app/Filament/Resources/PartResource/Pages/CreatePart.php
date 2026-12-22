<?php

namespace App\Filament\Resources\PartResource\Pages;

use App\Filament\Resources\PartResource;
use Filament\Resources\Pages\CreateRecord;

class CreatePart extends CreateRecord
{
    protected static string $resource = PartResource::class;

    protected array $fitIds = [];

    protected function fillForm(): void
    {
        parent::fillForm();
        if ($type = request()->integer('type')) {
            $this->data['part_type_id'] = $type;
        }
    }
    protected int $openingQty = 0;

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        $this->fitIds = $this->data['fit_ids'] ?? [];
        $this->openingQty = (int) ($data['qty'] ?? 0);
        $data['qty'] = 0;
        unset($data['fit_ids']);

        return $data;
    }

    protected function afterCreate(): void
    {
        $this->record->fits()->sync($this->record->universal ? [] : $this->fitIds);
        if ($this->openingQty !== 0) {
            $this->record->moveStock($this->openingQty, 'opening', __('Opening stock'), $this->record->cost ?: null);
        }
    }
}
