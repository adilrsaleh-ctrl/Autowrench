@php
    use App\Services\ServiceHistory as SH;
    $c = $h->customer;
    $v = $h->vehicle;
    $font = fn ($f) => 'file://' . resource_path('fonts/' . $f . '.ttf');
    $first = $h->visits->last();
    $last = $h->visits->first();
    $none = __('Not given');
    $hidden = __('Not shown');
@endphp
<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
<meta charset="utf-8">
<title>{{ __('Vehicle service history') }} {{ $v->plate }}</title>
<style>
@font-face{font-family:'Barlow';font-weight:normal;font-style:normal;src:url('{{ $font('Barlow-400') }}') format('truetype')}
@font-face{font-family:'Barlow';font-weight:bold;font-style:normal;src:url('{{ $font('Barlow-600') }}') format('truetype')}
@font-face{font-family:'BarlowCond';font-weight:bold;font-style:normal;src:url('{{ $font('BarlowSemiCondensed-700') }}') format('truetype')}
@page{size:A4 portrait;margin:0 0 46px 0}
*{box-sizing:border-box}
body{margin:0;font-family:'Barlow',sans-serif;font-size:10pt;color:#1d1b1b;line-height:1.35}
.head{background:#15130f;color:#fff;padding:26px 48px 22px}
.head table{width:100%;border-collapse:collapse}
.biz{color:#f6c945;font-weight:bold;font-size:12pt}
.ttl{font-family:'BarlowCond';font-weight:bold;font-size:24pt;line-height:1.1;margin-top:6px}
.plate{display:inline-block;background:#f8c912;color:#15130f;border:2px solid #15130f;border-radius:5px;padding:5px 14px;font-family:'BarlowCond';font-weight:bold;font-size:18pt;white-space:nowrap}
.body{padding:22px 48px 0}
.facts{width:100%;border-collapse:collapse;table-layout:fixed}
.facts td{vertical-align:top;padding:0 14px 12px 0;word-wrap:break-word}
.facts small{display:block;color:#5c5656;font-size:8.5pt}
.facts b{font-size:10pt}
.due{background:#f8c912;border-radius:6px;padding:12px 18px;margin:6px 0 18px}
.due table{width:100%;border-collapse:collapse;table-layout:fixed}
.due td{vertical-align:top}
.due small{font-size:8.5pt}
.due .big{font-family:'BarlowCond';font-weight:bold;font-size:15pt;line-height:1.15}
h2{font-family:'BarlowCond';font-weight:bold;font-size:13pt;margin:0 0 8px}
.visits{width:100%;border-collapse:collapse;table-layout:fixed}
.visits th{text-align:left;font-weight:bold;font-size:9pt;padding:6px 8px 7px 0;border-bottom:2px solid #1d1b1b}
.visits td{vertical-align:top;padding:9px 8px 9px 0;border-bottom:1px solid #dedada;word-wrap:break-word}
.visits tr{page-break-inside:avoid}
.visits thead{display:table-header-group}
.visits th.r,.visits td.r{text-align:right;padding-right:0}
.visits tfoot td{font-weight:bold;font-size:11pt;border-bottom:0;padding-top:10px}
.foot{margin-top:24px;padding-top:10px;border-top:1px solid #bdb7b7;color:#5c5656;font-size:8.5pt}
.empty{color:#5c5656;padding:10px 0}
</style>
</head>
<body>
<div class="head">
  <table><tr>
    <td><div class="biz">{{ \App\Models\Setting::get('business_name') }}</div><div class="ttl">{{ __('Vehicle service history') }}</div></td>
    <td style="text-align:right;vertical-align:middle;width:40%"><span class="plate">{{ $v->plate }}</span></td>
  </tr></table>
</div>
<div class="body">
  <table class="facts">
    <tr>
      <td><small>{{ __('Customer') }}</small><b>{{ $c->name }}</b></td>
      <td><small>{{ __('Phone') }}</small><b>{{ $hidePhones ? $hidden : $c->phone }}</b></td>
      <td><small>{{ __('Alternative phone') }}</small><b>{{ $hidePhones ? $hidden : ($c->phone_alt ?: $none) }}</b></td>
    </tr>
    <tr>
      <td><small>{{ __('Vehicle') }}</small><b>{{ trim($v->make . ' ' . $v->model) ?: __('Car') }}{{ $v->year ? ', ' . $v->year : '' }}</b></td>
      <td><small>{{ __('Chassis number') }}</small><b>{{ $v->vin ?: $none }}</b></td>
      <td><small>{{ __('Engine') }}</small><b>{{ $v->engine_text ?: $none }}</b></td>
    </tr>
    <tr>
      <td><small>{{ __('Last odometer reading') }}</small><b>{{ $h->lastOdometer ? number_format($h->lastOdometer['km']) . ' km, ' . $h->lastOdometer['on']->translatedFormat('j M Y') : $none }}</b></td>
      <td><small>{{ __('Colour') }}</small><b>{{ $v->colour ? ucfirst($v->colour) : $none }}</b></td>
      <td><small>{{ __('Report date') }}</small><b>{{ now()->translatedFormat('j M Y') }}</b></td>
    </tr>
  </table>

  <div class="due"><table><tr>
    <td style="width:50%;padding-right:14px">
      <small>{{ $h->next ? ($h->overdue ? __('Service overdue') : __('Next service due')) : __('Next service due') }}</small>
      <div class="big">{{ $h->next ? $h->nextText() : __('No service on record yet') }}</div>
    </td>
    <td>
      @if ($h->outstanding->isNotEmpty())
        <b>{{ __('Recommended:') }}</b> {{ $h->outstanding->pluck('description')->implode(' ') }}
      @else
        {{ __('No outstanding recommendations.') }}
      @endif
    </td>
  </tr></table></div>

  @if ($h->visits->isEmpty())
    <h2>{{ __('0 visits') }}</h2>
    <p class="empty">{{ __('No visits on record yet.') }}</p>
  @else
    <h2>{{ $h->visits->count() === 1
        ? __('1 visit, :date', ['date' => $first->visit_on->translatedFormat('j M Y')])
        : __(':count visits, :from to :to', ['count' => $h->visits->count(), 'from' => $first->visit_on->translatedFormat('j M Y'), 'to' => $last->visit_on->translatedFormat('j M Y')]) }}</h2>
    <table class="visits">
      <thead><tr>
        <th style="width:15%">{{ __('Date') }}</th>
        <th style="width:12%">{{ __('Odometer') }}</th>
        <th style="width:42%">{{ __('Work and parts') }}</th>
        <th style="width:17%">{{ __('Technician') }}</th>
        <th class="r" style="width:14%">TZS</th>
      </tr></thead>
      <tbody>
      @foreach ($h->visits as $j)
        <tr>
          <td>{{ $j->visit_on->translatedFormat('j M Y') }}<br>{{ $j->number }}</td>
          <td>{{ $j->odometer_km !== null ? number_format($j->odometer_km) : '' }}</td>
          <td><b>{{ rtrim($j->title, '.') }}.</b> {{ $j->lines->where('kind', 'part')->pluck('description')->values()->map(fn ($d, $i) => $i > 0 && preg_match('/^\p{Lu}\p{Ll}/u', $d) ? mb_strtolower(mb_substr($d, 0, 1)) . mb_substr($d, 1) : $d)->implode(', ') }}</td>
          <td>{{ $j->technician?->name }}</td>
          <td class="r">{{ SH::money(SH::visitTotal($j)) }}</td>
        </tr>
      @endforeach
      </tbody>
      <tfoot><tr>
        <td>{{ __('Total') }}</td><td></td><td>{{ __('Including VAT and labour') }}</td><td></td>
        <td class="r">{{ SH::money($h->total) }}</td>
      </tr></tfoot>
    </table>
  @endif

  <div class="foot">{{ __('This report covers work done at :biz only. Repairs done at other garages are not included.', ['biz' => \App\Models\Setting::get('business_name')]) }}</div>
</div>
</body>
</html>
