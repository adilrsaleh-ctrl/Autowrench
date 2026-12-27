<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** Sends one SMS through Beem Africa, or writes it to the log when SMS_DRIVER=log. */
final class Sms
{
    public static array $sent = [];   // last messages, read by tests

    public static function send(string $phone, string $message): bool
    {
        $to = '255' . Phone::digits9($phone);
        $cfg = config('services.sms');
        if (($cfg['driver'] ?? 'log') !== 'beem') {
            self::$sent[] = ['to' => $to, 'message' => $message];
            Log::info('SMS (not sent, log driver)', ['to' => $to, 'message' => $message]);

            return true;
        }

        $res = Http::withBasicAuth((string) $cfg['beem_key'], (string) $cfg['beem_secret'])->timeout(15)
            ->post('https://apisms.beem.africa/v1/send', [
                'source_addr' => $cfg['sender'],
                'schedule_time' => '',
                'encoding' => 0,
                'message' => $message,
                'recipients' => [['recipient_id' => 1, 'dest_addr' => $to]],
            ]);
        if (! $res->successful()) {
            Log::warning('SMS failed', ['to' => $to, 'status' => $res->status()]);
        }

        return $res->successful();
    }
}
