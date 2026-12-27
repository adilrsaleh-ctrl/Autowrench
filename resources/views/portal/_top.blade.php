<div class="bar">
  <a class="brand" href="{{ route('portal.vehicles') }}"><img src="{{ asset('images/logo.png') }}" alt=""><b>{{ \App\Models\Setting::get('business_name') }}</b></a>
  <div class="who">
    <span class="lang">@include('portal.lang')</span>
    <span class="hide-sm">{{ __('Signed in as') }} <b>{{ $customer->name }}</b></span>
    <form method="post" action="{{ route('portal.logout') }}">@csrf<button class="btn btn-line" type="submit">{{ __('Sign out') }}</button></form>
  </div>
</div>
