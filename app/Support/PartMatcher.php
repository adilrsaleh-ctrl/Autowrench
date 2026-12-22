<?php

namespace App\Support;

use App\Models\CarVariant;
use App\Models\PartType;
use Illuminate\Support\Collection;

/** Reads supplier text: which part type a line is, and which chassis codes it fits. */
class PartMatcher
{
    protected static ?Collection $types = null;
    protected static ?Collection $variants = null;

    public static function guessType(?string $text): ?PartType
    {
        $t = mb_strtolower((string) $text);
        if ($t === '') {
            return null;
        }
        static::$types ??= PartType::with('group')->get();
        $best = null;
        $len = 0;
        foreach (static::$types as $type) {
            $k = mb_strtolower(explode(',', $type->name)[0]);
            if (mb_strlen($k) > $len && str_contains($t, $k)) {
                $best = $type;
                $len = mb_strlen($k);
            }
        }

        return $best;
    }

    /** Chassis codes such as NZE121, ZZE12#, KUN25 -> matching variant ids. "#" means any letter or digit. */
    public static function matchFits(?string $text): array
    {
        preg_match_all('/\b[A-Z]{2,5}\d{1,3}[#\dA-Z]*/', strtoupper((string) $text), $m);
        $tokens = array_values(array_filter(array_unique($m[0]), fn ($x) => preg_match('/\d/', $x)));
        if (! $tokens) {
            return [];
        }
        $regexes = array_map(fn ($t) => '/^' . str_replace('#', '[0-9A-Z]', preg_replace('/[^0-9A-Z#-]/', '', $t)) . '/', $tokens);
        static::$variants ??= CarVariant::query()->get(['id', 'chassis']);

        return static::$variants->filter(function ($v) use ($regexes) {
            foreach (preg_split('/\s*\/\s*/', strtoupper((string) $v->chassis)) as $c) {
                foreach ($regexes as $re) {
                    if (preg_match($re, $c)) {
                        return true;
                    }
                }
            }

            return false;
        })->pluck('id')->all();
    }
}
