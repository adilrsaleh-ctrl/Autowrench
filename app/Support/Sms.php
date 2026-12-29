<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends one SMS through NextSMS (or Beem), or writes it to the log when SMS_DRIVER=log.
 * deliver() says whether a failed send is worth trying again.
 */
final class Sms
{
    public static array $sent = [];   // last messages, read by tests

    public static function driver(): string
    {
        return (string) (config('services.sms.driver') ?? 'log');
    }

    /** true when real SMS go out (or NextSMS's free test address is used). */
    public static function on(): bool
    {
        return in_array(self::driver(), ['nextsms', 'beem'], true);
    }

    public static function send(string $phone, string $message): bool
    {
        return self::deliver($phone, $message)['ok'];
    }

    /** @return array{ok:bool,id:?string,retry:bool,error:?string,status:?string} */
    public static function deliver(string $phone, string $message, string $reference = ''): array
    {
        $to = '255' . Phone::digits9($phone);
        if (strlen($to) !== 12) {
            return ['ok' => false, 'id' => null, 'retry' => false, 'error' => 'Wrong phone number', 'status' => null];
        }
        $cfg = config('services.sms');
        $driver = self::driver();
        if ($driver === 'nextsms') {
            return self::nextsms($cfg, $to, $message, $reference);
        }
        if ($driver === 'beem') {
            $res = Http::withBasicAuth((string) $cfg['beem_key'], (string) $cfg['beem_secret'])->timeout(15)
                ->post('https://apisms.beem.africa/v1/send', [
                    'source_addr' => $cfg['sender'], 'schedule_time' => '', 'encoding' => 0, 'message' => $message,
                    'recipients' => [['recipient_id' => 1, 'dest_addr' => $to]],
                ]);
            if (! $res->successful()) {
                Log::warning('SMS failed', ['to' => $to, 'status' => $res->status()]);
            }
            return ['ok' => $res->successful(), 'id' => null, 'retry' => $res->serverError(), 'error' => $res->successful() ? null : 'Beem ' . $res->status(), 'status' => null];
        }
        self::$sent[] = ['to' => $to, 'message' => $message];
        Log::info('SMS (not sent, log driver)', ['to' => $to, 'message' => $message]);
        return ['ok' => true, 'id' => 'log-' . bin2hex(random_bytes(6)), 'retry' => false, 'error' => null, 'status' => 'LOGGED'];
    }

    public static function http(array $cfg)
    {
        $h = Http::baseUrl(rtrim((string) $cfg['nextsms_url'], '/'))->acceptJson()->asJson()->timeout(20);
        return ! empty($cfg['nextsms_token'])
            ? $h->withToken((string) $cfg['nextsms_token'])
            : $h->withBasicAuth((string) $cfg['nextsms_username'], (string) $cfg['nextsms_password']);
    }

    private static function nextsms(array $cfg, string $to, string $message, string $reference): array
    {
        $path = (string) $cfg['nextsms_send_path'];
        if (! empty($cfg['nextsms_test'])) {
            $path = str_replace('/api/sms/v1/', '/api/sms/v1/test/', $path);
        }
        try {
            $res = self::http($cfg)->post($path, array_filter([
                'from' => $cfg['sender'], 'to' => $to, 'text' => $message, 'reference' => $reference ?: null,
            ]));
        } catch (\Throwable $e) {
            Log::warning('SMS failed (no answer)', ['to' => $to, 'error' => $e->getMessage()]);
            return ['ok' => false, 'id' => null, 'retry' => true, 'error' => 'No answer from NextSMS', 'status' => null];
        }
        if (! $res->successful()) {
            Log::warning('SMS failed', ['to' => $to, 'status' => $res->status()]);
            $retry = $res->serverError() || $res->status() === 429;
            $why = in_array($res->status(), [401, 403], true) ? 'NextSMS login refused' : 'NextSMS ' . $res->status();
            return ['ok' => false, 'id' => null, 'retry' => $retry, 'error' => $why, 'status' => null];
        }
        $m = $res->json('messages.0') ?? [];
        $group = strtoupper((string) data_get($m, 'status.groupName', ''));
        $name = (string) data_get($m, 'status.name', '');
        if ($group === 'REJECTED' || $group === 'UNDELIVERABLE') {
            return ['ok' => false, 'id' => (string) ($m['messageId'] ?? ''), 'retry' => false, 'error' => $name ?: 'Rejected', 'status' => $name];
        }
        return ['ok' => true, 'id' => (string) ($m['messageId'] ?? ''), 'retry' => false, 'error' => null, 'status' => $name ?: $group];
    }

    /** Delivery state of one message from NextSMS: delivered, failed, or null (still waiting / unknown). */
    public static function report(string $id): ?array
    {
        if (self::driver() !== 'nextsms' || $id === '' || str_starts_with($id, 'log-')) {
            return null;
        }
        $cfg = config('services.sms');
        try {
            $res = self::http($cfg)->get((string) $cfg['nextsms_reports_path'], ['messageId' => $id]);
        } catch (\Throwable $e) {
            return null;
        }
        if (! $res->successful()) {
            return null;
        }
        $r = $res->json('results.0') ?? $res->json('0') ?? [];
        $group = strtoupper((string) data_get($r, 'status.groupName', ''));
        $name = (string) data_get($r, 'status.name', '');
        $state = match ($group) {
            'DELIVERED' => 'delivered',
            'REJECTED', 'UNDELIVERABLE', 'EXPIRED' => 'failed',
            default => str_contains($name, 'DELIVERED') && ! str_contains($name, 'UN') ? 'delivered' : null,
        };
        return ['state' => $state, 'status' => $name ?: $group];
    }

    /** SMS credit left, or null when it cannot be read. */
    public static function balance(): ?int
    {
        if (self::driver() !== 'nextsms') {
            return null;
        }
        $cfg = config('services.sms');
        try {
            $res = self::http($cfg)->get((string) $cfg['nextsms_balance_path']);
        } catch (\Throwable $e) {
            return null;
        }
        if (! $res->successful()) {
            return null;
        }
        foreach (['sms_balance', 'balance', 'data.sms_balance', 'data.balance'] as $k) {
            $v = $res->json($k);
            if (is_numeric($v)) {
                return (int) $v;
            }
        }
        return null;
    }
}
