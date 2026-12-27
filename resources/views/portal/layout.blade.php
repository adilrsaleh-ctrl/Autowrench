<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>@yield('title') · {{ \App\Models\Setting::get('business_name') }}</title>
<link rel="icon" href="{{ asset('favicon.png') }}">
<style>
@font-face{font-family:'Barlow';font-weight:400;src:url({{ asset('fonts/Barlow-400.woff2') }}) format('woff2');font-display:swap}
@font-face{font-family:'Barlow';font-weight:500;src:url({{ asset('fonts/Barlow-500.woff2') }}) format('woff2');font-display:swap}
@font-face{font-family:'Barlow';font-weight:600;src:url({{ asset('fonts/Barlow-600.woff2') }}) format('woff2');font-display:swap}
@font-face{font-family:'Barlow';font-weight:700;src:url({{ asset('fonts/Barlow-700.woff2') }}) format('woff2');font-display:swap}
@font-face{font-family:'Barlow Semi Condensed';font-weight:600;src:url({{ asset('fonts/BarlowSemiCondensed-600.woff2') }}) format('woff2');font-display:swap}
@font-face{font-family:'Barlow Semi Condensed';font-weight:700;src:url({{ asset('fonts/BarlowSemiCondensed-700.woff2') }}) format('woff2');font-display:swap}
:root{--black:#15130f;--ink:#1d1b1b;--muted:#5c5656;--line:#dedada;--soft:#f3f1f1;--gold:#f6c945;--yellow:#f8c912;--warn:#8a6100;--white:#fff}
*{box-sizing:border-box}
html,body{margin:0;background:var(--white);color:var(--ink);font-family:Barlow,'Segoe UI',sans-serif;font-size:16px;line-height:1.45;overflow-x:hidden}
h1,h2,h3,.cond{font-family:'Barlow Semi Condensed',Barlow,sans-serif;margin:0}
a{color:inherit}
.wrap{max-width:1240px;margin:0 auto;padding:0 24px}
.top{background:var(--black);color:var(--white)}
.bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;min-height:76px}
.brand{display:flex;align-items:center;gap:10px;min-width:0;text-decoration:none}
.brand img{width:40px;height:40px;border-radius:50%;flex:none}
.brand b{font-family:'Barlow Semi Condensed',sans-serif;font-size:24px;color:var(--gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.who{display:flex;align-items:center;gap:16px;min-width:0}
.who span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:4px;font:600 16px Barlow,sans-serif;text-decoration:none;cursor:pointer;border:2px solid transparent;text-align:center}
.btn-dark{background:var(--ink);color:var(--white)}
.btn-gold{background:var(--gold);color:var(--black)}
.btn-line{background:transparent;color:var(--white);border-color:var(--gold)}
.btn-block{display:flex;width:100%}
.btn{white-space:nowrap}
@media (max-width:640px){.bar{padding:12px 0;min-height:64px;gap:10px}.who{gap:10px}.brand b{font-size:20px}.brand img{width:34px;height:34px}.btn-line{padding:0 14px}}
.plate{display:inline-flex;align-items:center;justify-content:center;background:var(--yellow);color:var(--black);border:2px solid var(--black);border-radius:5px;padding:2px 10px;font:700 22px/1.2 'Barlow Semi Condensed',sans-serif;white-space:nowrap;letter-spacing:.01em}
.label{font-size:14px;color:#c9c4c4}
.lang{font-size:14px;color:#c9c4c4}
.lang a{color:var(--gold);display:inline-flex;align-items:center;min-height:44px}
.brand{min-height:44px}
input[type=tel],input[type=text],select{font:inherit;min-height:44px;border:1px solid #bdb7b7;border-radius:4px;padding:8px 12px;background:#fff;color:var(--ink);max-width:100%}
.err{color:#8a1f11;font-weight:600;margin:8px 0 0}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@yield('style')
</style>
</head>
<body>
@yield('body')
</body>
</html>
