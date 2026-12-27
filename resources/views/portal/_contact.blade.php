<div class="contact">
  <div><span class="label">{{ __('Customer') }}</span><b>{{ $customer->name }}</b></div>
  <div><span class="label">{{ __('Phone') }}</span><b>{{ $customer->phone }}</b></div>
  @if ($customer->phone_alt)<div><span class="label">{{ __('Alternative phone') }}</span><b>{{ $customer->phone_alt }}</b></div>@endif
  @if ($customer->email)<div><span class="label">{{ __('Email') }}</span><b>{{ $customer->email }}</b></div>@endif
</div>
