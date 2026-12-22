<x-filament-panels::page>
    <form wire:submit="import" class="space-y-6">
        {{ $this->form }}

        @if ($preview)
            <x-filament::section :heading="__('3. Preview')" :description="__(':n rows in the file. The first rows are shown here.', ['n' => $total])">
                <div style="overflow-x:auto">
                    <table class="w-full text-sm">
                        <thead><tr style="text-align:left;background:#FFF8E6">
                            <th class="p-2">{{ __('Part number') }}</th><th class="p-2">{{ __('Description') }}</th><th class="p-2">{{ __('Goes to') }}</th>
                            <th class="p-2" style="text-align:right">{{ __('Cars matched') }}</th><th class="p-2" style="text-align:right">{{ __('Cost (TZS)') }}</th>
                        </tr></thead>
                        <tbody>
                        @foreach ($preview as $p)
                            <tr style="border-top:1px solid #E6DCC3">
                                <td class="p-2 font-mono">{{ $p['number'] }}</td><td class="p-2">{{ $p['desc'] }}</td><td class="p-2">{{ $p['goes_to'] }}</td>
                                <td class="p-2" style="text-align:right">{{ $p['cars'] }}</td><td class="p-2" style="text-align:right">{{ $p['cost'] ? number_format($p['cost']) : '—' }}</td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table>
                </div>
            </x-filament::section>
            <div style="display:flex;justify-content:flex-end;gap:8px">
                <x-filament::button color="gray" tag="a" :href="\App\Filament\Resources\PartResource::getUrl('index')">{{ __('Cancel') }}</x-filament::button>
                <x-filament::button type="submit" icon="heroicon-o-arrow-up-tray">{{ __('Import :n rows', ['n' => $total]) }}</x-filament::button>
            </div>
        @endif
    </form>
</x-filament-panels::page>
