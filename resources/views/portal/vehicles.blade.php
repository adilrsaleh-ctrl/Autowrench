@extends('portal.layout')
@section('title', __('Your vehicles'))
@section('style')
.head{padding:8px 0 28px}
.head h1{font-size:44px;line-height:1.1;margin:8px 0 16px}
.contact{display:flex;flex-wrap:wrap;gap:8px 40px}
.contact div{display:flex;flex-direction:column;min-width:0}
.contact b{font-size:18px;overflow-wrap:anywhere}
.list{max-width:760px;padding-top:12px;padding-bottom:40px}
.veh{display:block;padding:22px 0;border-bottom:1px solid var(--line)}
.veh .t{display:flex;justify-content:space-between;align-items:center;gap:12px}
.veh h2{font-size:24px;min-width:0;overflow-wrap:anywhere}
.veh p{margin:8px 0 0}
.veh .m{color:var(--muted)}
.over{color:var(--warn);font-weight:700}
.go{display:inline-flex;align-items:center;min-height:44px;font-weight:700;color:var(--ink);text-decoration-color:var(--gold);text-decoration-thickness:2px;text-underline-offset:4px}
.empty{padding:30px 0;color:var(--muted)}
@media (max-width:640px){.wrap{padding:0 20px}.hide-sm{display:none}.head h1{font-size:34px}.contact{flex-direction:column;gap:2px}.contact .label{display:none}.contact b{font-weight:500;font-size:16px}.contact div:first-child b{font-weight:700}}
@endsection
@section('body')
<div class="top"><div class="wrap">
  @include('portal._top')
  <div class="head"><h1>{{ __('Your vehicles') }}</h1>@include('portal._contact')</div>
</div></div>
<div class="wrap list">
  @forelse ($items as $h)
    <div class="veh">
      <div class="t"><h2>{{ trim($h->vehicle->make . ' ' . $h->vehicle->model) ?: __('Car') }}</h2><span class="plate">{{ $h->vehicle->plate }}</span></div>
      @if ($h->visits->isNotEmpty())
        <p>{{ __('Last visit :date, :what', ['date' => $h->visits->first()->visit_on->translatedFormat('j M Y'), 'what' => mb_strtolower($h->visits->first()->title)]) }}</p>
      @else
        <p class="m">{{ __('No visits on record yet') }}</p>
      @endif
      @if ($h->next)
        @if ($h->overdue)<p class="over">{{ __('Service overdue since :date', ['date' => $h->next['on']->translatedFormat('j M Y')]) }}</p>
        @else<p class="m">{{ __('Next service due :what', ['what' => $h->nextText()]) }}</p>@endif
      @endif
      <a class="go" href="{{ route('portal.history', $h->vehicle) }}">{{ $h->visits->count() === 0 ? __('Open this vehicle') : ($h->visits->count() === 1 ? __('View 1 visit') : __('View :count visits', ['count' => $h->visits->count()])) }}</a>
    </div>
  @empty
    <p class="empty">{{ __('There are no vehicles on your account yet. Ask us to add your car at your next visit.') }}</p>
  @endforelse
</div>
@endsection
