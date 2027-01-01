@php
  $titles = ['book' => $t('Book a service'), 'account' => $t('My account'), 'parts' => $t('Parts for my car')];
  $leads = ['book' => $t('Choose your car, the services, then a free day and time.'), 'account' => $t('Your cars, service history, bills, bookings and reserved parts.'), 'parts' => $t('Choose your car to see the parts that fit, with the price and if it is in stock.')];
@endphp
@extends('site2.layout', ['title' => $titles[$mode] . ' · ' . $biz['name']])
@push('head')@if ($mode !== 'parts')<meta name="robots" content="noindex">@endif
<link rel="stylesheet" href="/app/site.css?v={{ (int) @filemtime(public_path('app/site.css')) }}">@endpush
@section('main')
<section class="sa-head"><div class="wrap">
  <span class="eyebrow">{{ $mode === 'account' && $cust ? $t('Hello, :name', ['name' => explode(' ', trim($cust['name'] ?? ''))[0]]) : 'AutoWrench' }}</span>
  <h1>{{ $titles[$mode] }}</h1>
  <p>{{ $leads[$mode] }}</p>
</div></section>
<section class="sa-body"><div class="wrap">
  <div id="sa" data-mode="{{ $mode }}" data-lang="{{ $lang }}" data-days="{{ $reserveDays }}" data-wa="{{ $biz['wa'] }}" data-signed="{{ $cust ? 1 : 0 }}"><div class="sa-load"><span></span>{{ $t('Loading…') }}</div></div>
  <noscript><p>{{ $t('Please switch on JavaScript to use this page.') }}</p></noscript>
</div></section>
<script>window.AW_SERVER=1;window.AW_SITE=1;</script>
@foreach ($js as $f => $ver)<script src="/app/{{ $f }}?v={{ $ver }}" charset="utf-8"></script>
@endforeach
@endsection
