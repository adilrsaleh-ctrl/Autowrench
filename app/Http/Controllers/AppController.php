<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AwStore as St;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * The server side of the AutoWrench app screens (public/app).
 * Staff sign in with their PIN; the server checks it, keeps who is signed in, and decides
 * what each request may read or change. Customers and fundis only ever get their own records.
 */
class AppController extends Controller
{
    /* ---------------- the page ---------------- */

    public function page(Request $r, string $force = '')
    {
        $path = trim($r->path(), '/');
        $hash = $force !== '' ? $force : match (true) {
            str_starts_with($path, 'portal/') => '#/portal/' . substr($path, 7),
            str_starts_with($path, 'r/') => '#/r/' . substr($path, 2),
            $path === 'book' => '#/book',
            $path === 'fundi/join' => '#/join',
            $path === 'fundi' => '#/mfundi',
            default => '',
        };
        $html = @file_get_contents(public_path('app/index.html'));
        abort_unless($html !== false, 404);
        // new file versions reach browsers at once, even though the files themselves are cached for a week
        $html = preg_replace_callback('/<script src="([a-z0-9_]+\.js)"/i', function ($m) {
            $t = @filemtime(public_path('app/' . $m[1])) ?: 0;
            return '<script src="' . $m[1] . '?v=' . $t . '"';
        }, $html);
        $top = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            . '<base href="/app/"><link rel="icon" href="/app/logo.png"><script>window.AW_SERVER=1' . ($hash !== '' ? ';if(' . ($force !== '' ? 'location.hash.indexOf(' . json_encode($force) . ')!==0' : '!location.hash') . ')history.replaceState(null,"",location.pathname+' . json_encode($hash) . ')' : '') . '</script>'
            . '<style>*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0}</style></head><body>';
        $html = stripos($html, '<html') === false ? $top . $html . '</body></html>' : preg_replace('/<head>/i', '<head><base href="/app/"><script>window.AW_SERVER=1</script>', $html, 1);
        return response($html)->header('Content-Type', 'text/html; charset=utf-8')
            ->header('Cache-Control', 'no-cache')->header('X-Frame-Options', 'SAMEORIGIN')->header('Referrer-Policy', 'same-origin');
    }

    /* ---------------- who is signed in ---------------- */

    private function me(Request $r): ?array
    {
        $me = $r->session()->get('aw_me');
        if (!$me) {
            return null;
        }
        if ($me['id'] !== 'owner') {
            $s = St::get('staff', $me['id']);
            if (!$s || ($s['active'] ?? true) === false) {
                $r->session()->forget('aw_me');
                return null;
            }
            $me['owner'] = ($s['role'] ?? '') === 'Owner';
            $me['role'] = $s['role'] ?? '';
        }
        return $me;
    }

    private function withPerms(array $me): array
    {
        if (!$me['owner']) {
            $me['perms'] = (St::get('staff', $me['id']) ?? [])['_perms'] ?? [];
        }
        return $me;
    }

    private function deny(string $msg = 'Not allowed', int $code = 403): JsonResponse
    {
        return response()->json(['error' => $msg], $code);
    }

    private function snapshotFor(Request $r): array
    {
        $me = $this->me($r);
        if ($me) {
            return St::staffSnapshotFor($this->withPerms($me));
        }
        $snap = St::publicSnapshot();
        if ($cid = $r->session()->get('aw_cust')) {
            if ($c = St::get('customers', $cid)) {
                foreach (St::customerBundle($c) as $col => $docs) {
                    $snap[$col] = array_merge($snap[$col] ?? [], $docs);
                }
            }
        }
        if ($fid = $r->session()->get('aw_fundi')) {
            if ($f = St::get('fundis', $fid)) {
                foreach (St::fundiBundle($f) as $col => $docs) {
                    $snap[$col] = array_merge($snap[$col] ?? [], $docs);
                }
            }
        }
        return $snap;
    }

    /** changes whenever new app files are put on the server, so open screens can reload themselves */
    private function appVersion(): int
    {
        $v = 0;
        foreach (glob(public_path('app/*.js')) ?: [] as $f) {
            $v = max($v, (int) @filemtime($f));
        }
        return $v;
    }

    public function boot(Request $r): JsonResponse
    {
        $me = $this->me($r);
        return response()->json([
            'v' => $this->appVersion(),
            'now' => St::now(),
            'me' => $me ? ['id' => $me['id'], 'owner' => (bool) $me['owner']] : null,
            'cust' => $r->session()->get('aw_cust'),
            'fundi' => $r->session()->get('aw_fundi'),
            'sms' => $me ? ['on' => \App\Support\Sms::on(), 'test' => (bool) config('services.sms.nextsms_test'), 'credit' => cache('sms-balance'), 'sender' => (string) config('services.sms.sender')] : null,
            'data' => $this->snapshotFor($r),
        ]);
    }

    /* ---------------- real SMS (NextSMS) ---------------- */

    private function canSend(Request $r): bool
    {
        $me = $this->me($r);
        if (!$me) {
            return false;
        }
        if ($me['owner']) {
            return true;
        }
        $s = St::get('staff', $me['id']) ?? [];
        return in_array('portal_send', $s['_perms'] ?? [], true);
    }

    private function smsRow(\App\Models\SmsMessage $m): array
    {
        return ['id' => $m->id, 'phone' => $m->phone, 'custId' => $m->customer_id, 'name' => $m->name, 'event' => $m->event, 'refId' => $m->ref_id,
            'text' => $m->body, 'parts' => $m->parts, 'unicode' => $m->unicode, 'status' => $m->status, 'error' => $m->error,
            'at' => $m->created_at?->getTimestampMs(), 'sendAt' => $m->send_after?->getTimestampMs(), 'sentAt' => $m->sent_at?->getTimestampMs(),
            'deliveredAt' => $m->delivered_at?->getTimestampMs(), 'by' => $m->created_by];
    }

    public function smsSend(Request $r): JsonResponse
    {
        if (!$this->canSend($r)) {
            return $this->deny('You are not allowed to send customer messages');
        }
        if (!\App\Support\Sms::on()) {
            return $this->deny('SMS sending is not switched on yet', 409);
        }
        $d = $r->validate(['phone' => 'required|string|max:20', 'text' => 'required|string|max:918', 'custId' => 'nullable|string|max:40',
            'name' => 'nullable|string|max:120', 'event' => 'nullable|string|max:30', 'refId' => 'nullable|string|max:60', 'sendAt' => 'nullable|integer']);
        if (strlen(\App\Support\Phone::digits9($d['phone'])) !== 9) {
            return $this->deny('That phone number is not complete', 422);
        }
        $me = $this->me($r);
        $at = !empty($d['sendAt']) ? \Carbon\Carbon::createFromTimestampMs($d['sendAt']) : null;
        $m = \App\Support\SmsOutbox::queue($d['phone'], $d['text'], ['customer_id' => $d['custId'] ?? null, 'name' => $d['name'] ?? null,
            'event' => $d['event'] ?? 'manual', 'ref_id' => $d['refId'] ?? null, 'send_after' => $at, 'by' => $me['id']]);
        return response()->json(['ok' => true, 'sms' => $this->smsRow($m)]);
    }

    public function smsLog(Request $r): JsonResponse
    {
        if (!$this->canSend($r)) {
            return $this->deny();
        }
        $q = \App\Models\SmsMessage::query()->orderByDesc('id');
        if ($c = $r->query('custId')) {
            $q->where('customer_id', $c);
        }
        if ($ref = $r->query('refId')) {
            $q->where('ref_id', $ref);
        }
        $rows = $q->limit(min(500, (int) $r->query('limit', 200)))->get()->map(fn ($m) => $this->smsRow($m));
        $month = \App\Models\SmsMessage::whereIn('status', ['sent', 'delivered'])->where('sent_at', '>=', now()->startOfMonth())->sum('parts');
        return response()->json(['rows' => $rows, 'month' => (int) $month, 'credit' => cache('sms-balance'), 'on' => \App\Support\Sms::on()]);
    }

    public function smsCancel(Request $r): JsonResponse
    {
        if (!$this->canSend($r)) {
            return $this->deny();
        }
        $m = \App\Models\SmsMessage::find((int) $r->input('id'));
        if (!$m || !in_array($m->status, ['scheduled', 'queued'], true)) {
            return $this->deny('This SMS can no longer be stopped', 409);
        }
        $m->update(['status' => 'cancelled']);
        return response()->json(['ok' => true, 'sms' => $this->smsRow($m)]);
    }

    public function sync(Request $r): JsonResponse
    {
        $me = $this->me($r);
        $since = (int) $r->query('since', 0);
        $now = St::now();
        if (!$me) {
            // signed-out screens refresh everything they may see (it is small)
            return response()->json(['v' => $this->appVersion(), 'now' => $now, 'me' => null, 'full' => $this->snapshotFor($r)]);
        }
        return response()->json(['v' => $this->appVersion(), 'now' => $now, 'me' => ['id' => $me['id'], 'owner' => (bool) $me['owner']]] + St::changesSince($since - 2000, $this->withPerms($me)));
    }

    /* ---------------- staff PIN sign-in ---------------- */

    public function login(Request $r): JsonResponse
    {
        $who = (string) $r->input('who');
        $pin = (string) $r->input('pin');
        $keyWho = 'aw-pin:' . $who;
        $keyIp = 'aw-pin-ip:' . $r->ip();
        if (RateLimiter::tooManyAttempts($keyWho, 5) || RateLimiter::tooManyAttempts($keyIp, 20)) {
            return response()->json(['error' => 'locked', 'wait' => max(RateLimiter::availableIn($keyWho), RateLimiter::availableIn($keyIp))], 429);
        }
        $ok = false;
        if (preg_match('/^\d{4}$/', $pin)) {
            if ($who === 'owner') {
                $st = St::get('settings', 'main');
                $ok = $st && !empty($st['ownerPinHash']) && hash_equals($st['ownerPinHash'], St::pinHash('staff', $pin));
            } elseif (St::validId($who) && ($s = St::get('staff', $who))) {
                $ok = ($s['active'] ?? true) !== false && !empty($s['pinHash']) && hash_equals($s['pinHash'], St::pinHash('staff', $pin));
            }
        }
        if (!$ok) {
            RateLimiter::hit($keyWho, 900);
            RateLimiter::hit($keyIp, 900);
            return response()->json(['error' => 'wrong', 'left' => max(0, 5 - RateLimiter::attempts($keyWho))], 422);
        }
        RateLimiter::clear($keyWho);
        $r->session()->regenerate();
        $r->session()->forget(['aw_cust', 'aw_fundi']);
        $r->session()->put('aw_me', ['id' => $who, 'owner' => $who === 'owner', 'role' => $who === 'owner' ? 'Owner' : '']);
        return $this->boot($r);
    }

    public function logout(Request $r): JsonResponse
    {
        $r->session()->forget(['aw_me', 'aw_cust', 'aw_fundi']);
        $r->session()->regenerate();
        return response()->json(['ok' => true]);
    }

    /**
     * First set-up of the owner PIN, and "forgot my PIN": proven with the owner phone and password
     * (made on the server with `php artisan aw:owner`).
     */
    public function ownerPin(Request $r): JsonResponse
    {
        $key = 'aw-ownerpin:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json(['error' => 'locked', 'wait' => RateLimiter::availableIn($key)], 429);
        }
        $phone = \App\Support\Phone::normalize((string) $r->input('phone'));
        $user = User::where('phone', $phone)->where('role', 'Owner')->first();
        if (!$user || !Hash::check((string) $r->input('password'), $user->password)) {
            RateLimiter::hit($key, 900);
            return response()->json(['error' => 'wrong'], 422);
        }
        $pin = (string) $r->input('pin');
        if (!preg_match('/^\d{4}$/', $pin) || in_array($pin, ['1234', '0000', '1111', '1357', '5555', '4444'], true)) {
            return response()->json(['error' => 'weak'], 422);
        }
        if ($this->staffPinTaken($pin, 'owner')) {
            return response()->json(['error' => 'taken'], 422);
        }
        RateLimiter::clear($key);
        $st = St::get('settings', 'main') ?? ['id' => 'main'];
        $st['ownerPinHash'] = St::pinHash('staff', $pin);
        unset($st['ownerPin']);
        St::save('settings', $st);
        $r->session()->regenerate();
        $r->session()->put('aw_me', ['id' => 'owner', 'owner' => true, 'role' => 'Owner']);
        return $this->boot($r);
    }

    private function staffPinTaken(string $pin, string $exceptId): bool
    {
        $h = St::pinHash('staff', $pin);
        if ($exceptId !== 'owner') {
            $st = St::get('settings', 'main');
            if ($st && ($st['ownerPinHash'] ?? '') === $h) {
                return true;
            }
        }
        foreach (St::all('staff') as $id => $s) {
            if ($id !== $exceptId && ($s['pinHash'] ?? '') === $h) {
                return true;
            }
        }
        return false;
    }

    private function fundiPinTaken(string $pin, string $exceptId): bool
    {
        $h = St::pinHash('fundi', $pin);
        foreach (St::all('fundis') as $id => $f) {
            if ($id !== $exceptId && ($f['pinHash'] ?? '') === $h) {
                return true;
            }
        }
        return false;
    }

    /** A manager or owner approves something at the till with their PIN. */
    public function checkPin(Request $r): JsonResponse
    {
        if (!$this->me($r)) {
            return $this->deny('Sign in first', 401);
        }
        $key = 'aw-approve:' . $r->session()->getId();
        if (RateLimiter::tooManyAttempts($key, 8)) {
            return response()->json(['error' => 'locked'], 429);
        }
        $pin = (string) $r->input('pin');
        $perm = (string) $r->input('perm');
        $kind = (string) $r->input('kind', 'staff');
        if ($kind === 'fundi') {
            $f = St::get('fundis', (string) $r->input('id'));
            if ($f && !empty($f['pinHash']) && hash_equals($f['pinHash'], St::pinHash('fundi', $pin))) {
                return response()->json(['ok' => true, 'id' => $f['id']]);
            }
            RateLimiter::hit($key, 900);
            return response()->json(['ok' => false]);
        }
        $h = St::pinHash('staff', $pin);
        $st = St::get('settings', 'main');
        if ($st && ($st['ownerPinHash'] ?? '') === $h) {
            return response()->json(['ok' => true, 'id' => 'owner', 'name' => $st['ownerName'] ?? 'Owner']);
        }
        foreach (St::all('staff') as $id => $s) {
            if (($s['active'] ?? true) !== false && ($s['pinHash'] ?? '') === $h) {
                $perms = $s['_perms'] ?? [];
                if (($s['role'] ?? '') === 'Owner' || $perm === '' || in_array($perm, $perms, true)) {
                    return response()->json(['ok' => true, 'id' => $id, 'name' => $s['name'] ?? '']);
                }
            }
        }
        RateLimiter::hit($key, 900);
        return response()->json(['ok' => false]);
    }

    /* ---------------- saving ---------------- */

    public function put(Request $r): JsonResponse
    {
        $c = (string) $r->input('c');
        $doc = $r->input('doc');
        if (!St::validCol($c) || !is_array($doc) || !St::validId((string) ($doc['id'] ?? ''))) {
            return $this->deny('Bad record', 422);
        }
        if (strlen(json_encode($doc)) > 12 * 1024 * 1024) {
            return $this->deny('This record is too big', 413);
        }
        $me = $this->me($r);
        if (!$me) {
            return $this->publicPut($r, $c, $doc);
        }
        if (in_array($c, St::OWNER_ONLY, true) && !$me['owner']) {
            return $this->deny('Only an owner can change this');
        }
        $old = St::get($c, $doc['id']);
        // fields this person was never sent are kept as they are, not wiped
        if ($old && !$me['owner']) {
            $hidden = St::forStaff($c, $old, $this->withPerms($me));
            foreach (array_diff_key($old, $hidden ?? []) as $k => $v) {
                $doc[$k] = $v;
            }
        }
        $res = $this->withPins($c, $doc, $old);
        if (isset($res['error'])) {
            return response()->json($res, 422);
        }
        $saved = St::save($c, $res);
        return response()->json(['ok' => true, 'doc' => St::clean($c, $saved), 'now' => St::now()]);
    }

    /** Turn a typed PIN into its hash, keep the old hash when the PIN box was left empty. */
    private function withPins(string $c, array $doc, ?array $old): array
    {
        unset($doc['pinHash'], $doc['ownerPinHash'], $doc['hasPin'], $doc['ownerPinSet']);
        if ($c === 'settings') {
            $pin = (string) ($doc['ownerPin'] ?? '');
            unset($doc['ownerPin']);
            if ($old && !empty($old['ownerPinHash'])) {
                $doc['ownerPinHash'] = $old['ownerPinHash'];
            }
            if ($pin !== '' && $doc['id'] === 'main') {
                if (!preg_match('/^\d{4}$/', $pin)) {
                    return ['error' => 'pin_format'];
                }
                if ($this->staffPinTaken($pin, 'owner')) {
                    return ['error' => 'pin_taken'];
                }
                $doc['ownerPinHash'] = St::pinHash('staff', $pin);
            }
            return $doc;
        }
        if ($c === 'staff' || $c === 'fundis') {
            $pin = (string) ($doc['pin'] ?? '');
            unset($doc['pin']);
            if ($old && !empty($old['pinHash'])) {
                $doc['pinHash'] = $old['pinHash'];
            }
            // sample records never get a working PIN
            if ($pin !== '' && empty($doc['sample'])) {
                if (!preg_match('/^\d{4}$/', $pin)) {
                    return ['error' => 'pin_format'];
                }
                $taken = $c === 'staff' ? $this->staffPinTaken($pin, $doc['id']) : $this->fundiPinTaken($pin, $doc['id']);
                if ($taken) {
                    return ['error' => 'pin_taken'];
                }
                $doc['pinHash'] = St::pinHash($c === 'staff' ? 'staff' : 'fundi', $pin);
            }
        }
        return $doc;
    }

    public function del(Request $r): JsonResponse
    {
        $me = $this->me($r);
        $c = (string) $r->input('c');
        $id = (string) $r->input('id');
        if (!$me) {
            return $this->deny('Sign in first', 401);
        }
        if (!St::validCol($c) || !St::validId($id)) {
            return $this->deny('Bad record', 422);
        }
        if (in_array($c, St::OWNER_ONLY, true) && !$me['owner']) {
            return $this->deny('Only an owner can change this');
        }
        St::delete($c, $id);
        return response()->json(['ok' => true]);
    }

    /**
     * What someone who is not signed in may save:
     * - the first business settings (once, when there are none yet),
     * - notes for the owner (new only),
     * - from an open customer portal: answers to an estimate on their own job, and their own car list / language.
     */
    private function publicPut(Request $r, string $c, array $doc): JsonResponse
    {
        $id = (string) $doc['id'];
        $old = St::get($c, $id);
        if ($c === 'settings' && $id === 'main' && !$old) {
            unset($doc['ownerPin'], $doc['ownerPinHash']);
            St::save('settings', $doc);
            return response()->json(['ok' => true, 'doc' => St::clean('settings', $doc)]);
        }
        if ($c === 'notes' && !$old) {
            $key = 'aw-pubnote:' . $r->ip();
            if (RateLimiter::tooManyAttempts($key, 30)) {
                return $this->deny('Too many', 429);
            }
            RateLimiter::hit($key, 3600);
            $doc = array_intersect_key($doc, array_flip(['id', 'title', 'text', 'link', 'at', 'read']));
            $doc['at'] = St::now();
            $doc['read'] = false;
            $doc['text'] = mb_substr((string) ($doc['text'] ?? ''), 0, 500);
            $doc['title'] = mb_substr((string) ($doc['title'] ?? ''), 0, 60);
            St::save('notes', $doc);
            return response()->json(['ok' => true, 'doc' => $doc]);
        }
        $cid = $r->session()->get('aw_cust');
        if ($cid && $c === 'jobs' && $old && ($old['custId'] ?? '') === $cid) {
            // only the customer's approve / decline answers are taken
            $lines = $old['lines'] ?? [];
            foreach (($doc['lines'] ?? []) as $i => $l) {
                if (isset($lines[$i]) && array_key_exists('approved', $l) && ($lines[$i]['approved'] ?? null) === null) {
                    $lines[$i]['approved'] = (bool) $l['approved'];
                }
            }
            $old['lines'] = $lines;
            if (($old['status'] ?? '') === 'Waiting approval' && ($doc['status'] ?? '') === 'Working') {
                $all = true;
                foreach ($lines as $l) {
                    if (!array_key_exists('approved', $l) || $l['approved'] === null) {
                        $all = false;
                    }
                }
                if ($all) {
                    $old['status'] = 'Working';
                }
            }
            $saved = St::save('jobs', $old);
            return response()->json(['ok' => true, 'doc' => St::customerJob($saved)]);
        }
        if ($cid && $c === 'customers' && $old && $id === $cid) {
            foreach (['cars', 'lang', 'email'] as $k) {
                if (array_key_exists($k, $doc)) {
                    $old[$k] = $doc[$k];
                }
            }
            $saved = St::save('customers', $old);
            return response()->json(['ok' => true, 'doc' => St::clean('customers', $saved)]);
        }
        return $this->deny('Sign in first', 401);
    }

    /* ---------------- customer portal ---------------- */

    private function findCustomer(string $ref): ?array
    {
        if ($ref === '') {
            return null;
        }
        if (St::validId($ref) && ($c = St::get('customers', $ref))) {
            return $c;
        }
        foreach (St::all('customers') as $c) {
            if (($c['code'] ?? '') !== '' && strtoupper($c['code']) === strtoupper($ref)) {
                return $c;
            }
        }
        return null;
    }

    /** Before the check: only the first name, so the page can say hello. */
    public function portalHello(Request $r, string $ref): JsonResponse
    {
        $key = 'aw-hello:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 60)) {
            return $this->deny('Too many', 429);
        }
        RateLimiter::hit($key, 3600);
        $c = $this->findCustomer($ref);
        if (!$c) {
            return response()->json(['found' => false]);
        }
        $first = explode(' ', trim($c['name'] ?? ''))[0];
        return response()->json(['found' => true, 'id' => $c['id'], 'code' => $c['code'] ?? '', 'name' => $first, 'lang' => $c['lang'] ?? 'sw']);
    }

    /** The last 4 digits of the customer's phone open their portal (5 tries, then 10 minutes wait). */
    public function portalOpen(Request $r): JsonResponse
    {
        $c = $this->findCustomer((string) $r->input('ref'));
        if (!$c) {
            return $this->deny('Not found', 404);
        }
        $key = 'aw-gate:' . $c['id'];
        $keyIp = 'aw-gate-ip:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 5) || RateLimiter::tooManyAttempts($keyIp, 30)) {
            return response()->json(['error' => 'locked'], 429);
        }
        $want = substr(preg_replace('/\D/', '', (string) ($c['phone'] ?? '')), -4);
        $got = (string) $r->input('last4');
        if (strlen($want) !== 4 || !hash_equals($want, $got)) {
            RateLimiter::hit($key, 600);
            RateLimiter::hit($keyIp, 3600);
            return response()->json(['error' => 'wrong'], 422);
        }
        RateLimiter::clear($key);
        $r->session()->put('aw_cust', $c['id']);
        return response()->json(['ok' => true, 'data' => St::customerBundle($c)]);
    }

    /** An online booking: finds or adds the customer, saves the booking and tells the owner. */
    public function book(Request $r): JsonResponse
    {
        $key = 'aw-book:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 10)) {
            return $this->deny('Too many bookings from here. Call us instead.', 429);
        }
        $d = $r->validate([
            'name' => 'nullable|string|max:80', 'phone' => 'nullable|string|max:20', 'plate' => 'nullable|string|max:20',
            'car' => 'array', 'booking' => 'required|array', 'notes' => 'array', 'lang' => 'nullable|string|max:2',
        ]);
        $cid = $r->session()->get('aw_cust');
        $car = array_intersect_key($d['car'] ?? [], array_flip(['make', 'model', 'variantId', 'year', 'plate', 'colour']));
        if ($cid) {
            $cust = St::get('customers', $cid);
        } else {
            $plate = strtoupper(trim((string) ($d['plate'] ?? '')));
            $pk = St::phoneKey((string) ($d['phone'] ?? ''));
            if (strlen($pk) !== 9 || $plate === '' || trim((string) $d['name']) === '') {
                return $this->deny('Name, phone and plate are needed', 422);
            }
            $car['plate'] = $plate;
            $cust = null;
            foreach (St::all('customers') as $c) {
                $plates = array_map(fn ($x) => St::slug($x['plate'] ?? ''), $c['cars'] ?? []);
                if (in_array(St::slug($plate), $plates, true) || St::phoneKey((string) ($c['phone'] ?? '')) === $pk) {
                    $cust = $c;
                    break;
                }
            }
            if (!$cust) {
                $cust = St::save('customers', [
                    'id' => St::uid('cu'), 'name' => trim($d['name']), 'phone' => '+255 ' . substr($pk, 0, 3) . ' ' . substr($pk, 3, 3) . ' ' . substr($pk, 6, 3),
                    'email' => '', 'cars' => [$car], 'code' => strtoupper(substr(bin2hex(random_bytes(4)), 0, 6)), 'createdAt' => St::now(), 'source' => 'Online', 'lang' => $d['lang'] ?? 'sw',
                ]);
                SiteController::welcome($cust);
            } elseif (!in_array(St::slug($plate), array_map(fn ($x) => St::slug($x['plate'] ?? ''), $cust['cars'] ?? []), true)) {
                $cust['cars'] = array_merge($cust['cars'] ?? [], [$car]);
                $cust = St::save('customers', $cust);
            }
        }
        if (!$cust) {
            return $this->deny('Not found', 404);
        }
        $b = array_intersect_key($d['booking'], array_flip(['plate', 'vehicle', 'variantId', 'svcIds', 'parts', 'minutes', 'date', 'start', 'bay', 'tech', 'note']));
        if (isset($b['note'])) {
            $b['note'] = mb_substr(trim((string) $b['note']), 0, 300);
        }
        $b = array_merge($b, ['id' => St::uid('bo'), 'custId' => $cust['id'], 'name' => $cust['name'], 'phone' => $cust['phone'], 'status' => 'Requested', 'source' => 'Online', 'createdAt' => St::now()]);
        if (!$cid) {
            $b['plate'] = $car['plate'];
        }
        St::save('bookings', $b);
        foreach (array_slice($d['notes'] ?? [], 0, 12) as $n) {
            if (is_array($n)) {
                St::save('notes', ['id' => St::uid('no'), 'title' => mb_substr((string) ($n['title'] ?? 'Booking'), 0, 60), 'text' => mb_substr((string) ($n['text'] ?? ''), 0, 500), 'link' => (string) ($n['link'] ?? '#/bookings'), 'at' => St::now(), 'read' => false]);
            }
        }
        RateLimiter::hit($key, 3600);
        return response()->json(['ok' => true, 'booking' => $b]);
    }

    /* ---------------- parts reserved online: kept aside a few days, paid at the shop ---------------- */

    public static function reserveDays(): int
    {
        $s = St::get('settings', 'main') ?? [];
        return max(1, min(14, (int) (($s['shop'] ?? [])['reserveDays'] ?? 3)));
    }

    /** A signed-in customer keeps a part that is in stock. The price and stock are checked here, never taken from the browser. */
    public function reserve(Request $r): JsonResponse
    {
        $cid = $r->session()->get('aw_cust');
        $c = $cid ? St::get('customers', $cid) : null;
        if (!$c) {
            return $this->deny('Sign in first', 401);
        }
        $d = $r->validate(['partId' => 'required|string|max:80', 'qty' => 'nullable|integer|min:1|max:10', 'plate' => 'nullable|string|max:20', 'vehicle' => 'nullable|string|max:120']);
        $key = 'aw-reserve:' . $cid;
        if (RateLimiter::tooManyAttempts($key, 20)) {
            return $this->deny('Too many reservations today. Please call us.', 429);
        }
        $p = St::validId($d['partId']) ? St::get('parts', $d['partId']) : null;
        if (!$p || !empty($p['hidden'])) {
            return $this->deny('This part is not available', 404);
        }
        $qty = (int) ($d['qty'] ?? 1);
        $mine = 0;
        foreach (St::all('reserves') as $x) {
            if (($x['custId'] ?? '') === $cid && St::reserveActive($x)) {
                $mine++;
                if (($x['partId'] ?? '') === $p['id']) {
                    return response()->json(['ok' => true, 'reserve' => $x, 'again' => true]);
                }
            }
        }
        if ($mine >= 10) {
            return $this->deny('You already have 10 parts kept for you. Collect them first.', 422);
        }
        $free = (float) ($p['qty'] ?? 0) - (St::reservedQty()[$p['id']] ?? 0);
        $price = (float) ($p['price'] ?? 0);
        if ($free < $qty) {
            return $this->deny('Sorry, this part is not in stock any more', 409);
        }
        if ($price <= 0) {
            return $this->deny('Ask us for the price of this part', 422);
        }
        $days = self::reserveDays();
        $x = St::save('reserves', [
            'id' => St::uid('rs'), 'custId' => $cid, 'name' => $c['name'] ?? '', 'phone' => $c['phone'] ?? '',
            'partId' => $p['id'], 'number' => $p['number'] ?? '', 'type' => $p['type'] ?? '', 'brand' => $p['brand'] ?? '',
            'qty' => $qty, 'price' => $price, 'total' => $price * $qty, 'plate' => strtoupper(trim((string) ($d['plate'] ?? ''))), 'vehicle' => mb_substr((string) ($d['vehicle'] ?? ''), 0, 120),
            'status' => 'Reserved', 'at' => St::now(), 'until' => St::now() + $days * 86400000, 'days' => $days, 'source' => 'Website',
        ]);
        St::save('notes', ['id' => St::uid('no'), 'title' => 'Part reserved online', 'text' => mb_substr(($c['name'] ?? '') . ' (' . ($c['phone'] ?? '') . ') reserved ' . $qty . ' x ' . trim(($p['type'] ?? '') . ' ' . ($p['number'] ?? '')) . ' (TZS ' . number_format($price * $qty) . '). Keep it aside until ' . date('D j M', (int) ($x['until'] / 1000)) . '. They pay at the shop.', 0, 500), 'link' => '#/orders', 'at' => St::now(), 'read' => false]);
        RateLimiter::hit($key, 86400);
        return response()->json(['ok' => true, 'reserve' => $x]);
    }

    /** The customer no longer needs a part they reserved. */
    public function reserveCancel(Request $r): JsonResponse
    {
        $cid = $r->session()->get('aw_cust');
        $x = St::validId((string) $r->input('id')) ? St::get('reserves', (string) $r->input('id')) : null;
        if (!$cid || !$x || ($x['custId'] ?? '') !== $cid) {
            return $this->deny('Not found', 404);
        }
        if (($x['status'] ?? '') === 'Reserved') {
            $x['status'] = 'Cancelled';
            $x['cancelledAt'] = St::now();
            $x['cancelledBy'] = 'customer';
            $x = St::save('reserves', $x);
            St::save('notes', ['id' => St::uid('no'), 'title' => 'Reservation cancelled', 'text' => mb_substr(($x['name'] ?? '') . ' no longer needs ' . trim(($x['type'] ?? '') . ' ' . ($x['number'] ?? '')) . '. It can go back on the shelf.', 0, 500), 'link' => '#/orders', 'at' => St::now(), 'read' => false]);
        }
        return response()->json(['ok' => true, 'reserve' => $x]);
    }

    /* ---------------- report links (#/r/<token>) ---------------- */

    public function link(Request $r, string $token): JsonResponse
    {
        $key = 'aw-link:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 60)) {
            return $this->deny('Too many', 429);
        }
        RateLimiter::hit($key, 3600);
        foreach (St::all('links') as $l) {
            if (($l['token'] ?? '') !== '' && hash_equals((string) $l['token'], $token)) {
                $out = ['links' => [$l['id'] => $l], 'jobs' => [], 'customers' => [], 'invoices' => []];
                if ($j = St::get('jobs', (string) ($l['jobId'] ?? ''))) {
                    $out['jobs'][$j['id']] = St::customerJob($j);
                    if (!empty($j['invoiceId']) && ($i = St::get('invoices', $j['invoiceId']))) {
                        $out['invoices'][$i['id']] = St::customerInvoice($i);
                    }
                }
                if (!empty($l['custId']) && ($c = St::get('customers', $l['custId']))) {
                    $out['customers'][$c['id']] = ['id' => $c['id'], 'name' => $c['name'] ?? '', 'lang' => $c['lang'] ?? 'sw'];
                }
                return response()->json(['ok' => true, 'data' => $out]);
            }
        }
        return response()->json(['ok' => false]);
    }

    /* ---------------- fundi pages ---------------- */

    public function fundiJoin(Request $r): JsonResponse
    {
        $key = 'aw-join:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return $this->deny('Too many', 429);
        }
        $d = $r->validate(['name' => 'required|string|max:80', 'phone' => 'required|string|max:20', 'garage' => 'required|string|max:80', 'pin' => 'required|digits:4', 'lang' => 'nullable|string|max:2', 'code' => 'nullable|string|max:20']);
        $pk = St::phoneKey($d['phone']);
        if (strlen($pk) !== 9) {
            return response()->json(['error' => 'phone'], 422);
        }
        foreach (St::all('fundis') as $f) {
            if (St::phoneKey((string) ($f['phone'] ?? '')) === $pk) {
                return response()->json(['error' => 'exists'], 422);
            }
        }
        if ($this->fundiPinTaken($d['pin'], '')) {
            return response()->json(['error' => 'taken'], 422);
        }
        RateLimiter::hit($key, 3600);
        $n = 1000;
        foreach (St::all('fundis') as $f) {
            if (preg_match('/^FD(\d+)$/', (string) ($f['code'] ?? ''), $m)) {
                $n = max($n, (int) $m[1]);
            }
        }
        $f = St::save('fundis', [
            'id' => St::uid('fu'), 'code' => 'FD' . ($n + 1), 'name' => trim($d['name']), 'phone' => trim($d['phone']), 'garage' => trim($d['garage']),
            'pinHash' => St::pinHash('fundi', $d['pin']), 'status' => 'Pending', 'source' => 'Self registration', 'lang' => $d['lang'] ?? 'sw',
            'consentMsg' => true, 'consentData' => true, 'createdAt' => St::now(), 'history' => [['at' => St::now(), 'text' => 'Registered themselves online']],
        ]);
        St::save('notes', ['id' => St::uid('no'), 'title' => 'Fundi', 'text' => $f['name'] . ' (' . $f['code'] . ') registered online and is waiting for approval', 'link' => '#/fundi/' . $f['id'], 'at' => St::now(), 'read' => false]);
        return response()->json(['ok' => true, 'fundi' => St::clean('fundis', $f)]);
    }

    public function fundiLogin(Request $r): JsonResponse
    {
        $pk = St::phoneKey((string) $r->input('phone'));
        $key = 'aw-flogin:' . $pk;
        $keyIp = 'aw-flogin-ip:' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 5) || RateLimiter::tooManyAttempts($keyIp, 20)) {
            return response()->json(['error' => 'locked'], 429);
        }
        $h = St::pinHash('fundi', (string) $r->input('pin'));
        foreach (St::all('fundis') as $f) {
            if (St::phoneKey((string) ($f['phone'] ?? '')) === $pk && ($f['status'] ?? '') !== 'Blocked' && hash_equals((string) ($f['pinHash'] ?? ''), $h)) {
                RateLimiter::clear($key);
                $r->session()->put('aw_fundi', $f['id']);
                return response()->json(['ok' => true, 'id' => $f['id'], 'data' => St::fundiBundle($f)]);
            }
        }
        RateLimiter::hit($key, 900);
        RateLimiter::hit($keyIp, 900);
        return response()->json(['error' => 'wrong'], 422);
    }

    public function fundiLogout(Request $r): JsonResponse
    {
        $r->session()->forget('aw_fundi');
        return response()->json(['ok' => true]);
    }
}
