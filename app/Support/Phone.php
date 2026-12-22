<?php

namespace App\Support;

/** Tanzanian phone numbers are kept as "+255 7XX XXX XXX". */
final class Phone
{
    public static function digits9(?string $value): string
    {
        $d = preg_replace('/\D/', '', (string) $value);
        if (str_starts_with($d, '255')) {
            $d = substr($d, 3);
        }
        if (str_starts_with($d, '0')) {
            $d = substr($d, 1);
        }

        return substr($d, 0, 9);
    }

    public static function normalize(?string $value): string
    {
        $d = self::digits9($value);

        return strlen($d) === 9 ? '+255 ' . substr($d, 0, 3) . ' ' . substr($d, 3, 3) . ' ' . substr($d, 6) : trim((string) $value);
    }

    public static function valid(?string $value): bool
    {
        return (bool) preg_match('/^[67]\d{8}$/', self::digits9($value));
    }
}
