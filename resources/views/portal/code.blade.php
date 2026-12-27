@extends('portal.login')
@section('title', __('Enter your code'))
@section('form')
  <h1>{{ __('Enter your code') }}</h1>
  <p>{{ __('If :phone is registered with us, a 6-digit code is on its way by SMS. It works for 10 minutes.', ['phone' => $phone]) }}</p>
  <form method="post" action="{{ route('portal.verify') }}">
    @csrf
    <label for="code"><b>{{ __('Code') }}</b></label>
    <input id="code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required style="display:block;width:100%;margin-top:6px;font-size:24px;letter-spacing:.3em" autofocus>
    @error('code')<p class="err">{{ $message }}</p>@enderror
    <button class="btn btn-dark btn-block" type="submit">{{ __('Sign in') }}</button>
  </form>
  <p style="margin-top:20px"><a href="{{ route('portal.login') }}">{{ __('Use another number or ask for a new code') }}</a></p>
@endsection
