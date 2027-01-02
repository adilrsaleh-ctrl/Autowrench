<?php

namespace App\Http\Controllers;

use App\Support\AwStore as St;
use App\Support\CarFrame;
use App\Support\PartFits;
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

    /** The new website is shown only to browsers that opened /preview, until the owner approves it. */
    public static function isPreview(Request $r): bool
    {
        return $r->cookie('aw_preview') === '1';
    }

    public function preview(Request $r)
    {
        cookie()->queue('aw_preview', '1', 60 * 24 * 60);
        return redirect('/');
    }

    public function previewOff(Request $r)
    {
        cookie()->queue(cookie()->forget('aw_preview'));
        return redirect('/');
    }

    /** Where to go after signing in: the page that asked for it (only pages of this site). */
    private function next(Request $r): string
    {
        $n = (string) $r->session()->pull('site_next', '/account');
        return preg_match('#^/(?!/)[A-Za-z0-9/_\-?=&.]*$#', $n) ? $n : '/account';
    }

    private function view(Request $r, string $name, array $more = [])
    {
        $lang = $this->lang($r);
        $pv = self::isPreview($r);
        if ($pv && view()->exists('site2.' . $name)) {
            $name = '../site2/' . $name;
        }
        $more['L'] = $pv ? 'site2.layout' : 'site.layout';
        $more['preview'] = $pv;
        $biz = self::biz();
        $more['waLink'] = fn (string $text = '') => $biz['wa'] ? 'https://wa.me/' . $biz['wa'] . ($text !== '' ? '?text=' . rawurlencode($text) : '') : '';
        $more['tzs'] = fn ($n) => 'TZS ' . number_format((float) $n);
        $more['dur'] = fn ($m) => $m >= 60 ? (intdiv((int) $m, 60) . ' ' . \App\Support\SiteText::t($lang, 'h') . ($m % 60 ? ' ' . ($m % 60) . ' ' . \App\Support\SiteText::t($lang, 'min') : '')) : ((int) $m . ' ' . \App\Support\SiteText::t($lang, 'min'));
        $res = response()->view(str_starts_with($name, '../site2/') ? 'site2.' . substr($name, 9) : 'site.' . $name, array_merge([
            'lang' => $lang, 'biz' => $biz, 'page' => str_replace('../site2/', '', $name), 'I' => \App\Support\SiteIcons::I, 't' => fn (string $en, array $v = []) => \App\Support\SiteText::t($lang, $en, $v),
            'cust' => $r->session()->get('aw_cust') ? St::get('customers', $r->session()->get('aw_cust')) : null,
            'smsOn' => Sms::on(),
        ], $more));
        return $res->header('X-Frame-Options', 'SAMEORIGIN')->header('Referrer-Policy', 'same-origin');
    }

    public function home(Request $r)
    {
        $svc = self::services();
        $top = [];
        // New website (preview): no minor/major service on the home page (Adil, 2027-01-02)
        $wants = $this->isPreview($r)
            ? ['Oil & oil filter change', 'Wheel balancing', 'Wheel alignment', 'Front brake pads replacement', 'Computer diagnostics scan', 'AC refrigerant gas refill', 'AC gas refill']
            : ['Minor service', 'Major service', 'Oil & oil filter change', 'Front brake pads replacement', 'Wheel alignment', 'AC gas refill'];
        foreach ($wants as $want) {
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
                if (!in_array($s, $top, true) && !($this->isPreview($r) && preg_match('/^(minor|major) service/i', $s['name']))) {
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
        if (self::isPreview($r)) {
            return $this->appPage($r, 'parts');
        }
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
        return redirect($this->next($r));
    }

    /* ---------------- new customers register themselves: details, then the SMS code, then their account ---------------- */

    /** Makes and their models, from the app's own car list (data.js + cars.js), with customer-made ones. */
    public static function carModels(): array
    {
        $files = [public_path('app/data.js'), public_path('app/cars.js')];
        $stamp = implode('-', array_map(fn ($f) => (int) @filemtime($f), $files));
        return Cache::remember('site-car-models:' . $stamp, 86400, function () use ($files) {
            $out = [];
            foreach ($files as $f) {
                preg_match_all('/"make":"((?:[^"\\\\]|\\\\.)*)","model":"((?:[^"\\\\]|\\\\.)*)"/', (string) @file_get_contents($f), $m, PREG_SET_ORDER);
                foreach ($m as [, $mk, $md]) {
                    $out[json_decode('"' . $mk . '"')][json_decode('"' . $md . '"')] = true;
                }
            }
            foreach (((St::get('settings', 'main') ?? [])['customVariants'] ?? []) as $v) {
                if (!empty($v['make']) && !empty($v['model'])) {
                    $out[$v['make']][$v['model']] = true;
                }
            }
            ksort($out, SORT_NATURAL | SORT_FLAG_CASE);
            return array_map(function ($ms) { $k = array_keys($ms); natcasesort($k); return array_values($k); }, $out);
        });
    }

    /** Each model's versions for the "Year and engine" box: [["id","1999–2005 · 1.3 petrol 2NZ-FE · NCP10"], ...], oldest first, plus grade names. */
    public static function carVersions(): array
    {
        $f = public_path('app/cars.js');
        return Cache::remember('site-car-versions:' . (int) @filemtime($f), 86400, function () use ($f) {
            $js = (string) @file_get_contents($f);
            $grab = function (string $key) use ($js) {
                $tag = 'window.AW_DATA.' . $key . '=';
                $at = strpos($js, $tag);
                if ($at === false) {
                    return [];
                }
                $at += strlen($tag);
                $end = strpos($js, ";\n", $at);
                return json_decode(substr($js, $at, ($end === false ? strlen(rtrim($js, ";\n ")) : $end) - $at), true) ?: [];
            };
            $out = [];
            $add = function (array $v) use (&$out) {
                if (!empty($v['hidden']) || empty($v['make']) || empty($v['model']) || empty($v['id'])) {
                    return;
                }
                $out[$v['make'] . '|' . $v['model']][] = ['id' => $v['id'], 'label' => self::versionLabel($v), 'y' => (int) substr((string) ($v['years'] ?? ''), 0, 4)];
            };
            array_map($add, $grab('variants'));
            array_map($add, ((St::get('settings', 'main') ?? [])['customVariants'] ?? []));
            foreach ($out as &$list) {
                usort($list, fn ($a, $b) => (($a['y'] ?: 9999) <=> ($b['y'] ?: 9999)) ?: strnatcasecmp($a['label'], $b['label']));
                $list = array_map(fn ($x) => [$x['id'], $x['label']], $list);
            }
            unset($list);
            return ['versions' => $out, 'grades' => $grab('grades')];
        });
    }

    /** "1999–2005 · 1.3 petrol 2NZ-FE · NCP10" (the same words as AW.vopt in biz.js). */
    public static function versionLabel(array $v): string
    {
        $y = (string) ($v['years'] ?? '');
        if (preg_match('/(\d{4})\s*[-–]\s*(\d{4})?/u', $y, $m)) {
            $y = !empty($m[2]) ? $m[1] . '–' . $m[2] : $m[1] . ' – now';
        }
        $chassis = trim(explode(' / ', (string) ($v['chassis'] ?? ''))[0]);
        $eng = trim((string) ($v['engine'] ?? ''));
        return implode(' · ', array_filter([$y, $eng, $chassis, (($v['drive'] ?? '') === '4WD' && !str_contains($eng, '4WD')) ? '4WD' : ''], fn ($x) => $x !== ''));
    }

    /** GET /cars/versions?make=&model= for the register form. */
    public function versions(Request $r)
    {
        $k = (string) $r->query('make') . '|' . (string) $r->query('model');
        $all = self::carVersions();
        return response()->json(['versions' => $all['versions'][$k] ?? [], 'grades' => $all['grades'][$k] ?? []])
            ->header('Cache-Control', 'public, max-age=3600');
    }

    /**
     * GET /api/parts-for?variant=ID or ?make=&model= (every version of that model), optional &type=.
     * Only the parts that fit that car, as customers may see them.
     */
    public function partsFor(Request $r)
    {
        $v = substr((string) $r->query('variant'), 0, 40);
        $ids = [];
        if ($v !== '' && $v !== 'none') {
            $ids = [$v];
        } else {
            $k = substr((string) $r->query('make'), 0, 60) . '|' . substr((string) $r->query('model'), 0, 80);
            $ids = array_map(fn ($x) => $x[0], self::carVersions()['versions'][$k] ?? []);
        }
        $res = $ids ? PartFits::forCar($ids, substr((string) $r->query('type'), 0, 80)) : ['parts' => [], 'fitN' => 0];
        return response()->json($res + ['versions' => count($ids)])->header('Cache-Control', 'no-store');
    }

    /** GET /cars/frame?n=NZE121-3123456 : which car versions a frame (chassis) number belongs to */
    public function frame(Request $r)
    {
        return response()->json(CarFrame::find(substr((string) $r->query('n'), 0, 40)));
    }

    public function register(Request $r)
    {
        if ($r->session()->get('aw_cust')) {
            return redirect('/account');
        }
        return $this->view($r, 'register', ['step' => 'form', 'cars' => self::carModels()]);
    }

    public function registerSend(Request $r)
    {
        $lang = $this->lang($r);
        $d = $r->validate([
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'phone' => ['required', 'string', 'max:20'],
            'make' => ['required', 'string', 'max:40'],
            'model' => ['required', 'string', 'max:60'],
            'year' => ['nullable', 'integer', 'min:1960', 'max:' . (date('Y') + 1)],
            'engine' => ['nullable', 'string', 'max:80'],
            'variantId' => ['nullable', 'string', 'max:40'],
            'grade' => ['nullable', 'string', 'max:40'],
            'frame' => ['nullable', 'string', 'max:30'],
            'plate' => ['required', 'string', 'min:3', 'max:20'],
            'email' => ['nullable', 'email', 'max:120'],
        ], [], ['name' => $this->t($r, 'Your name'), 'phone' => $this->t($r, 'Your phone number'), 'make' => $this->t($r, 'Make'), 'model' => $this->t($r, 'Model'), 'plate' => $this->t($r, 'Plate number')]);
        $phone = Phone::normalize($d['phone']);
        if (!Phone::valid($phone)) {
            return back()->withInput()->withErrors(['phone' => $this->t($r, 'Type the 9 digits after +255, for example 712 345 678.')]);
        }
        if (!$this->smsOnOrFail()) {
            return back()->withInput()->withErrors(['phone' => $this->t($r, 'Registering online is not open yet. Please call or WhatsApp us.')]);
        }
        $key = 'site-sms:' . Phone::digits9($phone);
        $keyIp = 'site-sms-ip:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 3) || RateLimiter::tooManyAttempts($keyIp, 20)) {
            $min = max(1, (int) ceil(max(RateLimiter::availableIn($key), RateLimiter::availableIn($keyIp)) / 60));
            return back()->withInput()->withErrors(['phone' => $this->t($r, 'Too many codes asked for. Try again in :min minutes.', ['min' => $min])]);
        }
        // Already a customer: just sign them in with a code, no second record.
        if ($this->findByPhone($phone)) {
            return $this->sendCode($r->merge(['phone' => $phone]));
        }
        RateLimiter::hit($key, 15 * 60);
        RateLimiter::hit($keyIp, 3600);
        // The version must belong to the chosen model; anything else is dropped ("Not sure").
        $vid = (string) ($d['variantId'] ?? '');
        $typed = $vid === 'none' ? trim((string) ($d['engine'] ?? '')) : '';
        if ($vid === 'none' || ($vid !== '' && !in_array($vid, array_column(self::carVersions()['versions'][$d['make'] . '|' . $d['model']] ?? [], 0), true))) {
            $vid = '';
        }
        $code = (string) random_int(100000, 999999);
        $reg = [
            'name' => trim($d['name']), 'phone' => $phone, 'email' => trim((string) ($d['email'] ?? '')), 'lang' => $lang,
            'car' => array_filter(['make' => $d['make'], 'model' => $d['model'], 'variantId' => $vid, 'grade' => trim((string) ($d['grade'] ?? '')), 'year' => isset($d['year']) ? (string) $d['year'] : '', 'notListed' => $typed, 'frame' => substr((string) preg_replace('/[^A-Z0-9-]/', '', strtoupper((string) ($d['frame'] ?? ''))), 0, 30), 'plate' => strtoupper(preg_replace('/\s+/', ' ', trim($d['plate'])))], fn ($v) => $v !== ''),
        ];
        Cache::put('site-reg:' . Phone::digits9($phone), ['reg' => $reg, 'hash' => Hash::make($code), 'tries' => 0], now()->addMinutes(self::CODE_MINUTES));
        Sms::send($phone, $lang === 'sw'
            ? "AutoWrench: namba yako ya kujisajili ni $code. Inaisha baada ya dakika " . self::CODE_MINUTES . '. Usimpe mtu yeyote.'
            : "AutoWrench: your registration code is $code. It expires in " . self::CODE_MINUTES . ' minutes. Do not share it.');
        $r->session()->put('site_reg_phone', $phone);
        return redirect('/register/code');
    }

    private function smsOnOrFail(): bool
    {
        return Sms::on() || config('services.sms.driver') === 'log';
    }

    public function registerCode(Request $r)
    {
        if (!$r->session()->has('site_reg_phone')) {
            return redirect('/register');
        }
        return $this->view($r, 'register', ['step' => 'code', 'phone' => $r->session()->get('site_reg_phone')]);
    }

    public function registerVerify(Request $r)
    {
        $r->validate(['code' => ['required', 'digits:6']]);
        $phone = (string) $r->session()->get('site_reg_phone');
        $ck = 'site-reg:' . Phone::digits9($phone);
        $row = $phone ? Cache::get($ck) : null;
        $fail = fn () => back()->withErrors(['code' => $this->t($r, 'That code is not right or has expired. Ask for a new code.')]);
        if (!$row || $row['tries'] >= self::MAX_TRIES) {
            return $fail();
        }
        if (!Hash::check((string) $r->input('code'), $row['hash'])) {
            $row['tries']++;
            Cache::put($ck, $row, now()->addMinutes(self::CODE_MINUTES));
            return $fail();
        }
        Cache::forget($ck);
        $reg = $row['reg'];
        $c = $this->findByPhone($reg['phone']);
        if (!$c) {
            $c = St::save('customers', [
                'id' => St::uid('cu'), 'name' => $reg['name'], 'phone' => $reg['phone'], 'email' => $reg['email'], 'cars' => [$reg['car']],
                'code' => strtoupper(substr(bin2hex(random_bytes(4)), 0, 6)), 'createdAt' => St::now(), 'source' => 'Website', 'selfRegistered' => true, 'lang' => $reg['lang'],
            ]);
            $plate = St::slug($reg['car']['plate'] ?? '');
            $other = null;
            foreach (St::all('customers') as $o) {
                if ($o['id'] !== $c['id'] && in_array($plate, array_map(fn ($x) => St::slug($x['plate'] ?? ''), $o['cars'] ?? []), true)) {
                    $other = $o;
                    break;
                }
            }
            $car = trim(($reg['car']['make'] ?? '') . ' ' . ($reg['car']['model'] ?? ''));
            St::save('notes', ['id' => St::uid('no'), 'title' => 'New customer registered online', 'text' => mb_substr($c['name'] . ' (' . $c['phone'] . ') registered on the website: ' . $car . ', ' . ($reg['car']['plate'] ?? '') . '.' . (!empty($reg['car']['notListed']) ? ' Their car version is not in the list. They typed: "' . $reg['car']['notListed'] . '". Add it in Car matching and pick it on their car.' : '') . ($other ? ' Note: this plate is also on ' . ($other['name'] ?? 'another customer') . '.' : ''), 0, 500), 'link' => '#/customers', 'at' => St::now(), 'read' => false]);
            self::welcome($c);
        }
        $r->session()->regenerate();
        $r->session()->forget(['site_reg_phone', 'site_phone', 'aw_me', 'aw_fundi']);
        $r->session()->put('aw_cust', $c['id']);
        return redirect($this->next($r));
    }

    /** The welcome SMS, in the owner's wording when set (Settings > Message wording). */
    public static function welcome(array $c): void
    {
        if (!Sms::on()) {
            return;
        }
        $biz = (St::get('settings', 'main') ?? [])['bizName'] ?? 'AutoWrench';
        $site = rtrim((string) config('app.url'), '/');
        $sw = ($c['lang'] ?? 'sw') === 'sw';
        $first = explode(' ', trim((string) $c['name']))[0];
        $text = \App\Support\SmsOutbox::tpl('welcome', $sw ? 'sw' : 'en', ['name' => $first, 'biz' => $biz, 'site' => $site])
            ?? ($sw ? "Habari $first, karibu $biz. Fuatilia gari lako, ona bili na weka miadi kwenye $site - ingia kwa namba yako ya simu."
                    : "Hello $first, welcome to $biz. Follow your car, see bills and book services at $site - sign in with your phone number.");
        try {
            \App\Support\SmsOutbox::queue($c['phone'], $text, ['event' => 'welcome', 'customer_id' => $c['id'], 'name' => $c['name'], 'ref_id' => $c['id'], 'quiet' => true]);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public function logout(Request $r)
    {
        $r->session()->forget(['aw_cust', 'site_phone']);
        $r->session()->regenerate();
        return redirect('/');
    }

    /** Booking: a signed-in customer books from their own page, with their cars already there. */
    public function book(Request $r)
    {
        if (self::isPreview($r)) {
            if (!$this->signedIn($r)) {
                $r->session()->put('site_next', '/book');
                return $this->view($r, 'needreg');
            }
            return $this->appPage($r, 'book');
        }
        if ($r->session()->get('aw_cust') && St::get('customers', $r->session()->get('aw_cust'))) {
            return redirect('/account');
        }
        return app(AppController::class)->page($r);
    }

    /** The signed-in customer's own area: the same screens as before, with only their records. */
    public function account(Request $r)
    {
        $c = ($id = $r->session()->get('aw_cust')) ? St::get('customers', $id) : null;
        if (!$c) {
            $r->session()->forget('aw_cust');
            return redirect('/login');
        }
        if (self::isPreview($r)) {
            return $this->appPage($r, 'account');
        }
        return app(AppController::class)->page($r, '#/portal/' . ($c['code'] ?? $c['id']));
    }

    private function signedIn(Request $r): ?array
    {
        $id = $r->session()->get('aw_cust');
        return $id ? St::get('customers', $id) : null;
    }

    /** A website page whose middle part is live (booking, my account, parts for my car), run by /app/site.js in the browser. */
    private function appPage(Request $r, string $mode)
    {
        $files = ['data.js', 'cars.js', 'supplier_winners.js', 'core.js', 'biz.js', 'shop.js', 'svchist.js', 'site.js'];
        $v = [];
        foreach ($files as $f) {
            $v[$f] = (int) @filemtime(public_path('app/' . $f));
        }
        if ($mode === 'parts' && !$this->signedIn($r)) {
            $r->session()->put('site_next', '/parts');
        }
        return $this->view($r, 'app', ['mode' => $mode, 'js' => $v, 'reserveDays' => AppController::reserveDays()]);
    }

    /** Links in messages: with SMS sign-in switched on they go to the sign-in page. */
    public function portalLink(Request $r, string $ref)
    {
        if ($r->session()->get('aw_cust')) {
            return redirect('/account');
        }
        if (Sms::on()) {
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
