@php
  $base = rtrim(config('app.url'), '/');
  $path = '/' . ltrim(request()->path(), '/');
  $path = $path === '//' ? '/' : $path;
  $hours = sprintf('%02d:00', $biz['from']) . ' – ' . sprintf('%02d:00', $biz['to']);
  $nav = [['/', 'Home'], ['/services', 'Services and prices'], ['/parts', 'Spare parts'], ['/contact', 'Contact']];
  $ld = [
    '@context' => 'https://schema.org', '@type' => 'AutoRepair', 'name' => $biz['name'],
    'url' => $base . '/', 'image' => $base . '/app/logo.png', 'logo' => $base . '/app/logo.png',
    'description' => $t('Mechanics, engine work, brakes, suspension, tyres, wheel alignment, car AC, diagnostics and a spare parts shop, open every day.'),
    'address' => ['@type' => 'PostalAddress', 'streetAddress' => $biz['address'], 'addressLocality' => config('site.city'), 'addressCountry' => 'TZ'],
    'geo' => ['@type' => 'GeoCoordinates', 'latitude' => config('site.lat'), 'longitude' => config('site.lng')],
    'hasMap' => config('site.map'), 'currenciesAccepted' => 'TZS', 'priceRange' => 'TZS',
    'openingHoursSpecification' => [['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], 'opens' => sprintf('%02d:00', $biz['from']), 'closes' => sprintf('%02d:00', $biz['to'] % 24)]],
  ];
  if ($biz['tel']) $ld['telephone'] = $biz['tel'];
@endphp<!doctype html>
<html lang="{{ $lang }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{{ $title ?? $biz['name'] }}</title>
<meta name="description" content="{{ $desc ?? $t('Mechanics, engine work, brakes, suspension, tyres, wheel alignment, car AC, diagnostics and a spare parts shop, open every day.') }}">
<link rel="canonical" href="{{ $base . $path }}">
<link rel="alternate" hreflang="en" href="{{ $base . $path }}?lang=en">
<link rel="alternate" hreflang="sw" href="{{ $base . $path }}?lang=sw">
<meta property="og:type" content="website"><meta property="og:site_name" content="{{ $biz['name'] }}">
<meta property="og:title" content="{{ $title ?? $biz['name'] }}"><meta property="og:description" content="{{ $desc ?? $t('Expert servicing, honest fixed prices and genuine spare parts. Book online in a minute and follow your car from your phone.') }}">
<meta property="og:url" content="{{ $base . $path }}"><meta property="og:image" content="{{ $base }}/app/logo.png">
<meta name="theme-color" content="#0B0B0C">
<link rel="icon" href="/app/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Saira:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<script type="application/ld+json">{!! json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) !!}</script>
<style>
*,*::before,*::after{box-sizing:border-box}
:root{--ink:#0B0B0C;--ink2:#141416;--ink3:#1C1C20;--gold:#D4A72C;--gold2:#F6C945;--gold3:#FFE08A;--paper:#FAF8F3;--mut:#A39C8B;--line:rgba(246,201,69,.18);--r:18px}
html{scroll-behavior:smooth}
body{margin:0;background:var(--ink);color:#F4F1EA;font:15.5px/1.6 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
h1,h2,h3,h4{font-family:Saira,Inter,sans-serif;margin:0;letter-spacing:-.3px;line-height:1.1;overflow-wrap:anywhere}
p{margin:0}
a{color:inherit;text-decoration:none}
img{max-width:100%;display:block}
.wrap{width:min(1180px,100% - 40px);margin:0 auto}
.serif{font-family:Fraunces,Georgia,serif;font-weight:500;letter-spacing:-.2px}
.gold{color:var(--gold2)}
.mut{color:var(--mut)}
.eyebrow{font:600 12px/1 Saira,sans-serif;letter-spacing:2.6px;text-transform:uppercase;color:var(--gold2);display:inline-flex;align-items:center;gap:10px}
.eyebrow::before{content:"";width:26px;height:1px;background:var(--gold2)}
/* header */
.hd{position:sticky;top:0;z-index:50;background:rgba(11,11,12,.78);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);border-bottom:1px solid rgba(255,255,255,.06)}
.hd .wrap{display:flex;align-items:center;gap:22px;height:72px}
.brand{display:flex;align-items:center;gap:11px;min-width:0;flex-shrink:0}
.brand img{width:40px;height:40px;object-fit:contain}
.brand b{font:700 italic 19px/1 Saira,sans-serif;letter-spacing:1.4px;color:#fff}
.brand small{display:block;font:500 10px/1.2 Inter,sans-serif;letter-spacing:1.6px;text-transform:uppercase;color:var(--gold2);margin-top:4px}
.nav{display:flex;gap:4px;margin-left:auto}
.nav a{padding:9px 14px;border-radius:999px;font-weight:500;font-size:14.5px;color:#D9D4C7;white-space:nowrap;transition:.2s}
.nav a:hover{color:#fff;background:rgba(255,255,255,.06)}
.nav a.on{color:var(--gold2)}
.hd-r{display:flex;align-items:center;gap:10px;flex-shrink:0}
.lang{display:flex;border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:3px}
.lang a{font:600 11.5px/1 Saira,sans-serif;letter-spacing:1px;padding:7px 10px;border-radius:999px;color:#BDB6A6}
.lang a.on{background:var(--gold2);color:var(--ink)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;border:0;cursor:pointer;font:600 15px/1 Saira,sans-serif;letter-spacing:.3px;padding:15px 24px;border-radius:999px;transition:transform .2s,box-shadow .2s,background .2s;white-space:nowrap;text-align:center}
.btn-gold{background:linear-gradient(135deg,var(--gold3),var(--gold2) 40%,var(--gold));color:var(--ink);box-shadow:0 10px 30px -10px rgba(246,201,69,.6),inset 0 1px 0 rgba(255,255,255,.5)}
.btn-gold:hover{transform:translateY(-2px);box-shadow:0 16px 36px -12px rgba(246,201,69,.75)}
.btn-line{border:1px solid rgba(255,255,255,.22);color:#fff;background:rgba(255,255,255,.03)}
.btn-line:hover{border-color:var(--gold2);color:var(--gold2)}
.btn-sm{padding:11px 18px;font-size:14px}
.btn svg{width:18px;height:18px;flex-shrink:0}
.burger{display:none}
.mnav{display:none}
@media (max-width:960px){
  .nav,.hd-r .acct{display:none}
  .burger{display:block;margin-left:auto}
  .burger summary{list-style:none;cursor:pointer;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.14)}
  .burger summary::-webkit-details-marker{display:none}
  .burger[open] .mnav{display:flex}
  .mnav{position:fixed;left:0;right:0;top:72px;background:rgba(11,11,12,.97);flex-direction:column;padding:14px 20px 26px;gap:4px;border-bottom:1px solid var(--line)}
  .mnav a{padding:14px 6px;font:600 18px/1.2 Saira,sans-serif;border-bottom:1px solid rgba(255,255,255,.06)}
  .mnav .btn{margin-top:14px}
  .hd-r .book{display:none}
}
@media (max-width:420px){.brand small{display:none}.hd .wrap{gap:8px}.brand{flex-shrink:1;gap:8px}.brand img{width:34px;height:34px}.brand b{font-size:16px;letter-spacing:.8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.brand>span{min-width:0;overflow:hidden}.brand b{display:block}.hd-r{gap:6px}.lang a{padding:6px 8px}.burger summary{width:40px;height:40px}}
/* sections */
section{padding:96px 0;position:relative}
.sec-h{max-width:720px;margin-bottom:46px}
.sec-h h2{font-size:clamp(30px,4.4vw,46px);margin:16px 0 14px;font-weight:600}
.sec-h p{color:var(--mut);font-size:17px}
.light{background:var(--paper);color:#1A1915}
.light .mut,.light .sec-h p{color:#6E6757}
.light .eyebrow{color:#A67C0E}.light .eyebrow::before{background:#A67C0E}
.card{background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.015));border:1px solid rgba(255,255,255,.08);border-radius:var(--r);padding:26px;min-width:0;transition:border-color .25s,transform .25s}
.card:hover{border-color:var(--line);transform:translateY(-3px)}
.light .card{background:#fff;border:1px solid #ECE6D6;box-shadow:0 1px 0 rgba(0,0,0,.02),0 20px 40px -30px rgba(60,45,10,.25)}
.light .card:hover{border-color:#E2C766}
.grid{display:grid;gap:18px}
.g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.g2{grid-template-columns:repeat(2,minmax(0,1fr))}
@media (max-width:960px){.g3,.g4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:620px){.g3,.g4,.g2{grid-template-columns:minmax(0,1fr)}section{padding:68px 0}}
.ico{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:rgba(246,201,69,.12);color:var(--gold2);margin-bottom:18px;flex-shrink:0}
.light .ico{background:#FBF1D2;color:#A67C0E}
.ico svg{width:23px;height:23px}
.price{font:700 22px/1 Saira,sans-serif;color:var(--gold2);font-variant-numeric:tabular-nums;white-space:nowrap}
.light .price{color:#1A1915}
.price small{font:500 12px/1 Inter,sans-serif;color:var(--mut);margin-right:5px;letter-spacing:.3px}
.chip{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.12);font-size:13.5px;color:#D9D4C7;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.light .chip{border-color:#E4DCC6;color:#4A4537;background:#fff}
.chip.on,.chip:hover{border-color:var(--gold2);color:var(--gold2)}
.light .chip.on,.light .chip:hover{border-color:#A67C0E;color:#A67C0E}
/* footer */
.ft{border-top:1px solid rgba(255,255,255,.07);padding:60px 0 34px;background:#080809}
.ft .grid{grid-template-columns:1.4fr 1fr 1fr 1fr}
@media (max-width:860px){.ft .grid{grid-template-columns:1fr 1fr}}
@media (max-width:520px){.ft .grid{grid-template-columns:1fr}}
.ft h4{font-size:13px;letter-spacing:2px;text-transform:uppercase;color:var(--gold2);margin-bottom:16px}
.ft a,.ft p{display:block;color:#B9B2A2;font-size:14.5px;margin-bottom:9px;overflow-wrap:anywhere}
.ft a:hover{color:#fff}
.ft-b{margin-top:44px;padding-top:24px;border-top:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;color:#7D7668;font-size:13px}
.wa-fab{position:fixed;right:20px;bottom:20px;z-index:40;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:var(--gold2);color:var(--ink);box-shadow:0 14px 34px -8px rgba(0,0,0,.6),0 0 0 6px rgba(246,201,69,.14)}
.wa-fab svg{width:28px;height:28px}
.reveal{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s ease}
.reveal.in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.reveal{opacity:1;transform:none;transition:none}html{scroll-behavior:auto}}
:focus-visible{outline:2px solid var(--gold2);outline-offset:3px;border-radius:6px}
</style>
@stack('head')
</head>
<body>
<header class="hd"><div class="wrap">
  <a class="brand" href="/" aria-label="{{ $biz['name'] }}"><img src="/app/logo.png" alt="" width="40" height="40"><span><b>AUTOWRENCH</b><small>{{ $t('Workshop and spare parts shop') }}</small></span></a>
  <nav class="nav" aria-label="Main">@foreach ($nav as [$href, $label])<a href="{{ $href }}" class="{{ $path === $href ? 'on' : '' }}">{{ $t($label) }}</a>@endforeach</nav>
  <div class="hd-r">
    <div class="lang" aria-label="Language"><a href="?lang=en" class="{{ $lang === 'en' ? 'on' : '' }}" hreflang="en">EN</a><a href="?lang=sw" class="{{ $lang === 'sw' ? 'on' : '' }}" hreflang="sw">SW</a></div>
    <a class="btn btn-line btn-sm acct" href="{{ $cust ? '/account' : '/login' }}">{!! $I['user'] !!}{{ $cust ? $t('My account') : $t('Sign in') }}</a>
    <a class="btn btn-gold btn-sm book" href="/book">{{ $t('Book now') }}</a>
  </div>
  <details class="burger"><summary aria-label="{{ $t('Menu') }}">{!! $I['menu'] !!}</summary>
    <div class="mnav">@foreach ($nav as [$href, $label])<a href="{{ $href }}">{{ $t($label) }}</a>@endforeach<a href="{{ $cust ? '/account' : '/login' }}">{{ $cust ? $t('My account') : $t('Sign in') }}</a><a class="btn btn-gold" href="/book">{{ $t('Book now') }}</a></div>
  </details>
</div></header>
<main>@yield('main')</main>
<footer class="ft"><div class="wrap">
  <div class="grid">
    <div><a class="brand" href="/" style="margin-bottom:18px"><img src="/app/logo.png" alt="" width="40" height="40"><span><b>AUTOWRENCH</b><small>{{ $t('Workshop and spare parts shop') }}</small></span></a><p style="max-width:320px">{{ $t('Expert servicing, honest fixed prices and genuine spare parts. Book online in a minute and follow your car from your phone.') }}</p></div>
    <div><h4>{{ $t('Menu') }}</h4>@foreach ($nav as [$href, $label])<a href="{{ $href }}">{{ $t($label) }}</a>@endforeach<a href="/book">{{ $t('Book now') }}</a><a href="{{ $cust ? '/account' : '/login' }}">{{ $cust ? $t('My account') : $t('Sign in') }}</a></div>
    <div><h4>{{ $t('Opening hours') }}</h4><p>{{ $t('Every day, :from to :to', ['from' => sprintf('%02d:00', $biz['from']), 'to' => sprintf('%02d:00', $biz['to'])]) }}</p></div>
    <div><h4>{{ $t('Contact') }}</h4><p>{{ $biz['address'] }}</p>@if ($biz['tel'])<a href="tel:{{ $biz['tel'] }}">{{ $biz['phone'] }}</a>@endif @if ($biz['wa'])<a href="{{ $waLink($t('Hello AutoWrench, ')) }}" rel="noopener">WhatsApp</a>@endif<a href="{{ config('site.map') }}" rel="noopener" target="_blank">{{ $t('Get directions') }}</a></div>
  </div>
  <div class="ft-b"><span>© {{ date('Y') }} {{ $biz['name'] }}. {{ $t('All rights reserved.') }}</span><span>{{ config('site.city') }}, Tanzania</span></div>
</div></footer>
@if ($biz['wa'])<a class="wa-fab" href="{{ $waLink($t('Hello AutoWrench, ')) }}" rel="noopener" aria-label="{{ $t('Chat with us') }}">{!! $I['wa'] !!}</a>@endif
<script>
(function(){var els=document.querySelectorAll('.reveal');if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return;}var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});els.forEach(function(e){io.observe(e)});})();
</script>
</body>
</html>
