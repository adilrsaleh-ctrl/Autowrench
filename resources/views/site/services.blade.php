@extends($L ?? 'site.layout', ['title' => $t('Services and prices') . ' · ' . $biz['name'], 'desc' => $t('Prices are for labour. Parts, if needed, are priced separately and you approve them first.')])
@push('head')
<style>
.cats{position:sticky;top:72px;z-index:20;background:rgba(250,248,243,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid #ECE6D6;padding:14px 0}
.cats .wrap{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}
.cats .chip{flex-shrink:0;max-width:none}
.cats .wrap::-webkit-scrollbar{display:none}
.svc-sec{padding:56px 0 8px;scroll-margin-top:140px}
.svc-sec h2{font-size:28px;margin-bottom:20px;display:flex;align-items:baseline;gap:12px}
.svc-sec h2 small{font:500 14px Inter,sans-serif;color:#8A8270}
.svc-list{background:#fff;border:1px solid #ECE6D6;border-radius:var(--r);overflow:hidden}
.svc-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;gap:22px;align-items:center;padding:18px 22px;border-top:1px solid #F2EDE1}
.svc-row:first-child{border-top:0}
.svc-row:hover{background:#FFFCF3}
.svc-row .n{font-weight:600;font-size:15.5px;color:#1A1915;overflow-wrap:anywhere}
.svc-row .d{display:inline-flex;gap:6px;align-items:center;color:#7A7262;font-size:13.5px;white-space:nowrap}
.svc-row .d svg{width:15px;height:15px}
.svc-row .price{font-size:18px}
.svc-row .btn{padding:10px 16px;font-size:13.5px}
@media (max-width:700px){.svc-row{grid-template-columns:minmax(0,1fr) auto;gap:8px 14px}.svc-row .d{grid-column:1}.svc-row .price{grid-row:1;grid-column:2;text-align:right}.svc-row .btn{grid-column:2;grid-row:2}}
</style>
@endpush
@section('main')
@include('site._pagehead', ['eyebrow' => $t('Services'), 'h1' => $t('Services and prices'), 'lead' => $t('Prices are for labour. Parts, if needed, are priced separately and you approve them first.')])
<div class="light" style="padding-bottom:90px">
  <div class="cats"><div class="wrap">@foreach (array_keys($svc) as $cat)<a class="chip" href="#{{ \Illuminate\Support\Str::slug($cat) }}">{{ $cat }}</a>@endforeach</div></div>
  <div class="wrap">
  @foreach ($svc as $cat => $list)
    <div class="svc-sec" id="{{ \Illuminate\Support\Str::slug($cat) }}"><h2>{{ $cat }} <small>{{ count($list) }}</small></h2>
      <div class="svc-list">@foreach ($list as $s)
        <div class="svc-row"><span class="n">{{ $s['name'] }}</span><span class="d">{!! $I['clock'] !!}{{ $dur($s['minutes'] ?? 0) }}</span><span class="price">{{ $tzs($s['price'] ?? 0) }}</span><a class="btn btn-gold" href="/book">{{ $t('Book this') }}</a></div>
      @endforeach</div>
    </div>
  @endforeach
  </div>
</div>
@endsection
