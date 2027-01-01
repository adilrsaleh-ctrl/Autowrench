@extends($L ?? 'site.layout', ['title' => $biz['name'] . ' · ' . $t('Car service and spare parts in :city', ['city' => config('site.city')])])
@push('head')
<style>
.hero{padding:0;min-height:calc(100svh - 72px);display:flex;align-items:center;overflow:hidden;isolation:isolate}
.hero::before{content:"";position:absolute;inset:-20% -10% auto auto;width:900px;height:900px;background:radial-gradient(closest-side,rgba(246,201,69,.22),rgba(246,201,69,.05) 55%,transparent 70%);z-index:-1}
.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px) 0 0/100% 64px,linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px) 0 0/64px 100%;mask-image:radial-gradient(ellipse at 70% 40%,#000 10%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at 70% 40%,#000 10%,transparent 70%);z-index:-2}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:48px;align-items:center;padding:70px 0 90px}
.hero h1{font-size:clamp(40px,6.4vw,78px);font-weight:600;letter-spacing:-1.6px;line-height:1.02;margin:22px 0 22px}
.hero h1 em{font-style:normal;background:linear-gradient(120deg,var(--gold3),var(--gold2) 45%,var(--gold));-webkit-background-clip:text;background-clip:text;color:transparent}
.hero p.lead{font-size:clamp(16px,1.6vw,19px);color:#C9C2B2;max-width:560px;margin-bottom:34px}
.hero .ctas{display:flex;gap:12px;flex-wrap:wrap}
.stats{display:flex;gap:0;margin-top:52px;border-top:1px solid rgba(255,255,255,.08);padding-top:26px;flex-wrap:wrap;row-gap:18px}
.stats div{padding-right:28px;margin-right:28px;border-right:1px solid rgba(255,255,255,.08);min-width:0}
.stats div:last-child{border:0;margin:0;padding:0}
.stats b{display:block;font:600 30px/1 Saira,sans-serif;color:#fff}
.stats span{font-size:13px;color:var(--mut)}
.medal{position:relative;aspect-ratio:1;max-width:460px;justify-self:end;width:100%}
.medal .ring{position:absolute;inset:0;border-radius:50%;border:1px solid rgba(246,201,69,.25);background:radial-gradient(circle at 50% 40%,rgba(246,201,69,.14),transparent 60%)}
.medal .ring:nth-child(2){inset:9%;border-color:rgba(246,201,69,.16);border-style:dashed;animation:spin 60s linear infinite}
.medal .ring:nth-child(3){inset:20%;border-color:rgba(246,201,69,.4);background:radial-gradient(circle at 50% 35%,#1E1C17,#0E0E0F 70%);box-shadow:0 40px 80px -30px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.06)}
.medal img{position:absolute;inset:31%;width:38%;height:38%;object-fit:contain;filter:drop-shadow(0 12px 30px rgba(246,201,69,.35))}
.medal .tag{position:absolute;background:rgba(20,20,22,.86);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:12px 15px;display:flex;gap:11px;align-items:center;font-size:13.5px;box-shadow:0 20px 40px -20px rgba(0,0,0,.8);max-width:62%}
.medal .tag .ico{width:34px;height:34px;border-radius:10px;margin:0}
.medal .tag .ico svg{width:17px;height:17px}
.medal .tag b{display:block;font:600 14px/1.2 Saira,sans-serif;color:#fff}
.medal .tag span{color:var(--mut);font-size:12px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.medal .t1{top:12%;left:-6%}.medal .t2{bottom:14%;right:0}
@keyframes spin{to{transform:rotate(360deg)}}
@media (max-width:900px){.hero .wrap{grid-template-columns:minmax(0,1fr);padding:46px 0 70px}.medal{max-width:340px;justify-self:center;order:-1}.medal .t1{left:0}.medal .t2{right:0}}
@media (max-width:520px){.medal{display:none}.stats div{padding-right:18px;margin-right:18px}}
.svc-card{display:flex;flex-direction:column;gap:14px}
.svc-card h3{font-size:19px;font-weight:600}
.svc-card .row{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:auto;padding-top:16px;border-top:1px solid rgba(255,255,255,.07)}
.light .svc-card .row{border-color:#F0EBDD}
.svc-card .cat{font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#A67C0E;font-weight:600}
.svc-card .dur{display:inline-flex;gap:6px;align-items:center;font-size:13px;color:#7A7262}
.svc-card .dur svg{width:15px;height:15px;flex:none}
.svc-card .dur{white-space:nowrap}
.svc-card .row{flex-wrap:wrap}
.svc-card .row>:last-child{margin-left:auto;text-align:right}
.why .card h3{font-size:19px;margin-bottom:10px}
.why .card p{color:var(--mut);font-size:14.5px}
.steps{counter-reset:s}
.step{position:relative;padding-top:66px}
.step::before{counter-increment:s;content:"0" counter(s);position:absolute;top:0;left:0;font:600 46px/1 Fraunces,serif;color:transparent;-webkit-text-stroke:1px #C9A43A}
.step h3{font-size:20px;margin-bottom:8px}
.parts-band{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px;align-items:center}
.parts-band .chips{display:flex;flex-wrap:wrap;gap:10px}
@media (max-width:860px){.parts-band{grid-template-columns:minmax(0,1fr)}}
.visit{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:18px}
.visit .map{border-radius:var(--r);overflow:hidden;border:1px solid rgba(255,255,255,.08);min-height:380px;background:#111}
.visit .map iframe{width:100%;height:100%;min-height:380px;border:0;filter:grayscale(.85) contrast(1.05) brightness(.82)}
.info{display:flex;flex-direction:column;gap:12px}
.info .card{display:flex;gap:16px;align-items:flex-start;padding:20px}
.info .card .ico{margin:0;width:44px;height:44px}
.info .card b{display:block;font:600 15px/1.3 Saira,sans-serif;margin-bottom:3px}
.info .card span{color:var(--mut);font-size:14px;overflow-wrap:anywhere}
@media (max-width:860px){.visit{grid-template-columns:minmax(0,1fr)}}
.cta{border-radius:28px;padding:64px 54px;background:radial-gradient(120% 140% at 0% 0%,#2A2416,#121212 55%);border:1px solid var(--line);display:flex;justify-content:space-between;gap:30px;align-items:center;flex-wrap:wrap;overflow:hidden;position:relative}
.cta h2{font-size:clamp(28px,4vw,44px);margin-bottom:10px}
.cta p{color:var(--mut);font-size:17px}
@media (max-width:620px){.cta{padding:42px 26px}}
.reg-l{margin-top:18px;color:var(--mut);font-size:15px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.reg-l a{display:inline-flex;align-items:center;gap:8px;color:#E8DFC4}.reg-l a:hover{color:var(--gold2)}.reg-l b{color:var(--gold2)}.reg-l svg{width:17px;height:17px}
</style>
@endpush
@section('main')
<section class="hero"><div class="wrap">
  <div>
    <span class="eyebrow">{{ $t('Car service and spare parts in :city', ['city' => config('site.city')]) }}</span>
    @if ($lang === 'sw')
      <h1>Gari lako, <em>mikono salama.</em></h1>
    @else
      <h1>Your car, in <em>expert hands.</em></h1>
    @endif
    <p class="lead">{{ $t('Expert servicing, honest fixed prices and genuine spare parts. Book online in a minute and follow your car from your phone.') }}</p>
    <div class="ctas"><a class="btn btn-gold" href="/book">{!! $I['cal'] !!}{{ $t('Book a service') }}</a><a class="btn btn-line" href="/parts">{!! $I['box'] !!}{{ $t('Find a part') }}</a></div>
    @unless ($cust)<p class="reg-l"><a href="/register">{!! $I['user'] !!}{{ $t('New customer?') }} <b>{{ $t('Register') }}</b></a> · <a href="/login">{{ $t('My account') }}</a></p>@endunless
    <div class="stats">
      <div><b>{{ $biz['bays'] }}</b><span>{{ $t('Service bays') }}</span></div>
      <div><b>{{ sprintf('%d–%d', $biz['from'], $biz['to']) }}</b><span>{{ $t('Open every day') }}</span></div>
      <div><b>3</b><span>{{ $t('Alignment, tyres and AC') }}</span></div>
    </div>
  </div>
  <div class="medal" aria-hidden="true">
    <div class="ring"></div><div class="ring"></div><div class="ring"></div>
    <img src="/app/logo.png" alt="">
    <div class="tag t1"><div class="ico">{!! $I['check'] !!}</div><div><b>{{ $t('You approve every extra') }}</b><span>WhatsApp · SMS</span></div></div>
    <div class="tag t2"><div class="ico">{!! $I['hist'] !!}</div><div><b>{{ $t('Your car\'s history online') }}</b><span>{{ $t('My account') }}</span></div></div>
  </div>
</div></section>

<section class="light"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Services') }}</span><h2>{{ $t('Popular services') }}</h2><p>{{ $t('Fixed labour prices. You see the price before we start.') }}</p></div>
  <div class="grid g3">
    @foreach ($top as $s)
      <a class="card svc-card reveal" href="/book"><span class="cat">{{ $s['cat'] }}</span><h3>{{ $s['name'] }}</h3>
        <div class="row"><span class="dur">{!! $I['clock'] !!}{{ $dur($s['minutes'] ?? 0) }}</span><span class="price"><small>{{ $t('Labour price') }}</small>{{ $tzs($s['price']) }}</span></div></a>
    @endforeach
  </div>
  <div style="margin-top:34px"><a class="btn btn-line" style="color:#1A1915;border-color:#D8CFB6" href="/services">{{ $t('See all services and prices') }}{!! $I['arrow'] !!}</a></div>
</div></section>

<section class="why"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">AutoWrench</span><h2>{{ $t('Why drivers choose AutoWrench') }}</h2></div>
  <div class="grid g4">
    <div class="card reveal"><div class="ico">{!! $I['tag'] !!}</div><h3>{{ $t('Clear prices') }}</h3><p>{{ $t('Every service has a fixed labour price, shown before any work starts.') }}</p></div>
    <div class="card reveal"><div class="ico">{!! $I['check'] !!}</div><h3>{{ $t('You approve every extra') }}</h3><p>{{ $t('If we find something more, you get a message and you decide from your phone.') }}</p></div>
    <div class="card reveal"><div class="ico">{!! $I['hist'] !!}</div><h3>{{ $t('Your car\'s history online') }}</h3><p>{{ $t('Every visit, bill and next service date in your account, ready to download.') }}</p></div>
    <div class="card reveal"><div class="ico">{!! $I['box'] !!}</div><h3>{{ $t('Genuine spare parts') }}</h3><p>{{ $t('Our own parts shop, matched to your car\'s make, model and engine.') }}</p></div>
  </div>
</div></section>

<section class="light"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Book now') }}</span><h2>{{ $t('How booking works') }}</h2></div>
  <div class="grid g3 steps">
    <div class="step reveal"><h3>{{ $t('Choose your service') }}</h3><p class="mut">{{ $t('Pick one or more services and add your car.') }}</p></div>
    <div class="step reveal"><h3>{{ $t('Pick a day and time') }}</h3><p class="mut">{{ $t('Only free times are shown, so there is no waiting.') }}</p></div>
    <div class="step reveal"><h3>{{ $t('Get a confirmation') }}</h3><p class="mut">{{ $t('We confirm by SMS or WhatsApp, and remind you before the day.') }}</p></div>
  </div>
  <div style="margin-top:40px"><a class="btn btn-gold" href="/book">{!! $I['cal'] !!}{{ $t('Book a service') }}</a></div>
</div></section>

<section><div class="wrap parts-band">
  <div class="reveal"><span class="eyebrow">{{ $t('Spare parts') }}</span><h2 style="font-size:clamp(30px,4.4vw,46px);margin:16px 0 14px">{{ $t('Spare parts for every car') }}</h2><p class="mut" style="font-size:17px;margin-bottom:28px">{{ $t('Brakes, filters, suspension, engine parts and more. Tell us your car and we will find the right part.') }}</p>
    <div style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn btn-gold" href="/parts">{{ $t('See all parts') }}{!! $I['arrow'] !!}</a>@if ($biz['wa'])<a class="btn btn-line" href="{{ $waLink($t('Hello, I need a spare part for my car: ')) }}" rel="noopener">{!! $I['wa'] !!}{{ $t('Ask on WhatsApp') }}</a>@endif</div></div>
  <div class="chips reveal">@foreach (\App\Http\Controllers\SiteController::partGroups() as [$g])<a class="chip" href="/parts#{{ \Illuminate\Support\Str::slug($g) }}">{{ $g }}</a>@endforeach</div>
</div></section>

<section style="padding-top:0"><div class="wrap">
  <div class="sec-h reveal"><span class="eyebrow">{{ $t('Contact') }}</span><h2>{{ $t('Visit us') }}</h2></div>
  <div class="visit reveal">
    <div class="map"><iframe title="{{ $t('Visit us') }}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q={{ config('site.lat') }},{{ config('site.lng') }}&z=15&output=embed"></iframe></div>
    <div class="info">
      <div class="card"><div class="ico">{!! $I['pin'] !!}</div><div><b>{{ $t('Address') }}</b><span>{{ $biz['address'] }}</span></div></div>
      <div class="card"><div class="ico">{!! $I['clock'] !!}</div><div><b>{{ $t('Opening hours') }}</b><span>{{ $t('Every day, :from to :to', ['from' => sprintf('%02d:00', $biz['from']), 'to' => sprintf('%02d:00', $biz['to'])]) }}</span></div></div>
      @if ($biz['tel'])<a class="card" href="tel:{{ $biz['tel'] }}"><div class="ico">{!! $I['phone'] !!}</div><div><b>{{ $t('Call us') }}</b><span>{{ $biz['phone'] }}</span></div></a>@endif
      <a class="btn btn-gold" href="{{ config('site.map') }}" target="_blank" rel="noopener">{!! $I['pin'] !!}{{ $t('Get directions') }}</a>
    </div>
  </div>
</div></section>

<section style="padding-top:0"><div class="wrap"><div class="cta reveal">
  <div><h2>{{ $t('Ready when you are') }}</h2><p>{{ $t('Book your next service in under a minute.') }}</p></div>
  <a class="btn btn-gold" href="/book">{!! $I['cal'] !!}{{ $t('Book now') }}</a>
</div></div></section>
@endsection
