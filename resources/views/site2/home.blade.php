@extends('site2.layout', ['title' => $biz['name'] . ' · ' . $t('Car service and spare parts in :city', ['city' => config('site.city')])])
@php
  $photos = array_values(array_filter(config('site.photos', []), fn ($f) => is_file(public_path('img/site/' . $f))));
  $makes = array_keys(\App\Http\Controllers\SiteController::carModels());
  $hours = $t('Every day, :from to :to', ['from' => sprintf('%02d:00', $biz['from']), 'to' => sprintf('%02d:00', $biz['to'])]);
  $first = $cust ? explode(' ', trim($cust['name'] ?? ''))[0] : '';
@endphp
@push('head')
<link rel="preload" as="image" href="/img/site/night-1920.jpg" media="(min-width:700px)">
<link rel="preload" as="image" href="/img/site/night-1100.jpg" media="(max-width:699px)">
<style>
.hero2{position:relative;min-height:min(86svh,820px);display:flex;align-items:flex-end;padding:0;overflow:hidden;isolation:isolate;background:#000}
.hero2 picture,.hero2 .bg{position:absolute;inset:0;z-index:-2}
.hero2 img.bg{width:100%;height:100%;object-fit:cover;object-position:50% 40%;transform:scale(1.02)}
.hero2::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(6,6,7,.92) 0%,rgba(6,6,7,.72) 38%,rgba(6,6,7,.2) 75%,rgba(6,6,7,.1)),linear-gradient(0deg,rgba(6,6,7,.95) 0%,rgba(6,6,7,0) 45%)}
.hero2 .wrap{padding:90px 0 150px}
.hero2 .in{max-width:640px}
.hero2 h1{font-size:clamp(40px,6.2vw,76px);font-weight:600;letter-spacing:-1.6px;line-height:1.02;margin:20px 0 18px}
.hero2 h1 em{font-style:normal;background:linear-gradient(120deg,var(--gold3),var(--gold2) 45%,var(--gold));-webkit-background-clip:text;background-clip:text;color:transparent}
.hero2 .lead{font-size:clamp(16px,1.6vw,19px);color:#D7D0C0;max-width:540px;margin-bottom:30px}
.hero2 .ctas{display:flex;gap:12px;flex-wrap:wrap}
.rate{display:inline-flex;align-items:center;gap:10px;margin-top:26px;padding:9px 14px 9px 10px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-size:13.5px;color:#E8E2D4;max-width:100%}
.rate b{color:#fff;font:700 15px/1 Saira,sans-serif}
.rate .st{color:var(--gold2);letter-spacing:2px;font-size:14px}
.rate span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
/* quick actions: app-like tiles over the photo */
.quick{position:relative;z-index:5;margin-top:-92px}
.quick .grid{grid-template-columns:repeat(4,minmax(0,1fr))}
.qa{display:flex;flex-direction:column;gap:6px;background:#fff;color:#1A1915;border-radius:20px;padding:22px 22px 20px;box-shadow:0 30px 60px -30px rgba(0,0,0,.55),0 2px 0 rgba(0,0,0,.03);border:1px solid #EFE8D6;transition:transform .2s,box-shadow .2s;min-width:0}
.qa:hover{transform:translateY(-4px);box-shadow:0 36px 60px -28px rgba(0,0,0,.55)}
.qa .ico{width:46px;height:46px;margin-bottom:8px;background:#15130F;color:var(--gold2)}
.qa b{font:600 17px/1.2 Saira,sans-serif;overflow-wrap:anywhere}
.qa span{font-size:13.5px;color:#6B6456}
.qa i{font-style:normal;margin-top:6px;display:inline-flex;align-items:center;gap:6px;color:#A67C0E;font:600 13px/1 Saira,sans-serif}
.qa i svg{width:15px;height:15px}
.qa.gold{background:linear-gradient(135deg,var(--gold3),var(--gold2) 45%,var(--gold));border-color:transparent}
.qa.gold .ico{background:#15130F}
.qa.gold span{color:#3D3214}.qa.gold i{color:#15130F}
@media (max-width:960px){.quick .grid{grid-template-columns:repeat(2,minmax(0,1fr))}.hero2 .wrap{padding:60px 0 130px}}
@media (max-width:520px){.quick{margin-top:-70px}.qa{padding:16px;border-radius:16px}.qa span{display:none}.qa b{font-size:15.5px}.qa .ico{width:40px;height:40px;margin-bottom:4px}.hero2{min-height:auto}.hero2 .wrap{padding:44px 0 110px}}
.svc-card{display:flex;flex-direction:column;gap:12px}
.svc-card h3{font-size:19px;font-weight:600}
.svc-card .cat{font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#A67C0E;font-weight:600}
.svc-card .row{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:auto;padding-top:16px;border-top:1px solid #F0EBDD;flex-wrap:wrap}
.svc-card .row>:last-child{margin-left:auto;text-align:right}
.svc-card .dur{display:inline-flex;gap:6px;align-items:center;font-size:13px;color:#7A7262;white-space:nowrap}
.svc-card .dur svg{width:15px;height:15px;flex:none}
.steps2{counter-reset:s}
.steps2 .card{position:relative;padding-top:70px}
.steps2 .card::before{counter-increment:s;content:"0" counter(s);position:absolute;top:22px;left:26px;font:600 38px/1 Fraunces,serif;color:transparent;-webkit-text-stroke:1px #C9A43A}
.steps2 h3{font-size:19px;margin-bottom:8px}
/* photos */
.gal{display:grid;gap:12px;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:220px}
.gal figure{margin:0;border-radius:18px;overflow:hidden;position:relative;background:#111}
.gal figure:first-child{grid-column:span 2;grid-row:span 2}
.gal img{width:100%;height:100%;object-fit:cover;transition:transform .6s}
.gal figure:hover img{transform:scale(1.04)}
@media (max-width:760px){.gal{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:160px}}
/* parts finder */
.finder{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px;align-items:center}
.finder form{background:#15130F;color:#fff;border-radius:24px;padding:30px;display:grid;gap:12px;box-shadow:0 40px 80px -40px rgba(0,0,0,.6)}
.finder label{font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#BDB6A6;font-weight:600}
.finder select{width:100%;min-width:0;height:52px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:#1F1C16;color:#fff;padding:0 14px;font:500 15px Inter,sans-serif;text-overflow:ellipsis}
.finder select:focus{outline:2px solid var(--gold2);outline-offset:1px}
.finder .btn{margin-top:6px}
@media (max-width:860px){.finder{grid-template-columns:minmax(0,1fr);gap:28px}}
.why2 .card h3{font-size:18px;margin-bottom:8px}
.why2 .card p{color:var(--mut);font-size:14.5px}
.visit{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:18px}
.visit .map{border-radius:var(--r);overflow:hidden;border:1px solid var(--lineL);min-height:380px;background:#eee}
.visit .map iframe{width:100%;height:100%;min-height:380px;border:0}
.info{display:flex;flex-direction:column;gap:12px}
.info .card{display:flex;gap:16px;align-items:flex-start;padding:20px}
.info .card .ico{margin:0;width:44px;height:44px}
.info .card b{display:block;font:600 15px/1.3 Saira,sans-serif;margin-bottom:3px}
.info .card span{color:#6B6456;font-size:14px;overflow-wrap:anywhere}
@media (max-width:860px){.visit{grid-template-columns:minmax(0,1fr)}}
.cta2{border-radius:28px;padding:60px 54px;background:radial-gradient(120% 140% at 0% 0%,#2A2416,#121212 55%);border:1px solid var(--line);display:flex;justify-content:space-between;gap:30px;align-items:center;flex-wrap:wrap;color:#fff}
.cta2 h2{font-size:clamp(28px,4vw,44px);margin-bottom:10px}
.cta2 p{color:var(--mut);font-size:17px}
@media (max-width:620px){.cta2{padding:40px 24px}}
.hello{display:inline-flex;gap:8px;align-items:center;color:var(--gold2);font:600 14px/1 Saira,sans-serif;letter-spacing:.5px}.hello svg{width:18px;height:18px;flex:none}
</style>
@endpush
@section('main')
<section class="hero2">
  <picture><source media="(max-width:699px)" srcset="/img/site/night-1100.jpg"><img class="bg" src="/img/site/night-1920.jpg" alt="{{ $t('The AutoWrench workshop at night') }}" width="1920" height="885" fetchpriority="high"></picture>
  <div class="wrap"><div class="in">
    @if ($cust)<span class="hello">{!! $I['user'] !!}{{ $t('Welcome back, :name', ['name' => $first]) }}</span>@else<span class="eyebrow">{{ $t('Car service and spare parts in :city', ['city' => config('site.city')]) }}</span>@endif
    @if ($lang === 'sw')<h1>Gari lako, <em>mikono salama.</em></h1>@else<h1>Your car, in <em>expert hands.</em></h1>@endif
    <p class="lead">{{ $t('Expert servicing, honest fixed prices and genuine spare parts. Book online in a minute and follow your car from your phone.') }}</p>
    <div class="ctas">
      <a class="btn btn-gold" href="/book">{!! $I['cal'] !!}{{ $t('Book a service') }}</a>
      <a class="btn btn-line" href="/parts">{!! $I['box'] !!}{{ $t('Find parts for my car') }}</a>
    </div>
    <div class="rate"><b>5.0</b><span class="st" aria-hidden="true">★★★★★</span><span>{{ $t('Rated on Google Maps') }}</span></div>
  </div></div>
</section>

<div class="quick"><div class="wrap"><div class="grid">
  <a class="qa gold" href="/book"><div class="ico">{!! $I['cal'] !!}</div><b>{{ $t('Book a service') }}</b><span>{{ $t('Pick services, a day and a free time.') }}</span><i>{{ $t('Start') }}{!! $I['arrow'] !!}</i></a>
  <a class="qa" href="/parts"><div class="ico">{!! $I['box'] !!}</div><b>{{ $t('Parts for my car') }}</b><span>{{ $t('See prices and reserve. Pay at the shop.') }}</span><i>{{ $t('Find parts') }}{!! $I['arrow'] !!}</i></a>
  <a class="qa" href="{{ $cust ? '/account' : '/register' }}"><div class="ico">{!! $I['hist'] !!}</div><b>{{ $cust ? $t('My account') : $t('Register') }}</b><span>{{ $t('Your cars, history, bills and bookings.') }}</span><i>{{ $cust ? $t('Open') : $t('One minute') }}{!! $I['arrow'] !!}</i></a>
  <a class="qa" href="#visit"><div class="ico">{!! $I['pin'] !!}</div><b>{{ $t('Visit us') }}</b><span>{{ $hours }}</span><i>{{ $t('Map and directions') }}{!! $I['arrow'] !!}</i></a>
</div></div></div>

<section class="light"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Services') }}</span><h2>{{ $t('Popular services') }}</h2><p>{{ $t('Fixed labour prices. You see the price before we start.') }}</p></div>
  <div class="grid g3">
    @foreach ($top as $s)
      <a class="card svc-card reveal" href="/book?s={{ $s['id'] }}"><span class="cat">{{ $s['cat'] }}</span><h3>{{ $s['name'] }}</h3>
        <div class="row"><span class="dur">{!! $I['clock'] !!}{{ $dur($s['minutes'] ?? 0) }}</span><span class="price"><small>{{ $t('Labour price') }}</small>{{ $tzs($s['price']) }}</span></div></a>
    @endforeach
  </div>
  <div style="margin-top:32px;display:flex;gap:12px;flex-wrap:wrap"><a class="btn btn-gold" href="/book">{!! $I['cal'] !!}{{ $t('Book a service') }}</a><a class="btn btn-line" style="color:#1A1915;border-color:#D8CFB6" href="/services">{{ $t('See all services and prices') }}{!! $I['arrow'] !!}</a></div>
</div></section>

<section class="cream"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Online') }}</span><h2>{{ $t('How it works') }}</h2><p>{{ $t('Register once with your phone number. After that everything is one tap away.') }}</p></div>
  <div class="grid g4 steps2">
    <div class="card reveal"><h3>{{ $t('Register once') }}</h3><p class="mut">{{ $t('Your name, phone and car. We send a code by SMS to check it is you.') }}</p></div>
    <div class="card reveal"><h3>{{ $t('Book or reserve') }}</h3><p class="mut">{{ $t('Book a service at a free time, or keep a part aside for you.') }}</p></div>
    <div class="card reveal"><h3>{{ $t('Follow your car') }}</h3><p class="mut">{{ $t('See where your car is, and approve any extra work from your phone.') }}</p></div>
    <div class="card reveal"><h3>{{ $t('Keep every record') }}</h3><p class="mut">{{ $t('Bills, service history and your next service date, always in your account.') }}</p></div>
  </div>
  @unless ($cust)<div style="margin-top:34px;display:flex;gap:12px;flex-wrap:wrap"><a class="btn btn-gold" href="/register">{!! $I['user'] !!}{{ $t('Register now') }}</a><a class="btn btn-line" style="color:#1A1915;border-color:#D8CFB6" href="/login">{{ $t('I already have an account') }}</a></div>@endunless
</div></section>

@if (count($photos))
<section><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Our workshop') }}</span><h2>{{ $t('Come and see us') }}</h2><p>{{ $t('Four service bays, wheel alignment, tyre and AC machines, and our own parts shop.') }}</p></div>
  <div class="gal reveal">@foreach ($photos as $i => $f)<figure><img src="/img/site/{{ $f }}" alt="{{ $t('AutoWrench workshop') }} {{ $i + 1 }}" loading="lazy"></figure>@endforeach</div>
</div></section>
@endif

<section class="light"><div class="wrap finder">
  <div class="reveal"><span class="eyebrow">{{ $t('Spare parts') }}</span><h2 style="font-size:clamp(30px,4.4vw,46px);margin:16px 0 14px">{{ $t('Parts that fit your car') }}</h2><p class="mut" style="font-size:17px;margin-bottom:18px">{{ $t('Choose your car to see the parts that fit, with the price and if it is in stock. Press Reserve and we keep it aside for :days days. You pay at the shop.', ['days' => \App\Http\Controllers\AppController::reserveDays()]) }}</p>
    @if ($biz['wa'])<a class="btn btn-line" style="color:#1A1915;border-color:#D8CFB6" href="{{ $waLink($t('Hello, I need a spare part for my car: ')) }}" rel="noopener">{!! $I['wa'] !!}{{ $t('Ask on WhatsApp') }}</a>@endif</div>
  <form class="reveal" method="get" action="/parts" data-finder>
    <label for="fmk">{{ $t('Make') }}</label>
    <select id="fmk" name="make" required><option value="">{{ $t('Choose') }}</option>@foreach ($makes as $m)<option>{{ $m }}</option>@endforeach</select>
    <label for="fmd">{{ $t('Model') }}</label>
    <select id="fmd" name="model" disabled><option value="">{{ $t('Choose the make first') }}</option></select>
    <button class="btn btn-gold">{!! $I['box'] !!}{{ $t('Show parts') }}</button>
  </form>
</div></section>

<section class="why2"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">AutoWrench</span><h2>{{ $t('Why drivers choose AutoWrench') }}</h2></div>
  <div class="grid g4">
    <div class="card reveal"><div class="ico">{!! $I['tag'] !!}</div><h3>{{ $t('Clear prices') }}</h3><p>{{ $t('Every service has a fixed labour price, shown before any work starts.') }}</p></div>
    <div class="card reveal"><div class="ico">{!! $I['check'] !!}</div><h3>{{ $t('You approve every extra') }}</h3><p>{{ $t('If we find something more, you get a message and you decide from your phone.') }}</p></div>
    <div class="card reveal"><div class="ico">{!! $I['hist'] !!}</div><h3>{{ $t('Your car\'s history online') }}</h3><p>{{ $t('Every visit, bill and next service date in your account, ready to download.') }}</p></div>
    <div class="card reveal"><div class="ico">{!! $I['box'] !!}</div><h3>{{ $t('Genuine spare parts') }}</h3><p>{{ $t('Our own parts shop, matched to your car\'s make, model and engine.') }}</p></div>
  </div>
</div></section>

<section class="light" id="visit"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Contact') }}</span><h2>{{ $t('Visit us') }}</h2></div>
  <div class="visit reveal">
    <div class="map"><iframe title="{{ $t('Visit us') }}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q={{ config('site.lat') }},{{ config('site.lng') }}&z=15&output=embed"></iframe></div>
    <div class="info">
      <div class="card"><div class="ico">{!! $I['pin'] !!}</div><div><b>{{ $t('Address') }}</b><span>{{ $biz['address'] }}</span></div></div>
      <div class="card"><div class="ico">{!! $I['clock'] !!}</div><div><b>{{ $t('Opening hours') }}</b><span>{{ $hours }}</span></div></div>
      @if ($biz['tel'])<a class="card" href="tel:{{ $biz['tel'] }}"><div class="ico">{!! $I['phone'] !!}</div><div><b>{{ $t('Call us') }}</b><span>{{ $biz['phone'] }}</span></div></a>@endif
      <a class="btn btn-gold" href="{{ config('site.map') }}" target="_blank" rel="noopener">{!! $I['pin'] !!}{{ $t('Get directions') }}</a>
    </div>
  </div>
</div></section>

<section style="padding-top:0" class="light"><div class="wrap"><div class="cta2 reveal">
  <div><h2>{{ $t('Ready when you are') }}</h2><p>{{ $t('Book your next service in under a minute.') }}</p></div>
  <a class="btn btn-gold" href="/book">{!! $I['cal'] !!}{{ $t('Book now') }}</a>
</div></div></section>
<script>
(function(){var f=document.querySelector('[data-finder]');if(!f)return;var mk=f.querySelector('#fmk'),md=f.querySelector('#fmd'),M=@json(\App\Http\Controllers\SiteController::carModels());
mk.addEventListener('change',function(){var l=M[mk.value]||[];md.innerHTML='';var o=document.createElement('option');o.value='';o.textContent=@json($t('All models'));md.appendChild(o);l.forEach(function(x){var e=document.createElement('option');e.textContent=x;md.appendChild(e)});md.disabled=!l.length;});})();
</script>
@endsection
