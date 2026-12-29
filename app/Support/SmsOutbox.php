<?php

namespace App\Support;

use App\Models\SmsMessage;
use App\Support\AwStore as St;
use Carbon\Carbon;

/**
 * The SMS line: every SMS is saved in sms_messages first, then sent.
 * Sent now when it is due; otherwise "aw:sms-run" (every minute, from the server's timer) sends it later.
 * Failed sends that are worth trying again wait 1, 5 and 15 minutes.
 */
final class SmsOutbox
{
    public const TZ = 'Africa/Dar_es_Salaam';
    public const WAITS = [60, 300, 900];

    public static function settings(): array
    {
        $m = (St::get('settings', 'main') ?? [])['msg'] ?? [];
        return [
            'quietFrom' => (int) ($m['quietFrom'] ?? 21),
            'quietTo' => (int) ($m['quietTo'] ?? 7),
            'lowCredit' => (int) ($m['lowCredit'] ?? 100),
            'bookingHour' => (int) ($m['bookingHour'] ?? 18),
            'serviceDays' => (int) ($m['serviceDays'] ?? 7),
        ];
    }

    /** The next time outside quiet hours (or $at itself when it is not quiet). */
    public static function outsideQuiet(Carbon $at): Carbon
    {
        $s = self::settings();
        $local = $at->copy()->setTimezone(self::TZ);
        $h = (int) $local->format('G');
        $quiet = $s['quietFrom'] > $s['quietTo'] ? ($h >= $s['quietFrom'] || $h < $s['quietTo']) : ($h >= $s['quietFrom'] && $h < $s['quietTo']);
        if (! $quiet) {
            return $at;
        }
        $wake = $local->copy()->setTime($s['quietTo'], 0);
        if ($wake->lessThanOrEqualTo($local)) {
            $wake->addDay();
        }
        return $wake->setTimezone(config('app.timezone'));
    }

    /**
     * Save an SMS and send it when due. $o: customer_id, name, event, ref_id, send_after (Carbon), by, quiet (bool: keep out of quiet hours).
     */
    public static function queue(string $phone, string $text, array $o = []): SmsMessage
    {
        $text = trim($text);
        $p = SmsMessage::partsOf($text);
        $at = $o['send_after'] ?? null;
        if (! empty($o['quiet'])) {
            $at = self::outsideQuiet($at ?? now());
        }
        $sms = SmsMessage::create([
            'phone' => '255' . Phone::digits9($phone),
            'customer_id' => $o['customer_id'] ?? null,
            'name' => isset($o['name']) ? mb_substr((string) $o['name'], 0, 120) : null,
            'event' => $o['event'] ?? 'manual',
            'ref_id' => $o['ref_id'] ?? null,
            'body' => $text,
            'parts' => min(255, $p['parts']),
            'unicode' => $p['unicode'],
            'status' => $at && $at->isFuture() ? 'scheduled' : 'queued',
            'send_after' => $at,
            'created_by' => $o['by'] ?? null,
        ]);
        if ($sms->status === 'queued') {
            self::attempt($sms);
        }
        return $sms->fresh();
    }

    public static function attempt(SmsMessage $sms): void
    {
        if (! in_array($sms->status, ['queued', 'scheduled'], true)) {
            return;
        }
        if (strlen($sms->phone) !== 12) {
            $sms->update(['status' => 'failed', 'error' => 'Wrong phone number']);
            return;
        }
        $sms->update(['status' => 'sending', 'attempts' => $sms->attempts + 1]);
        $r = Sms::deliver($sms->phone, $sms->body, 'aw' . $sms->id);
        if ($r['ok']) {
            $sms->update(['status' => 'sent', 'provider_id' => $r['id'] ?: null, 'provider_status' => $r['status'], 'sent_at' => now(), 'error' => null]);
            return;
        }
        $wait = self::WAITS[$sms->attempts - 1] ?? null;
        if ($r['retry'] && $wait !== null) {
            $sms->update(['status' => 'queued', 'error' => $r['error'], 'send_after' => now()->addSeconds($wait)]);
        } else {
            $sms->update(['status' => 'failed', 'error' => $r['error'], 'provider_id' => $r['id'] ?: null, 'provider_status' => $r['status']]);
        }
    }

    /** Sends everything that is due. Called every minute. */
    public static function run(): int
    {
        $n = 0;
        SmsMessage::whereIn('status', ['queued', 'scheduled'])
            ->where(fn ($q) => $q->whereNull('send_after')->orWhere('send_after', '<=', now()))
            ->orderBy('id')->limit(100)->get()->each(function (SmsMessage $s) use (&$n) {
                self::attempt($s);
                $n++;
            });
        // a send that stopped halfway (server restarted) goes back in line after 10 minutes
        SmsMessage::where('status', 'sending')->where('updated_at', '<', now()->subMinutes(10))->update(['status' => 'queued']);
        return $n;
    }

    /** Asks NextSMS whether sent messages arrived. */
    public static function reports(): int
    {
        $n = 0;
        SmsMessage::where('status', 'sent')->whereNotNull('provider_id')->where('sent_at', '>', now()->subDays(3))
            ->orderBy('id')->limit(200)->get()->each(function (SmsMessage $s) use (&$n) {
                $r = Sms::report((string) $s->provider_id);
                if (! $r) {
                    return;
                }
                $s->provider_status = $r['status'];
                if ($r['state'] === 'delivered') {
                    $s->status = 'delivered';
                    $s->delivered_at = now();
                    $n++;
                } elseif ($r['state'] === 'failed') {
                    $s->status = 'failed';
                    $s->error = 'Not delivered: ' . $r['status'];
                }
                $s->save();
            });
        return $n;
    }

    /** Owner note when the SMS credit is low. Once a day at most. */
    public static function checkBalance(): ?int
    {
        $left = Sms::balance();
        if ($left === null) {
            return null;
        }
        cache()->put('sms-balance', ['left' => $left, 'at' => now()->toIso8601String()], now()->addDays(2));
        $min = self::settings()['lowCredit'];
        if ($left < $min && ! cache()->has('sms-low-note')) {
            St::save('notes', ['id' => St::uid('no'), 'title' => 'SMS credit is low', 'text' => "Only $left SMS left at NextSMS. Buy more credit so customer messages keep going out.", 'link' => '#/messages', 'at' => St::now(), 'read' => false, 'forOwner' => true]);
            cache()->put('sms-low-note', 1, now()->addDay());
        }
        return $left;
    }

    /** The owner's own wording for an event (Settings > Message wording), with blanks like {name} filled in; null = use the app's text. */
    public static function tpl(string $event, string $lang, array $vars): ?string
    {
        $t = trim((string) (((St::get('settings', 'main') ?? [])['msg']['tpl'][$event][$lang]) ?? ''));
        if ($t === '') {
            return null;
        }
        return preg_replace_callback('/\{(\w+)\}/', fn ($m) => (string) ($vars[$m[1]] ?? ''), $t);
    }

    /** Booking reminders (the day before) and service reminders (some days before due). Called every hour. */
    public static function reminders(): int
    {
        if (! Sms::on()) {
            return 0;
        }
        $s = self::settings();
        $now = Carbon::now(self::TZ);
        $biz = (St::get('settings', 'main') ?? [])['bizName'] ?? 'AutoWrench';
        $n = 0;
        $tomorrow = $now->copy()->addDay()->format('Y-m-d');
        foreach (St::all('bookings') as $b) {
            if (($b['date'] ?? '') !== $tomorrow || in_array($b['status'] ?? '', ['Cancelled', 'Done', 'No show'], true) || ! empty($b['sample'])) {
                continue;
            }
            $c = ! empty($b['custId']) ? St::get('customers', $b['custId']) : null;
            $phone = $b['phone'] ?? ($c['phone'] ?? '');
            if (! $phone || ($c['noReminders'] ?? false) || SmsMessage::where('event', 'reminder')->where('ref_id', $b['id'])->exists()) {
                continue;
            }
            $first = explode(' ', trim((string) ($b['name'] ?? $c['name'] ?? '')))[0];
            $h = (float) ($b['start'] ?? 0);
            $time = sprintf('%02d:%02d', (int) $h, (int) round(($h - (int) $h) * 60));
            $sw = (($c['lang'] ?? 'sw') === 'sw');
            $text = self::tpl('reminder', $sw ? 'sw' : 'en', ['name' => $first, 'biz' => $biz, 'time' => $time, 'plate' => $b['plate'] ?? '']) ?? ($sw ? "Habari $first, tunakukumbusha miadi yako $biz kesho saa $time, gari " . ($b['plate'] ?? '') . '. Karibu!'
                : "Hello $first, a reminder of your booking at $biz tomorrow at $time, car " . ($b['plate'] ?? '') . '. See you!');
            $at = $now->copy()->setTime($s['bookingHour'], 0);
            self::queue($phone, $text, ['customer_id' => $c['id'] ?? null, 'name' => $b['name'] ?? ($c['name'] ?? null), 'event' => 'reminder', 'ref_id' => $b['id'], 'send_after' => $at->isPast() ? null : $at->setTimezone(config('app.timezone')), 'quiet' => true, 'by' => 'auto']);
            $n++;
        }
        // service due: the latest released Servicing job of each car
        $latest = [];
        foreach (St::all('jobs') as $j) {
            if (($j['status'] ?? '') !== 'Released' || empty($j['nextOn']) || ! empty($j['sample'])) {
                continue;
            }
            $key = strtoupper(preg_replace('/\s+/', '', (string) ($j['plate'] ?? $j['id'])));
            if (! isset($latest[$key]) || ($j['nextOn'] > $latest[$key]['nextOn'])) {
                $latest[$key] = $j;
            }
        }
        foreach ($latest as $j) {
            $due = Carbon::createFromTimestampMs((int) $j['nextOn'], self::TZ);
            $days = $now->copy()->startOfDay()->diffInDays($due->copy()->startOfDay(), false);
            if ($days < 0 || $days > $s['serviceDays'] || SmsMessage::where('event', 'service_due')->where('ref_id', $j['id'])->exists()) {
                continue;
            }
            $c = ! empty($j['custId']) ? St::get('customers', $j['custId']) : null;
            if (! $c || empty($c['phone']) || ($c['noReminders'] ?? false) || ! empty($c['sample'])) {
                continue;
            }
            $first = explode(' ', trim((string) $c['name']))[0];
            $date = $due->format('d/m/Y');
            $km = ! empty($j['nextKm']) ? number_format((int) $j['nextKm']) . ' km' : '';
            $sw = (($c['lang'] ?? 'sw') === 'sw');
            $book = rtrim(config('app.url'), '/') . '/book';
            $text = self::tpl('service_due', $sw ? 'sw' : 'en', ['name' => $first, 'biz' => $biz, 'plate' => $j['plate'] ?? '', 'date' => $date, 'km' => $km, 'site' => rtrim(config('app.url'), '/')]) ?? ($sw ? "Habari $first, gari lako " . ($j['plate'] ?? '') . " linahitaji service tarehe $date" . ($km ? " au likifika $km" : '') . ". Weka miadi: $book - $biz"
                : "Hello $first, your car " . ($j['plate'] ?? '') . " is due for a service on $date" . ($km ? " or at $km" : '') . ". Book here: $book - $biz");
            self::queue($c['phone'], $text, ['customer_id' => $c['id'], 'name' => $c['name'], 'event' => 'service_due', 'ref_id' => $j['id'], 'quiet' => true, 'send_after' => $now->copy()->setTime(10, 0)->isPast() ? null : $now->copy()->setTime(10, 0)->setTimezone(config('app.timezone')), 'by' => 'auto']);
            $n++;
        }
        return $n;
    }
}
