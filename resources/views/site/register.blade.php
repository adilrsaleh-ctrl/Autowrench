@extends($L ?? 'site.layout', ['title' => $t('Register') . ' · ' . $biz['name']])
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
</style><style>
.auth .card.wide{width:min(560px,100% - 40px)}
.f{margin-top:16px}.f label{display:block;margin-bottom:6px}
.in,.sel{width:100%;min-width:0;box-sizing:border-box;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.16);border-radius:14px;color:#fff;font:500 16px Inter,sans-serif;padding:14px;outline:none}
.in:focus,.sel:focus{border-color:var(--gold2)}
.sel{appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,#F6C945 50%),linear-gradient(135deg,#F6C945 50%,transparent 50%);background-position:calc(100% - 20px) 50%,calc(100% - 14px) 50%;background-size:6px 6px;background-repeat:no-repeat;padding-right:38px;text-overflow:ellipsis}
.sel option{background:#151310;color:#fff}
.row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
@media(max-width:480px){.row2{grid-template-columns:minmax(0,1fr)}}
.opt{color:var(--mut);font-weight:400}
.plate{text-transform:uppercase;letter-spacing:1px;font-family:Saira,sans-serif}
.sec{margin-top:24px;font:600 12px Inter,sans-serif;letter-spacing:1.4px;color:var(--gold2);text-transform:uppercase}
</style>@endpush
@section('main')
<div class="auth"><div class="card {{ $step === 'form' ? 'wide' : '' }}">
  <div class="ico">{!! $I['user'] !!}</div>
  @if ($step === 'form')
    <h1>{{ $t('Register as a new customer') }}</h1><p class="mut">{{ $t('Add yourself and your car once. Then follow your car, see bills and book services from your phone.') }}</p>
    <form method="post" action="/register" style="margin-top:8px" novalidate>@csrf
      <div class="sec">{{ $t('About you') }}</div>
      <div class="f"><label for="nm">{{ $t('Your name') }}</label><input id="nm" class="in" name="name" maxlength="80" autocomplete="name" value="{{ old('name') }}" required>@error('name')<div class="err">{{ $message }}</div>@enderror</div>
      <div class="f"><label for="ph">{{ $t('Your phone number') }}</label><div class="ph" style="margin:0"><span>+255</span><input id="ph" name="phone" inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="7XX XXX XXX" value="{{ old('phone') }}" required></div>@error('phone')<div class="err">{{ $message }}</div>@enderror</div>
      <div class="f"><label for="em">{{ $t('Email') }} <span class="opt">({{ $t('optional') }})</span></label><input id="em" class="in" name="email" type="email" maxlength="120" autocomplete="email" value="{{ old('email') }}">@error('email')<div class="err">{{ $message }}</div>@enderror</div>
      <div class="sec">{{ $t('Your car') }}</div>
      <div class="row2">
        <div class="f"><label for="mk">{{ $t('Make') }}</label><select id="mk" class="sel" name="make" required><option value="">{{ $t('Choose') }}</option>@foreach (array_keys($cars) as $mk)<option @selected(old('make') === $mk)>{{ $mk }}</option>@endforeach</select>@error('make')<div class="err">{{ $message }}</div>@enderror</div>
        <div class="f"><label for="md">{{ $t('Model') }}</label><select id="md" class="sel" name="model" required data-old="{{ old('model') }}"><option value="">{{ $t('Choose the make first') }}</option></select>@error('model')<div class="err">{{ $message }}</div>@enderror</div>
      </div>
      <div class="row2">
        <div class="f"><label for="pl">{{ $t('Plate number') }}</label><input id="pl" class="in plate" name="plate" maxlength="20" placeholder="T 123 ABC" value="{{ old('plate') }}" required>@error('plate')<div class="err">{{ $message }}</div>@enderror</div>
        <div class="f"><label for="yr">{{ $t('Year') }} <span class="opt">({{ $t('optional') }})</span></label><input id="yr" class="in" name="year" inputmode="numeric" maxlength="4" placeholder="2012" value="{{ old('year') }}">@error('year')<div class="err">{{ $message }}</div>@enderror</div>
      </div>
      <div class="f"><label for="en">{{ $t('Engine') }} <span class="opt">({{ $t('optional') }})</span></label><input id="en" class="in" name="engine" maxlength="60" placeholder="1.5 1NZ-FE" value="{{ old('engine') }}"></div>
      <p class="mut" style="font-size:13px;margin-top:16px">{{ $t('We send a 6-digit code by SMS to check your number.') }}</p>
      @unless ($smsOn)<div class="note">{{ $t('Registering online is not open yet. Please call or WhatsApp us.') }}</div>@endunless
      <button class="btn btn-gold" {{ $smsOn ? '' : 'disabled style=opacity:.5;cursor:not-allowed' }}>{{ $t('Send me a code') }}{!! $I['arrow'] !!}</button>
    </form>
    <a class="alt" href="/login">{{ $t('Already a customer?') }} {{ $t('Sign in') }}</a>
    <script>
    (function(){var C=@json($cars, JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);var mk=document.getElementById('mk'),md=document.getElementById('md'),first=@json($t('Choose'));
    function fill(){var list=C[mk.value]||[],want=md.getAttribute('data-old')||md.value;md.textContent='';var o=document.createElement('option');o.value='';o.textContent=mk.value?first:@json($t('Choose the make first'));md.appendChild(o);list.forEach(function(m){var x=document.createElement('option');x.textContent=m;if(m===want)x.selected=true;md.appendChild(x);});md.setAttribute('data-old','');}
    mk.addEventListener('change',fill);fill();})();
    </script>
  @else
    <h1>{{ $t('Enter the code') }}</h1><p class="mut">{{ $t('We sent a code by SMS to :phone. It works for 10 minutes.', ['phone' => $phone]) }}</p>
    <form method="post" action="/register/code" style="margin-top:24px">@csrf
      <label for="cd">{{ $t('6-digit code') }}</label>
      <input id="cd" class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required autofocus>
      @error('code')<div class="err">{{ $message }}</div>@enderror
      <button class="btn btn-gold">{{ $t('Finish registering') }}{!! $I['arrow'] !!}</button>
    </form>
    <a class="alt" href="/register">{{ $t('Change my details') }}</a>
  @endif
</div></div>
@endsection
