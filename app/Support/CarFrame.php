<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

/**
 * Frame (chassis) number -> car versions. Same rules as AW.frameFind in public/app/biz.js:
 * a Japanese frame number is model code + serial (NZE121-3123456); the code finds the version(s).
 * A 17-character VIN gives only the maker and the year.
 */
class CarFrame
{
    private const WMI = ['JT' => 'Toyota', 'JN' => 'Nissan', 'JM' => 'Mazda', 'JF' => 'Subaru', 'JH' => 'Honda', 'JS' => 'Suzuki', 'JA' => 'Mitsubishi', 'JMB' => 'Mitsubishi', 'JMY' => 'Mitsubishi', 'JD' => 'Daihatsu', 'JAL' => 'Isuzu', 'JAA' => 'Isuzu', 'WBA' => 'BMW', 'WBS' => 'BMW', 'WDB' => 'Mercedes-Benz', 'WDD' => 'Mercedes-Benz', 'WDC' => 'Mercedes-Benz', 'WVW' => 'Volkswagen', 'WV1' => 'Volkswagen', 'WV2' => 'Volkswagen', 'WAU' => 'Audi', 'SAL' => 'Land Rover', 'SAJ' => 'Jaguar', 'KMH' => 'Hyundai', 'KNA' => 'Kia', 'KND' => 'Kia', 'MR0' => 'Toyota', 'MHF' => 'Toyota', 'AHT' => 'Toyota', 'MNT' => 'Nissan', 'MMB' => 'Mitsubishi', 'MA3' => 'Suzuki', 'MAL' => 'Hyundai', 'VF1' => 'Renault', 'VF3' => 'Peugeot', 'VF7' => 'Citroen', 'YV1' => 'Volvo', 'ZFA' => 'Fiat', '1FA' => 'Ford', 'WF0' => 'Ford', 'MAJ' => 'Ford'];

    private const VINY = 'ABCDEFGHJKLMNPRSTVWXY123456789';

    public static function base(string $c): string
    {
        return (string) preg_replace('/(\d)[A-Z]{1,2}$/', '$1', preg_replace('/[^A-Z0-9]/', '', strtoupper($c)));
    }

    /** code => [[id, make, model, label], ...] for the visible versions in cars.js */
    public static function index(): array
    {
        $f = public_path('app/cars.js');
        return Cache::remember('car-frame-idx:' . (int) @filemtime($f), 86400, function () use ($f) {
            $js = (string) @file_get_contents($f);
            $tag = 'window.AW_DATA.variants=';
            $at = strpos($js, $tag);
            if ($at === false) {
                return [];
            }
            $at += strlen($tag);
            $end = strpos($js, ";\n", $at);
            $list = json_decode(substr($js, $at, ($end === false ? strlen(rtrim($js, ";\n ")) : $end) - $at), true) ?: [];
            $m = [];
            foreach ($list as $v) {
                if (!empty($v['hidden']) || empty($v['id'])) {
                    continue;
                }
                foreach (preg_split('/\s*\/\s*/', (string) ($v['chassis'] ?? '')) as $c) {
                    $b = self::base($c);
                    if (strlen($b) >= 3 && preg_match('/\d/', $b) && preg_match('/[A-Z]/', $b)) {
                        $m[$b][] = [$v['id'], $v['make'] ?? '', $v['model'] ?? '', \App\Http\Controllers\SiteController::versionLabel($v)];
                    }
                }
            }
            return $m;
        });
    }

    /** @return array{kind:string, code?:string, matches:array, make?:string, year?:int} */
    public static function find(string $raw): array
    {
        $t = (string) preg_replace('/[^A-Z0-9-]/', '', strtoupper($raw));
        $flat = str_replace('-', '', $t);
        if (strlen($flat) < 4) {
            return ['kind' => 'short', 'matches' => []];
        }
        $idx = self::index();
        foreach (array_filter(explode('-', $t)) as $tk) {
            $b = self::base($tk);
            if (isset($idx[$b])) {
                return ['kind' => 'code', 'code' => $b, 'matches' => $idx[$b]];
            }
        }
        for ($n = min(8, strlen($flat)); $n >= 3; $n--) {
            $b = substr($flat, 0, $n);
            if (isset($idx[$b]) && preg_match('/^\d*$/', substr($flat, $n))) {
                return ['kind' => 'code', 'code' => $b, 'matches' => $idx[$b]];
            }
        }
        if (strlen($flat) === 17 && !preg_match('/[IOQ]/', $flat)) {
            $make = self::WMI[substr($flat, 0, 3)] ?? self::WMI[substr($flat, 0, 2)] ?? '';
            $yi = strpos(self::VINY, $flat[9]);
            $year = 0;
            if ($yi !== false) {
                $year = 1980 + $yi;
                while ($year + 30 <= (int) date('Y') + 1) {
                    $year += 30;
                }
            }
            return ['kind' => 'vin', 'make' => $make, 'year' => $year, 'matches' => []];
        }
        return ['kind' => 'unknown', 'matches' => []];
    }
}
