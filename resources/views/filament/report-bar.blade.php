<div class="aw-report-bar">
    <div class="aw-rb-l">
        <x-filament::icon icon="heroicon-o-arrow-down-tray" class="h-5 w-5" style="color:#C8963A;flex:none" />
        <div style="min-width:0">
            <div style="font-weight:600">{{ __('Report of this list') }}</div>
            <div style="font-size:.75rem;color:#7A7058">{{ __('Downloads what the list shows now: your search, filters and columns.') }}</div>
        </div>
    </div>
    <div class="aw-rb-btns">
        <x-filament::button color="gray" icon="heroicon-o-document-arrow-down" wire:click="exportReport('pdf')" wire:loading.attr="disabled" wire:target="exportReport('pdf')">{{ __('PDF') }}</x-filament::button>
        <x-filament::button icon="heroicon-o-table-cells" wire:click="exportReport('excel')" wire:loading.attr="disabled" wire:target="exportReport('excel')">{{ __('Excel') }}</x-filament::button>
    </div>
</div>
