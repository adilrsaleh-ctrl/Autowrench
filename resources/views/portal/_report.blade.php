<form class="report" method="get" action="{{ route('portal.pdf', $h->vehicle) }}">
  <button class="btn btn-dark" type="submit">{{ __('Open printable report') }}</button>
  <label><input type="checkbox" name="hide_phones" value="1"> {{ __('Leave out my phone numbers') }}</label>
</form>
