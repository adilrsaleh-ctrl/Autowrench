<?php

namespace App\Filament\Resources\PartResource\Pages;

use App\Filament\Forms\CarPicker;
use App\Filament\Resources\PartResource;
use Filament\Actions;
use Filament\Resources\Pages\EditRecord;

class EditPart extends EditRecord
{
    protected static string $resource = PartResource::class;

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return array_merge($data, CarPicker::fillFromFits($this->record->fits()->pluck('car_variants.id')->all()));
    }

    protected function mutateFormDataBeforeSave(array $data): array
    {
        unset($data['fit_ids'], $data['qty']);

        return $data;
    }

    protected function afterSave(): void
    {
        $this->record->fits()->sync($this->record->universal ? [] : ($this->data['fit_ids'] ?? []));
    }

    protected function getHeaderActions(): array
    {
        return [
            Actions\Action::make('stock')->label(__('Change stock'))->icon('heroicon-o-arrows-up-down')->color('gray')
                ->visible(fn () => auth()->user()->can('stock.edit'))
                ->form(PartResource::stockForm())
                ->action(function (array $data) {
                    PartResource::applyStock($this->record, $data);
                    $this->refreshFormData(['qty']);
                }),
            Actions\DeleteAction::make(),
        ];
    }
}
