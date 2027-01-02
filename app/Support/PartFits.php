<?php

namespace App\Support;

use App\Support\AwStore as St;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The part_fits table: one row per part and car version it fits.
 * A part = built-in catalogue number (database/data/builtin-parts.json) with its saved record on top,
 * the same way biz.js AW.partsMap builds it. Old merged car ids are expanded to the new versions (cars.js alias).
 * Kept up to date on every part save/delete; rebuilt by `php artisan aw:fits-rebuild`, and by itself
 * when cars.js or the built-in list changes.
 */
class PartFits
{
    private static ?array $builtin = null;
    private static ?array $alias = null;

    public static function builtin(): array
    {
        if (self::$builtin === null) {
            self::$builtin = json_decode((string) @file_get_contents(database_path('data/builtin-parts.json')), true) ?: [];
        }
        return self::$builtin;
    }

    /** old id => [new ids], from the hidden lines of cars.js */
    public static function aliases(): array
    {
        if (self::$alias === null) {
            $f = public_path('app/cars.js');
            self::$alias = Cache::remember('part-fits-alias:' . (int) @filemtime($f), 86400, function () use ($f) {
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
                    if (!empty($v['alias']) && is_array($v['alias']) && !empty($v['id'])) {
                        $m[$v['id']] = array_values(array_map('strval', $v['alias']));
                    }
                }
                return $m;
            });
        }
        return self::$alias;
    }

    /** the visible version ids a list of ids stands for (AW.vx in biz.js) */
    public static function expand(array $ids): array
    {
        $a = self::aliases();
        $out = [];
        foreach ($ids as $id) {
            $id = (string) $id;
            if ($id === '') {
                continue;
            }
            foreach ($a[$id] ?? [$id] as $x) {
                $out[$x] = true;
            }
        }
        return array_keys($out);
    }

    /** one part as the app sees it: built-in number with the saved record on top; null when hidden or unknown */
    public static function merged(string $id, ?array $doc = null, bool $fetch = true): ?array
    {
        $b = self::builtin()[$id] ?? null;
        if ($doc === null && $fetch) {
            $doc = St::get('parts', $id);
        }
        if (!$b && !$doc) {
            return null;
        }
        $p = array_merge($b ?? ['builtIn' => false, 'fits' => [], 'price' => 0, 'qty' => 0], $doc ?? []);
        $p['id'] = $id;
        return empty($p['hidden']) ? $p : null;
    }

    /** every part, keyed by id (AW.partsMap) */
    public static function all(?array $docs = null): array
    {
        $docs ??= St::all('parts');
        $out = [];
        foreach (array_unique(array_merge(array_keys(self::builtin()), array_keys($docs))) as $id) {
            $p = self::merged((string) $id, $docs[$id] ?? null, false);
            if ($p) {
                $out[$id] = $p;
            }
        }
        return $out;
    }

    private static function rowsFor(array $p): array
    {
        $vs = self::expand(is_array($p['fits'] ?? null) ? $p['fits'] : []);
        return array_map(fn ($v) => ['part_id' => (string) $p['id'], 'variant_id' => substr($v, 0, 40)], $vs);
    }

    private static function ready(): bool
    {
        static $ok = null;
        return $ok ??= Schema::hasTable('part_fits');
    }

    /** after a part record was saved or deleted */
    public static function sync(string $id, ?array $doc = null): void
    {
        if (!self::ready()) {
            return;
        }
        $p = self::merged($id, $doc, $doc !== null);
        DB::transaction(function () use ($id, $p) {
            DB::table('part_fits')->where('part_id', $id)->delete();
            if ($p) {
                foreach (array_chunk(self::rowsFor($p), 500) as $c) {
                    DB::table('part_fits')->insertOrIgnore($c);
                }
            }
        });
    }

    /** fill the whole table again; returns [parts with a match, rows] */
    public static function rebuild(): array
    {
        $rows = [];
        $n = 0;
        foreach (self::all() as $p) {
            $r = self::rowsFor($p);
            $n += $r ? 1 : 0;
            array_push($rows, ...$r);
        }
        DB::transaction(function () use ($rows) {
            DB::table('part_fits')->delete();
            foreach (array_chunk($rows, 500) as $c) {
                DB::table('part_fits')->insertOrIgnore($c);
            }
        });
        Cache::forever('part-fits-stamp', self::stamp());
        return [$n, count($rows)];
    }

    private static function stamp(): string
    {
        return (int) @filemtime(public_path('app/cars.js')) . ':' . (int) @filemtime(database_path('data/builtin-parts.json'));
    }

    /** rebuild once when cars.js or the built-in list changed (a deploy) */
    public static function fresh(): void
    {
        if (self::ready() && Cache::get('part-fits-stamp') !== self::stamp()) {
            self::rebuild();
        }
    }

    /**
     * The parts that fit a car, as customers may see them (no cost, supplier, shelf or count; reserved ones held back).
     * $variantIds: one version, or every version of a model when the customer has not picked one.
     * @return array{parts: array<int,array>, fitN: int}
     */
    public static function forCar(array $variantIds, string $type = ''): array
    {
        self::fresh();
        $vs = self::expand($variantIds);
        $ids = $vs ? DB::table('part_fits')->whereIn('variant_id', $vs)->distinct()->pluck('part_id')->all() : [];
        $counts = [];
        if (count($vs) > 1 && $ids) {
            $counts = DB::table('part_fits')->whereIn('variant_id', $vs)->whereIn('part_id', $ids)
                ->selectRaw('part_id, count(*) n')->groupBy('part_id')->pluck('n', 'part_id')->all();
        }
        $docs = St::all('parts');
        $held = St::reservedQty();
        $out = [];
        $fitN = 0;
        $add = function (array $p, bool $universal) use (&$out, &$fitN, $held, $vs, $counts, $type) {
            if ($type !== '' && ($p['type'] ?? '') !== $type) {
                return;
            }
            if (isset($p['qty'])) {
                $p['qty'] = max(0, (float) $p['qty'] - ($held[$p['id']] ?? 0));
            }
            $q = St::publicPart($p);
            $q['universal'] = $universal;
            $q['some'] = !$universal && count($vs) > 1 && (int) ($counts[$p['id']] ?? 0) < count($vs);
            unset($q['fits'], $q['fitsNote'], $q['fitsSource'], $q['universalNote'], $q['sameAs'], $q['typeFixed'], $q['mergedInto'], $q['sku'], $q['inInventory'], $q['builtIn'], $q['fitsText']);
            $fitN += $universal ? 0 : 1;
            $out[] = $q;
        };
        foreach ($ids as $id) {
            $p = self::merged((string) $id, $docs[$id] ?? null, false);
            if ($p && empty($p['universal'])) {
                $add($p, false);
            }
        }
        foreach (self::all($docs) as $p) {
            if (!empty($p['universal'])) {
                $add($p, true);
            }
        }
        return ['parts' => $out, 'fitN' => $fitN];
    }
}
