<?php

namespace App\Http\Controllers;

use App\Support\AwStore as St;
use App\Support\Phone;
use App\Support\Sms;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/** The public website for customers: home, services and prices, parts, contact, and the customer sign-in. */
class SiteController extends Controller
{
    public const CODE_MINUTES = 10;
    public const MAX_TRIES = 5;

    private function lang(Request $r): string
    {
        $l = $r->query('lang');
        if (in_array($l, ['en', 'sw'], true)) {
            cookie()->queue('aw_lang', $l, 60 * 24 * 365);
            return $l;
        }
        $c = $r->cookie('aw_lang');
        return in_array($c, ['en', 'sw'], true) ? $c : 'en';
    }

    /** Business details from the app's Settings, with safe defaults. */
    public static function biz(): array
    {
        $s = St::get('settings', 'main') ?? [];
        $phone = trim((string) ($s['phone'] ?? ''));
        $digits = $phone !== '' ? '255' . Phone::digits9($phone) : '';
        $msg = $s['msg'] ?? [];
        $wa = trim((string) ($msg['whatsapp'] ?? $s['whatsapp'] ?? ''));
        $waDigits = $wa !== '' ? '255' . Phone::digits9($wa) : $digits;
        return [
            'name' => $s['bizName'] ?? 'AutoWrench',
            'phone' => $phone,
            'tel' => $digits !== '' ? '+' . $digits : '',
            'wa' => strlen($waDigits) === 12 ? $waDigits : '',
            'email' => $s['email'] ?? '',
            'address' => $s['address'] ?? 'Dar es Salaam, Tanzania',
            'from' => (int) ($s['openFrom'] ?? 7),
            'to' => (int) ($s['openTo'] ?? 22),
            'bays' => count($s['bays'] ?? [1, 2, 3, 4]),
        ];
    }

    /** Services with prices: the built-in list plus the owner's changes in Settings. */
    public static function services(): array
    {
        $js = @file_get_contents(public_path('app/data.js')) ?: '';
        $data = json_decode(rtrim(trim(substr($js, strpos($js, '=') + 1)), ';'), true) ?: [];
        $m = [];
        $i = 0;
        foreach ($data['services'] ?? [] as [$cat, $list]) {
            foreach ($list as [$name, $price, $minutes]) {
                $id = 'sv' . ($i++);
                $m[$id] = ['id' => $id, 'name' => $name, 'cat' => $cat, 'price' => $price, 'minutes' => $minutes, 'online' => true];
            }
        }
        foreach (St::all('services') as $s) {
            $m[$s['id']] = array_merge($m[$s['id']] ?? ['online' => true], $s);
        }
        $out = [];
        foreach ($m as $s) {
            if (!empty($s['hidden']) || ($s['online'] ?? true) === false || empty($s['name'])) {
                continue;
            }
            $out[$s['cat'] ?? 'Other'][] = $s;
        }
        return $out;
    }

    public static function partGroups(): array
    {
        $js = @file_get_contents(public_path('app/data.js')) ?: '';
        $data = json_decode(rtrim(trim(substr($js, strpos($js, '=') + 1)), ';'), true) ?: [];
        return $data['groups'] ?? [];
    }

    private function view(Request $r, string $name, array $more = [])
    {
        $lang = $this->lang($r);
        $biz = self::biz();
        $more['waLink'] = fn (string $text = '') => $biz['wa'] ? 'https://wa.me/' . $biz['wa'] . ($text !== '' ? '?text=' . rawurlencode($text) : '') : '';
        $more['tzs'] = fn ($n) => 'TZS ' . number_format((float) $n);
        $more['dur'] = fn ($m) => $m >= 60 ? (intdiv((int) $m, 60) . ' ' . \App\Support\SiteText::t($lang, 'h') . ($m % 60 ? ' ' . ($m % 60) . ' ' . \App\Support\SiteText::t($lang, 'min') : '')) : ((int) $m . ' ' . \App\Support\SiteText::t($lang, 'min'));
        $res = response()->view('site.' . $name, array_merge([
            'lang' => $lang, 'biz' => $biz, 'page' => $name, 'I' => \App\Support\SiteIcons::I, 't' => fn (string $en, array $v = []) => \App\Support\SiteText::t($lang, $en, $v),
            'cust' => $r->session()->get('aw_cust') ? St::get('customers', $r->session()->get('aw_cust')) : null,
            'smsOn' => config('services.sms.driver') === 'beem',
        ], $more));
        return $res->header('X-Frame-Options', 'SAMEORIGIN')->header('Referrer-Policy', 'same-origin');
    }

    public function home(Request $r)
    {
        $svc = self::services();
        $top = [];
        foreach (['Minor service', 'Major service', 'Oil & oil filter change', 'Front brake pads replacement', 'Wheel alignment', 'AC gas refill'] as $want) {
            foreach ($svc as $list) {
                foreach ($list as $s) {
                    if (stripos($s['name'], $want) === 0 && count($top) < 6 && !in_array($s, $top, true)) {
                        $top[] = $s;
                        continue 3;
                    }
                }
            }
        }
        foreach ($svc as $list) {
            foreach ($list as $s) {
                if (count($top) >= 6) {
                    break 2;
                }
                if (!in_array($s, $top, true)) {
                    $top[] = $s;
                }
            }
        }
        return $this->view($r, 'home', ['top' => $top, 'cats' => array_keys($svc)]);
    }

    public function services_(Request $r)
    {
        return $this->view($r, 'services', ['svc' => self::services()]);
    }

    public function parts(Request $r)
    {
        return $this->view($r, 'parts', ['groups' => self::partGroups()]);
    }

    public function contact(Request $r)
    {
        return $this->view($r, 'contact');
    }

    /* ---------------- customer sign-in: phone number, then a 6-digit code by SMS ---------------- */

    public function login(Request $r)
    {
        if ($r->session()->get('aw_cust')) {
            return redirect('/account');
        }
        return $this->view($r, 'login', ['step' => 'phone']);
    }

    private function findByPhone(string $phone): ?array
    {
        $want = Phone::digits9($phone);
        if (strlen($want) !== 9) {
            return null;
        }
        foreach (St::all('customers') as $c) {
            if (empty($c['sample']) && Phone::digits9($c['phone'] ?? '') === $want) {
                return $c;
            }
        }
        return null;
    }

    public function sendCode(Request $r)
    {
        $r->validate(['phone' => ['required', 'string', 'max:20']]);
        $phone = Phone::normalize($r->input('phone'));
        $key = 'site-sms:' . Phone::digits9($phone);
        $keyIp = 'site-sms-ip:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 3) || RateLimiter::tooManyAttempts($keyIp, 20)) {
            $min = max(1, (int) ceil(max(RateLimiter::availableIn($key), RateLimiter::availableIn($keyIp)) / 60));
            return back()->withInput()->withErrors(['phone' => $this->t($r, 'Too many codes asked for. Try again in :min minutes.', ['min' => $min])]);
        }
        RateLimiter::hit($key, 15 * 60);
        RateLimiter::hit($keyIp, 3600);
        // The same answer whether or not the number is registered, so nobody can test numbers.
        $c = Phone::valid($phone) ? $this->findByPhone($phone) : null;
        if ($c) {
            $code = (string) random_int(100000, 999999);
            Cache::put('site-code:' . $c['id'], ['hash' => Hash::make($code), 'tries' => 0], now()->addMinutes(self::CODE_MINUTES));
            $sw = ($c['lang'] ?? 'sw') === 'sw';
            Sms::send($c['phone'], $sw
                ? "AutoWrench: namba yako ya kuingia ni $code. Inaisha baada ya dakika " . self::CODE_MINUTES . '. Usimpe mtu yeyote.'
                : "AutoWrench: your sign-in code is $code. It expires in " . self::CODE_MINUTES . ' minutes. Do not share it.');
        }
        $r->session()->put('site_phone', $phone);
        return redirect('/login/code');
    }

    public function showCode(Request $r)
    {
        if (!$r->session()->has('site_phone')) {
            return redirect('/login');
        }
        return $this->view($r, 'login', ['step' => 'code', 'phone' => $r->session()->get('site_phone')]);
    }

    public function verify(Request $r)
    {
        $r->validate(['code' => ['required', 'digits:6']]);
        $phone = (string) $r->session()->get('site_phone');
        $c = $phone ? $this->findByPhone($phone) : null;
        $row = $c ? Cache::get('site-code:' . $c['id']) : null;
        $fail = fn () => back()->withErrors(['code' => $this->t($r, 'That code is not right or has expired. Ask for a new code.')]);
        if (!$row || $row['tries'] >= self::MAX_TRIES) {
            return $fail();
        }
        if (!Hash::check((string) $r->input('code'), $row['hash'])) {
            $row['tries']++;
            Cache::put('site-code:' . $c['id'], $row, now()->addMinutes(self::CODE_MINUTES));
            return $fail();
        }
        Cache::forget('site-code:' . $c['id']);
        $r->session()->regenerate();
        $r->session()->forget(['site_phone', 'aw_me', 'aw_fundi']);
        $r->session()->put('aw_cust', $c['id']);
        return redirect('/account');
    }

    public function logout(Request $r)
    {
        $r->session()->forget(['aw_cust', 'site_phone']);
        $r->session()->regenerate();
        return redirect('/');
    }

    /** The signed-in customer's own area: the same screens as before, with only their records. */
    public function account(Request $r)
    {
        $c = ($id = $r->session()->get('aw_cust')) ? St::get('customers', $id) : null;
        if (!$c) {
            $r->session()->forget('aw_cust');
            return redirect('/login');
        }
        return app(AppController::class)->page($r, '#/portal/' . ($c['code'] ?? $c['id']));
    }

    /** Links in messages: with SMS sign-in switched on they go to the sign-in page. */
    public function portalLink(Request $r, string $ref)
    {
        if ($r->session()->get('aw_cust')) {
            return redirect('/account');
        }
        if (config('services.sms.driver') === 'beem') {
            return redirect('/login');
        }
        return app(AppController::class)->page($r, '#/portal/' . $ref);
    }

    public function sitemap()
    {
        $base = rtrim(config('app.url'), '/');
        $urls = ['/', '/services', '/parts', '/contact', '/book'];
        $xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">';
        foreach ($urls as $u) {
            $xml .= '<url><loc>' . e($base . $u) . '</loc>'
                . '<xhtml:link rel="alternate" hreflang="sw" href="' . e($base . $u . '?lang=sw') . '"/>'
                . '<xhtml:link rel="alternate" hreflang="en" href="' . e($base . $u . '?lang=en') . '"/></url>';
        }
        return response($xml . '</urlset>')->header('Content-Type', 'application/xml');
    }

    public function robots()
    {
        $base = rtrim(config('app.url'), '/');
        return response("User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /account\nDisallow: /login\nDisallow: /r/\nDisallow: /portal/\nDisallow: /my\nDisallow: /backoffice\n\nSitemap: $base/sitemap.xml\n")
            ->header('Content-Type', 'text/plain');
    }

    private function t(Request $r, string $en, array $vars = []): string
    {
        return \App\Support\SiteText::t($this->lang($r), $en, $vars);
    }
}
