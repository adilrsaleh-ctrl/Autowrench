@extends($L ?? 'site.layout', ['title' => $t('Spare parts') . ' · ' . $biz['name'], 'desc' => $t('Brakes, filters, suspension, engine parts and more. Tell us your car and we will find the right part.')])
@push('head')
<style>
.pg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
@media (max-width:960px){.pg{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:620px){.pg{grid-template-columns:minmax(0,1fr)}}
.pg .card{scroll-margin-top:100px}
.pg h2{font-size:22px;margin-bottom:6px}
.pg .sub{font-size:13px;color:#8A8270;margin-bottom:16px}
.pg details{border-top:1px solid #F2EDE1;padding:11px 0}
.pg summary{cursor:pointer;font-weight:600;font-size:14.5px;color:#1A1915;list-style:none;display:flex;justify-content:space-between;gap:10px}
.pg summary::-webkit-details-marker{display:none}
.pg summary::after{content:"+";color:#A67C0E;font-weight:700}
.pg details[open] summary::after{content:"–"}
.pg ul{margin:10px 0 2px;padding:0 0 0 18px;color:#5E5848;font-size:14px;columns:1}
.pg li{margin:3px 0;overflow-wrap:anywhere}
</style>
@endpush
@section('main')
@include('site._pagehead', ['eyebrow' => $t('Spare parts'), 'h1' => $t('Spare parts for every car'), 'lead' => $t('Brakes, filters, suspension, engine parts and more. Tell us your car and we will find the right part.')])
<section class="light" style="padding-top:60px"><div class="wrap">
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:40px"><a class="btn btn-gold" href="/book">{!! $I['tag'] !!}{{ $t('Check prices and stock') }}</a>@if ($biz['wa'])<a class="btn btn-line" style="color:#1A1915;border-color:#D8CFB6" href="{{ $waLink($t('Hello, I need a spare part for my car: ')) }}" rel="noopener">{!! $I['wa'] !!}{{ $t('Ask on WhatsApp') }}</a>@endif</div>
  <div class="sec-h" style="margin-bottom:26px"><h2 style="font-size:28px;margin:0 0 8px">{{ $t('Part types we stock or can order') }}</h2><p>{{ $t('Do not see your part? Ask us and we will find it.') }}</p></div>
  <div class="pg">
  @foreach ($groups as [$g, $subs])
    <div class="card" id="{{ \Illuminate\Support\Str::slug($g) }}"><h2>{{ $g }}</h2><div class="sub">{{ count($subs) }} · {{ array_sum(array_map(fn ($x) => count($x[1]), $subs)) }}</div>
      @foreach ($subs as [$sub, $types])<details><summary>{{ $sub }}</summary><ul>@foreach ($types as $ty)<li>{{ $ty }}</li>@endforeach</ul></details>@endforeach
    </div>
  @endforeach
  </div>
</div></section>
@endsection
