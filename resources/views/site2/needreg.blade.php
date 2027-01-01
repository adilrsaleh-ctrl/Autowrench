@extends('site2.layout', ['title' => $t('Book a service') . ' · ' . $biz['name']])
@push('head')<meta name="robots" content="noindex">
<style>
.nr{min-height:calc(100svh - 106px);display:grid;place-items:center;padding:60px 0;background:linear-gradient(90deg,rgba(11,11,12,.95),rgba(11,11,12,.8)),url(/img/site/night-1100.jpg) center/cover}
.nr .card{width:min(520px,100% - 40px);padding:38px 34px;background:#fff;color:#1A1915;border:0;text-align:center}
.nr .card:hover{transform:none}
.nr .ico{margin:0 auto 16px;background:#15130F;color:var(--gold2);width:56px;height:56px}
.nr h1{font-size:28px;margin-bottom:10px}
.nr p{color:#6B6456}
.nr ul{list-style:none;padding:0;margin:22px 0;text-align:left;display:grid;gap:10px}
.nr li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;color:#3A362D}
.nr li svg{width:18px;height:18px;color:#A67C0E;flex:none;margin-top:2px}
.nr .btn{width:100%;margin-top:10px}
.nr .alt{color:#1A1915;border-color:#D8CFB6}
</style>@endpush
@section('main')
<div class="nr"><div class="card">
  <div class="ico">{!! $I['cal'] !!}</div>
  <h1>{{ $t('Register first, then book') }}</h1>
  <p>{{ $t('Booking is for registered customers. It takes one minute with your phone number.') }}</p>
  <ul>
    <li>{!! $I['check'] !!}<span>{{ $t('Your car is saved, so booking next time is two taps.') }}</span></li>
    <li>{!! $I['check'] !!}<span>{{ $t('Follow your car in the workshop and approve extras from your phone.') }}</span></li>
    <li>{!! $I['check'] !!}<span>{{ $t('See every bill and your service history.') }}</span></li>
  </ul>
  <a class="btn btn-gold" href="/register">{!! $I['user'] !!}{{ $t('Register now') }}</a>
  <a class="btn btn-line alt" href="/login">{{ $t('I already have an account') }}</a>
  @if ($biz['wa'])<p style="margin-top:18px;font-size:13.5px">{{ $t('Or book by WhatsApp:') }} <a style="color:#A67C0E;font-weight:600" href="{{ $waLink($t('Hello AutoWrench, I want to book a service for my car: ')) }}" rel="noopener">WhatsApp</a></p>@endif
</div></div>
@endsection
