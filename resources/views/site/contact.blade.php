@extends($L ?? 'site.layout', ['title' => $t('Contact') . ' · ' . $biz['name']])
@section('main')
@include('site._pagehead', ['eyebrow' => $t('Contact'), 'h1' => $t('Visit us'), 'lead' => $biz['address']])
<section style="padding-top:10px"><div class="wrap">
  <div style="display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:18px" class="visit2">
    <div style="border-radius:var(--r);overflow:hidden;border:1px solid rgba(255,255,255,.08);min-height:460px;background:#111"><iframe title="{{ $t('Visit us') }}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="width:100%;height:100%;min-height:460px;border:0;filter:grayscale(.85) contrast(1.05) brightness(.82)" src="https://maps.google.com/maps?q={{ config('site.lat') }},{{ config('site.lng') }}&z=15&output=embed"></iframe></div>
    <div style="display:flex;flex-direction:column;gap:12px">
      <div class="card" style="display:flex;gap:16px;padding:20px"><div class="ico" style="margin:0">{!! $I['pin'] !!}</div><div style="min-width:0"><b style="font:600 15px Saira">{{ $t('Address') }}</b><p class="mut" style="overflow-wrap:anywhere">{{ $biz['address'] }}</p></div></div>
      <div class="card" style="display:flex;gap:16px;padding:20px"><div class="ico" style="margin:0">{!! $I['clock'] !!}</div><div style="min-width:0"><b style="font:600 15px Saira">{{ $t('Opening hours') }}</b><p class="mut">{{ $t('Every day, :from to :to', ['from' => sprintf('%02d:00', $biz['from']), 'to' => sprintf('%02d:00', $biz['to'])]) }}</p></div></div>
      @if ($biz['tel'])<a class="card" href="tel:{{ $biz['tel'] }}" style="display:flex;gap:16px;padding:20px"><div class="ico" style="margin:0">{!! $I['phone'] !!}</div><div style="min-width:0"><b style="font:600 15px Saira">{{ $t('Call us') }}</b><p class="mut">{{ $biz['phone'] }}</p></div></a>@endif
      @if ($biz['wa'])<a class="card" href="{{ $waLink($t('Hello AutoWrench, ')) }}" rel="noopener" style="display:flex;gap:16px;padding:20px"><div class="ico" style="margin:0">{!! $I['wa'] !!}</div><div style="min-width:0"><b style="font:600 15px Saira">WhatsApp</b><p class="mut">{{ $t('Chat with us') }}</p></div></a>@endif
      <a class="btn btn-gold" href="{{ config('site.map') }}" target="_blank" rel="noopener">{!! $I['pin'] !!}{{ $t('Get directions') }}</a>
      <a class="btn btn-line" href="/book">{!! $I['cal'] !!}{{ $t('Book a service') }}</a>
    </div>
  </div>
</div></section>
<style>@media (max-width:860px){.visit2{grid-template-columns:minmax(0,1fr)!important}}</style>
@endsection
