@extends('portal.layout')
@section('title', __('Sign in'))
@section('style')
.card{max-width:440px;margin:48px auto;padding:0 20px}
.card h1{font-size:34px;margin:0 0 8px}
.card p{color:var(--muted);margin:0 0 20px}
.row{display:flex;align-items:stretch;gap:0}
.row .pre{display:flex;align-items:center;padding:0 12px;border:1px solid #bdb7b7;border-right:0;border-radius:4px 0 0 4px;background:var(--soft);font-weight:600}
.row input{flex:1;min-width:0;border-radius:0 4px 4px 0}
form .btn{margin-top:16px}
@endsection
@section('body')
<div class="top"><div class="wrap bar">
  <a class="brand" href="{{ route('portal.login') }}"><img src="{{ asset('images/logo.png') }}" alt=""><b>{{ \App\Models\Setting::get('business_name') }}</b></a>
  <span class="lang">@include('portal.lang')</span>
</div></div>
<div class="card">
  @yield('form')
  @hasSection('form') @else
  <h1>{{ __('Your service history') }}</h1>
  <p>{{ __('Enter the phone number you gave us. We will send you a 6-digit code by SMS.') }}</p>
  <form method="post" action="{{ route('portal.send') }}">
    @csrf
    <label for="phone"><b>{{ __('Phone number') }}</b></label>
    <div class="row" style="margin-top:6px"><span class="pre">+255</span>
      <input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="7XX XXX XXX" value="{{ old('phone') }}" required></div>
    @error('phone')<p class="err">{{ $message }}</p>@enderror
    <button class="btn btn-dark btn-block" type="submit">{{ __('Send me a code') }}</button>
  </form>
  @endif
</div>
@endsection
