<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerLoginCode;
use App\Support\Phone;
use App\Support\Sms;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/** Customer sign-in: phone number, then a 6-digit code by SMS. */
class LoginController extends Controller
{
    public const CODE_MINUTES = 10;
    public const MAX_TRIES = 5;

    public function show()
    {
        return view('portal.login');
    }

    public function sendCode(Request $request)
    {
        $request->validate(['phone' => ['required', 'string', 'max:20']]);
        $phone = Phone::normalize($request->input('phone'));
        $key = 'portal-sms:' . Phone::digits9($phone);
        if (RateLimiter::tooManyAttempts($key, 3)) {
            return back()->withInput()->withErrors(['phone' => __('Too many codes asked for. Try again in :min minutes.', ['min' => ceil(RateLimiter::availableIn($key) / 60)])]);
        }
        RateLimiter::hit($key, 15 * 60);

        // The same answer whether or not the number is registered, so nobody can test numbers.
        $customer = Phone::valid($phone) ? Customer::where('phone', $phone)->first() : null;
        if ($customer) {
            $code = (string) random_int(100000, 999999);
            CustomerLoginCode::where('customer_id', $customer->id)->whereNull('used_at')->delete();
            CustomerLoginCode::create(['customer_id' => $customer->id, 'code_hash' => Hash::make($code), 'expires_at' => now()->addMinutes(self::CODE_MINUTES)]);
            Sms::send($customer->phone, __('Auto Wrench: your sign-in code is :code. It expires in :min minutes. Do not share it.', ['code' => $code, 'min' => self::CODE_MINUTES]));
        }
        $request->session()->put('portal.phone', $phone);

        return redirect()->route('portal.code');
    }

    public function showCode(Request $request)
    {
        if (! $request->session()->has('portal.phone')) {
            return redirect()->route('portal.login');
        }

        return view('portal.code', ['phone' => $request->session()->get('portal.phone')]);
    }

    public function verify(Request $request)
    {
        $request->validate(['code' => ['required', 'digits:6']]);
        $phone = (string) $request->session()->get('portal.phone');
        $customer = $phone ? Customer::where('phone', $phone)->first() : null;
        $row = $customer ? CustomerLoginCode::where('customer_id', $customer->id)->whereNull('used_at')->latest('id')->first() : null;

        $fail = fn () => back()->withErrors(['code' => __('That code is not right or has expired. Ask for a new code.')]);
        if (! $row || $row->expires_at->isPast() || $row->attempts >= self::MAX_TRIES) {
            return $fail();
        }
        if (! Hash::check($request->input('code'), $row->code_hash)) {
            $row->increment('attempts');

            return $fail();
        }
        $row->update(['used_at' => now()]);
        Auth::guard('customer')->login($customer);
        $request->session()->regenerate();
        $request->session()->forget('portal.phone');

        return redirect()->intended(route('portal.vehicles'));
    }

    public function logout(Request $request)
    {
        Auth::guard('customer')->logout();
        $request->session()->regenerateToken();
        $request->session()->migrate(true);

        return redirect()->route('portal.login');
    }
}
