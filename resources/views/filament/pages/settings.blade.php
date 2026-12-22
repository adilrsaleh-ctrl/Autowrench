<x-filament-panels::page>
    <form wire:submit="save" class="space-y-6">
        {{ $this->form }}
        <div style="display:flex;justify-content:flex-end"><x-filament::button type="submit" icon="heroicon-o-check">{{ __('Save settings') }}</x-filament::button></div>
    </form>
</x-filament-panels::page>
