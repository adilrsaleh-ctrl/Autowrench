@php
    use App\Services\ServiceHistory as SH;
    $v = $h->vehicle;
    $name = trim($v->make . ' ' . $v->model) ?: __('Car');
    $shown = $type ? $h->visits->where('work_type', $type)->values() : $h->visits;
    // Odometer timeline: oldest to newest, plus the next due point when staff recorded the km.
    $points = $h->visits->filter(fn ($j) => $j->odometer_km !== null)->sortBy('odometer_km')->values();
    $maxKm = max($points->max('odometer_km') ?? 0, $h->next['km'] ?? 0);
    $minKm = $points->min('odometer_km') ?? 0;
    $pos = fn ($km) => $maxKm > $minKm ? round(($km - $minKm) / ($maxKm - $minKm) * 100, 2) : 0;
@endphp
@extends('portal.layout')
@section('title', $v->plate)
@section('style')
.title{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;padding:14px 0 18px;border-bottom:1px solid rgba(255,255,255,.25)}
.title h1{font-size:44px;line-height:1.1}
.title p{margin:0;color:#c9c4c4;text-align:right}
.contact{display:flex;flex-wrap:wrap;gap:8px 56px;padding:18px 0 22px}
.contact div{display:flex;flex-direction:column;min-width:0}
.contact b{font-size:18px;overflow-wrap:anywhere}
.tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}
.tab{display:flex;align-items:center;gap:16px;padding:16px 18px;border-radius:6px 6px 0 0;background:#2b2822;color:#fff;text-decoration:none;min-width:0}
.tab.on{background:#fff;color:var(--ink)}
.tab b{display:block;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tab small{display:block;font-size:15px;color:#c9c4c4}
.tab.on small{color:var(--muted)}
.tab div{min-width:0}
.mob,.mobi{display:none}
.veh{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:36px 0 26px}
.veh h2{font-size:36px;line-height:1.1;overflow-wrap:anywhere}
.veh p{margin:6px 0 0;color:var(--muted)}
.report{display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex:none}
.report label{display:flex;align-items:center;gap:8px;min-height:44px;font-size:15px;color:var(--muted);cursor:pointer}
.report input{width:20px;height:20px;accent-color:var(--ink)}
.timeline{background:var(--soft);border-radius:8px;padding:22px 24px 26px;margin-bottom:36px}
.timeline h3{font:600 17px Barlow,sans-serif;margin-bottom:12px}
.track{position:relative;height:84px;margin:0 30px}
.track .ln{position:absolute;left:0;right:0;top:40px;height:4px;background:var(--ink)}
.track .ln.rest{background:#c9c4c4}
.pt{position:absolute;top:0;transform:translateX(-50%);text-align:center;white-space:nowrap}
.pt b{display:block;font-size:15px}
.pt i{display:block;width:22px;height:22px;margin:4px auto;border:3px solid var(--ink);border-radius:50%;background:#fff}
.pt.last i{background:var(--yellow)}
.pt.due i{border-style:dashed;border-color:var(--warn)}
.pt.due b,.pt.due small{color:var(--warn);font-weight:700}
.pt small{font-size:14px;color:var(--muted)}
.grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:48px;padding-bottom:56px}
.lh{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:14px;border-bottom:3px solid var(--ink)}
.lh h3{font-size:24px}
.lh form{display:flex;align-items:center;gap:10px}
.lh .sum{color:var(--muted)}
details{border-bottom:1px solid var(--line)}
summary{list-style:none;display:grid;grid-template-columns:132px minmax(0,1fr) auto 28px;align-items:center;gap:12px;padding:20px 0;cursor:pointer;min-height:44px}
summary::-webkit-details-marker{display:none}
summary .d{font-weight:500}
summary .w b{display:block;font-size:19px;overflow-wrap:anywhere}
summary .w small{color:var(--muted);font-size:15px}
summary .a{font-weight:700;font-size:18px;white-space:nowrap}
summary .c{width:12px;height:12px;border-right:3px solid var(--ink);border-bottom:3px solid var(--ink);transform:rotate(45deg);margin:-6px auto 0}
details[open] summary .c{transform:rotate(-135deg);margin-top:6px}
.lines{width:100%;border-collapse:collapse;margin:0 0 14px}
.lines th{text-align:left;font-weight:600;color:var(--muted);padding:10px 0;border-bottom:1px solid var(--line)}
.lines td{padding:10px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.lines .r{text-align:right;white-space:nowrap;padding-left:12px}
.lines tfoot td{font-weight:700;border-bottom:0}
.note{margin:0 0 22px}
.note small{display:block;color:var(--muted)}
.none{padding:24px 0;color:var(--muted)}
.next{background:var(--yellow);border-radius:6px;padding:22px 24px;color:var(--black)}
.side .next h4{margin:0;font-size:18px}
.next .big{font:700 34px/1.15 'Barlow Semi Condensed',sans-serif;margin:6px 0 4px}
.next p{margin:0 0 16px}
.next.over{outline:4px solid var(--black)}
.side h4{font-size:18px;margin:28px 0 8px}
.side ul{margin:0;padding-left:18px}
.side li{margin-bottom:6px}
.spent{border-top:1px solid var(--line);margin-top:28px;padding-top:4px}
.spent .big{font:700 34px/1.15 'Barlow Semi Condensed',sans-serif}
.spent p{margin:4px 0 0;color:var(--muted)}
.bottom{display:none}
@media (max-width:900px){.grid{grid-template-columns:1fr}}
@media (max-width:640px){
  .wrap{padding:0 20px}.hide-sm,.desk{display:none!important}.mob{display:block}.mobi{display:inline}
  .back{display:inline-flex;align-items:center;min-height:44px;color:#fff;font-weight:600;text-decoration-color:var(--gold);text-underline-offset:4px}
  .mt{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:6px 0 10px}
  .mt h1{font-size:30px;line-height:1.1;min-width:0;overflow-wrap:anywhere}
  .contact{flex-direction:column;gap:2px;padding:0 0 22px}.contact .label{display:none}.contact b{font-weight:500;font-size:16px}.contact div:first-child b{font-weight:700}
  .ybar{background:var(--yellow);color:var(--black);padding:16px 20px}
  .ybar small{display:block;font-size:15px}
  .ybar b{display:block;font:700 26px/1.15 'Barlow Semi Condensed',sans-serif}
  .ybar.over b{text-decoration:underline}
  .grid{gap:0;padding-bottom:20px}.lh{padding-top:18px}.lh h3{font-size:22px}
  summary{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:14px 0}
  summary .d,summary .c{display:none}
  summary .w b{font-size:17px}
  summary .a{font-size:17px;align-self:start}
  .bottom{display:block;padding:10px 0 40px}
  .bottom .report{align-items:stretch}
  .bottom .btn{width:100%;min-height:50px}
}
@endsection
@section('body')
<div class="top"><div class="wrap">
  @include('portal._top')
  <div class="desk">
    <div class="title"><h1>{{ __('Service history') }}</h1>
      <p>{{ $all->count() === 1 ? __('1 vehicle on your account.') : __(':count vehicles on your account.', ['count' => $all->count()]) }}</p></div>
    @include('portal._contact')
    <nav class="tabs" aria-label="{{ __('Your vehicles') }}">
      @foreach ($all as $o)
        <a class="tab {{ $o->vehicle->id === $v->id ? 'on' : '' }}" href="{{ route('portal.history', $o->vehicle) }}" @if ($o->vehicle->id === $v->id) aria-current="page" @endif>
          <span class="plate">{{ $o->vehicle->plate }}</span>
          <div><b>{{ trim($o->vehicle->make . ' ' . $o->vehicle->model) ?: __('Car') }}</b><small>{{ $o->status() }}</small></div>
        </a>
      @endforeach
    </nav>
  </div>
  <div class="mob">
    <a class="back" href="{{ route('portal.vehicles') }}">{{ __('Your vehicles') }}</a>
    <div class="mt"><h1>{{ $name }}</h1><span class="plate">{{ $v->plate }}</span></div>
    @include('portal._contact')
  </div>
</div></div>

@if ($h->next)
<div class="mob ybar {{ $h->overdue ? 'over' : '' }}">
  <small>{{ $h->overdue ? __('Service overdue') : __('Next service due') }}</small>
  <b>{{ $h->nextText() }}</b>
</div>
@endif

<main class="wrap">
  <div class="veh desk">
    <div>
      <h2>{{ $name }}{{ $v->year ? ', ' . $v->year : '' }}</h2>
      <p>{{ implode('. ', array_filter([ucfirst(implode(', ', array_filter([$v->engine_text, $v->colour]))), $v->vin ? __('Chassis :no', ['no' => $v->vin]) : null])) }}</p>
    </div>
    @include('portal._report')
  </div>

  @if ($points->count() > 0)
  <section class="timeline desk" aria-label="{{ __('Visits by odometer reading, in km') }}">
    <h3>{{ __('Visits by odometer reading, in km') }}</h3>
    <div class="track">
      @php $lastPos = $pos($points->last()->odometer_km); @endphp
      <span class="ln" style="left:0;width:{{ $lastPos }}%"></span>
      @if ($h->next && $h->next['km'])<span class="ln rest" style="left:{{ $lastPos }}%;right:0"></span>@endif
      @foreach ($points as $i => $p)
        <div class="pt {{ $i === $points->count() - 1 ? 'last' : '' }}" style="left:{{ $pos($p->odometer_km) }}%">
          <b>{{ number_format($p->odometer_km) }}</b><i></i><small>{{ $p->visit_on->translatedFormat('M Y') }}</small></div>
      @endforeach
      @if ($h->next && $h->next['km'])
        <div class="pt due" style="left:100%"><b>{{ number_format($h->next['km']) }}</b><i></i><small>{{ __('Next due') }}</small></div>
      @endif
    </div>
  </section>
  @endif

  <div class="grid">
    <section>
      <div class="lh">
        <h3>{{ $shown->count() === 1 ? __('1 visit') : __(':count visits', ['count' => $shown->count()]) }}</h3>
        <span class="sum mobi">{{ __('TZS :amount in total', ['amount' => SH::money($h->total)]) }}</span>
        @if ($h->visits->isNotEmpty())
        <form method="get" class="desk">
          <label for="type">{{ __('Type of work') }}</label>
          <select id="type" name="type" onchange="this.form.submit()">
            <option value="">{{ __('All work') }}</option>
            @foreach (\App\Models\JobCard::WORK_TYPES as $t)<option value="{{ $t }}" @selected($type === $t)>{{ __($t) }}</option>@endforeach
          </select>
          <noscript><button class="btn btn-dark" type="submit">{{ __('Show') }}</button></noscript>
        </form>
        @endif
      </div>
      @forelse ($shown as $i => $j)
        <details @if ($i === 0) open @endif>
          <summary>
            <span class="d">{{ $j->visit_on->translatedFormat('j M Y') }}</span>
            <span class="w"><b>{{ $j->title }}</b>
              <small class="desk">{{ implode(', ', array_filter([$j->odometer_km !== null ? number_format($j->odometer_km) . ' km' : null, __('job card :no', ['no' => $j->number])])) }}</small>
              <small class="mobi">{{ implode(', ', array_filter([$j->visit_on->translatedFormat('j M Y'), $j->odometer_km !== null ? number_format($j->odometer_km) . ' km' : null])) }}</small></span>
            <span class="a"><span class="desk">TZS </span>{{ SH::money(SH::visitTotal($j)) }}</span>
            <span class="c" aria-hidden="true"></span>
          </summary>
          @if ($j->lines->isNotEmpty())
          <table class="lines">
            <thead><tr><th>{{ __('Parts and labour') }}</th><th class="r">TZS</th></tr></thead>
            <tbody>@foreach ($j->lines as $l)<tr><td>{{ $l->description }}</td><td class="r">{{ SH::money($l->amount) }}</td></tr>@endforeach</tbody>
            <tfoot><tr><td>{{ __('Total paid, including VAT') }}</td><td class="r">{{ SH::money(SH::visitTotal($j)) }}</td></tr></tfoot>
          </table>
          @endif
          @if ($j->technician_note)
            <p class="note"><b>{{ __("Technician's note.") }}</b> {{ $j->technician_note }}@if ($j->technician)<small>{{ $j->technician->name }}.</small>@endif</p>
          @endif
        </details>
      @empty
        <p class="none">{{ $type ? __('No visits of this type.') : __('No visits on record yet. Your visits will appear here after your first job at our workshop.') }}</p>
      @endforelse
    </section>

    <aside class="side">
      @if ($h->next)
      <div class="next desk {{ $h->overdue ? 'over' : '' }}">
        <h4>{{ $h->overdue ? __('Service overdue') : __('Next service due') }}</h4>
        <div class="big">{{ $h->next['on']->translatedFormat('j M Y') }}</div>
        <p>{{ $h->next['km'] ? __('or at :km km, whichever comes first', ['km' => number_format($h->next['km'])]) : __('Bring the car on or before this date.') }}</p>
      </div>
      @endif
      @if ($h->outstanding->isNotEmpty())
        <h4>{{ __('Recommended, not yet done') }}</h4>
        <ul>@foreach ($h->outstanding as $r)<li>{{ $r->description }}</li>@endforeach</ul>
      @endif
      <div class="spent desk">
        <h4>{{ __('Spent on this vehicle') }}</h4>
        <div class="big">TZS {{ SH::money($h->total) }}</div>
        <p>{{ __('TZS :amount of it in :year', ['amount' => SH::money($h->yearTotal), 'year' => $h->year]) }}</p>
      </div>
    </aside>
  </div>
  <div class="bottom">@include('portal._report')</div>
</main>
@endsection
