<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One SMS to a customer: what was sent, when, and whether it arrived. */
class SmsMessage extends Model
{
    protected $guarded = [];

    protected $casts = ['send_after' => 'datetime', 'sent_at' => 'datetime', 'delivered_at' => 'datetime', 'unicode' => 'boolean'];

    /** How many SMS a text costs: 160 letters (or 70 with emojis or special signs), longer texts split in pieces. */
    public static function partsOf(string $text): array
    {
        $gsm = "@£\$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà^{}\\[~]|€";
        $unicode = false;
        $len = 0;
        foreach (mb_str_split($text) as $ch) {
            if (mb_strpos($gsm, $ch) === false) {
                $unicode = true;
                break;
            }
            $len += in_array($ch, ['^', '{', '}', '\\', '[', '~', ']', '|', '€'], true) ? 2 : 1;
        }
        if ($unicode) {
            $len = mb_strlen($text);
            return ['parts' => $len <= 70 ? 1 : (int) ceil($len / 67), 'unicode' => true, 'length' => $len];
        }
        return ['parts' => $len <= 160 ? 1 : (int) ceil($len / 153), 'unicode' => false, 'length' => $len];
    }
}
