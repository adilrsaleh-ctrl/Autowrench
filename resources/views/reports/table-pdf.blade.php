<!doctype html>
<html><head><meta charset="utf-8">
<style>
    @page { margin: 28px 28px 40px; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 9px; color: #15130F; }
    .head { width: 100%; border-bottom: 2px solid #15130F; padding-bottom: 8px; margin-bottom: 10px; }
    .head td { vertical-align: top; }
    .biz { font-size: 12px; font-weight: bold; font-style: italic; text-transform: uppercase; }
    .title { font-size: 16px; font-weight: bold; margin-top: 2px; }
    .meta { text-align: right; color: #6E6551; font-size: 8.5px; line-height: 1.5; }
    table.t { width: 100%; border-collapse: collapse; }
    table.t th { background: #15130F; color: #F6C945; text-align: left; padding: 5px 6px; font-size: 8.5px; }
    table.t td { padding: 4px 6px; border-bottom: 1px solid #EFE6CF; vertical-align: top; word-wrap: break-word; }
    table.t tr:nth-child(even) td { background: #FFFBF0; }
    table.t .r { text-align: right; white-space: nowrap; }
    table.t tfoot td { background: #FFF1BE; font-weight: bold; border-top: 1px solid #15130F; }
    thead { display: table-header-group; }
    .foot { position: fixed; bottom: -26px; left: 0; right: 0; font-size: 8px; color: #8C826D; }
    .empty { text-align: center; color: #8C826D; padding: 18px; }
</style></head>
<body>
<div class="foot">{{ $m['business'] }} · {{ $m['title'] }}</div>
<table class="head"><tr>
    <td style="width:48px"><img src="{{ $logo }}" style="width:40px;height:40px"></td>
    <td><div class="biz">{{ $m['business'] }}</div><div class="title">{{ $m['title'] }}</div></td>
    <td class="meta">{{ __('Filters') }}: {{ $m['filters'] }}<br>{{ __('Made') }}: {{ $m['generated'] }}<br>{{ count($rows) }} {{ __('rows') }}@if($cut)<br><b>{{ __('First :n of :all rows. Use Excel for the full list.', ['n' => count($rows), 'all' => $cut]) }}</b>@endif</td>
</tr></table>
<table class="t">
    <thead><tr>@foreach ($head as $i => $h)<th class="{{ $num[$i] ? 'r' : '' }}">{{ $h }}</th>@endforeach</tr></thead>
    <tbody>
    @forelse ($rows as $r)
        <tr>@foreach ($r as $i => $v)<td class="{{ $num[$i] ? 'r' : '' }}">{{ $num[$i] && is_numeric($v) ? number_format($v) : $v }}</td>@endforeach</tr>
    @empty
        <tr><td class="empty" colspan="{{ count($head) }}">{{ __('Nothing to show') }}</td></tr>
    @endforelse
    </tbody>
    @if ($totals && count($rows))
        <tfoot><tr>@foreach ($totals as $i => $t)<td class="{{ $num[$i] ? 'r' : '' }}">{{ $t !== null ? number_format($t) : ($i === 0 ? __('Total') : '') }}</td>@endforeach</tr></tfoot>
    @endif
</table>
<script type="text/php">
    if (isset($pdf)) { $pdf->page_text($pdf->get_width() - 90, $pdf->get_height() - 26, "Page {PAGE_NUM} of {PAGE_COUNT}", null, 7.5, [0.55, 0.51, 0.43]); }
</script>
</body></html>
