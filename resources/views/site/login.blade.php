@extends('site.layout', ['title' => $t('Sign in') . ' · ' . $biz['name']])
@push('head')<meta name="robots" content="noindex">
<style>
.auth{min-height:calc(100svh - 72px);display:grid;place-items:center;padding:60px 0}
.auth .card{width:min(460px,100% - 40px);padding:38px 34px;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.02));border-color:var(--line)}
.auth .card:hover{transform:none}
.auth h1{font-size:30px;margin:18px 0 8px}
.ph{display:flex;border:1px solid rgba(255,255,255,.16);border-radius:14px;overflow:hidden;background:rgba(0,0,0,.3);margin:8px 0 6px}
.ph:focus-within{border-color:var(--gold2)}
.ph span{padding:16px 14px;background:rgba(246,201,69,.1);color:var(--gold2);font:600 16px Saira,sans-serif;border-right:1px solid rgba(255,255,255,.1)}
.ph input,.code{flex:1;min-width:0;background:transparent;border:0;color:#fff;font:500 18px Saira,sans-serif;letter-spacing:1px;padding:15px 14px;outline:none}
.code{width:100%;border:1px solid rgba(255,255,255,.16);border-radius:14px;background:rgba(0,0,0,.3);text-align:center;font-size:26px;letter-spacing:10px;margin:8px 0 6px}
.code:focus{border-color:var(--gold2)}
label{font-size:13px;color:var(--mut);font-weight:500}
.err{color:var(--gold2);font-size:13.5px;margin-top:6px}
.note{margin-top:14px;padding:14px 16px;border-radius:12px;background:rgba(246,201,69,.08);border:1px solid var(--line);color:#E8DFC4;font-size:14px}
.auth .btn{width:100%;margin-top:16px}
.auth .alt{display:block;text-align:center;margin-top:16px;color:var(--mut);font-size:14px}
.auth .alt:hover{color:var(--gold2)}
</style>@endpush
@section('main')
<div class="auth"><div class="card">
  <div class="ico">{!! $I['user'] !!}</div>
  @if ($step === 'phone')
    <h1>{{ $t('Sign in to your account') }}</h1><p class="mut">{{ $t('See your cars, service history, bills and bookings.') }}</p>
    <form method="post" action="/login" style="margin-top:24px">@csrf
      <label for="ph">{{ $t('Your phone number') }}</label>
      <div class="ph"><span>+255</span><input id="ph" name="phone" inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="7XX XXX XXX" value="{{ old('phone') }}" required {{ $smsOn ? '' : 'disabled' }}></div>
      @error('phone')<div class="err">{{ $message }}</div>@enderror
      <p class="mut" style="font-size:13px">{{ $t('We send a 6-digit code by SMS to the number you gave us at the workshop.') }}</p>
      @unless ($smsOn)<div class="note">{{ $t('Sign-in by SMS code is being switched on. Until then, open the link we sent you by SMS or WhatsApp.') }}</div>@endunless
      <button class="btn btn-gold" {{ $smsOn ? '' : 'disabled style=opacity:.5;cursor:not-allowed' }}>{{ $t('Send me a code') }}{!! $I['arrow'] !!}</button>
    </form>
    <a class="alt" href="/book">{{ $t('Not registered yet?') }} {{ $t('New customer? Book a service and your account is made for you.') }}</a>
  @else
    <h1>{{ $t('Enter the code') }}</h1><p class="mut">{{ $t('If :phone is registered with us, a code is on its way by SMS. It works for 10 minutes.', ['phone' => $phone]) }}</p>
    <form method="post" action="/login/code" style="margin-top:24px">@csrf
      <label for="cd">{{ $t('6-digit code') }}</label>
      <input id="cd" class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required autofocus>
      @error('code')<div class="err">{{ $message }}</div>@enderror
      <button class="btn btn-gold">{{ $t('Sign me in') }}{!! $I['arrow'] !!}</button>
    </form>
    <form method="post" action="/login">@csrf<input type="hidden" name="phone" value="{{ $phone }}"><button class="alt" style="background:none;border:0;cursor:pointer;width:100%;font:inherit">{{ $t('Ask for a new code') }}</button></form>
    <a class="alt" href="/login?again=1">{{ $t('Use another number') }}</a>
  @endif
</div></div>
@endsection
