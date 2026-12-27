<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    protected $primaryKey = 'key';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = ['key', 'value'];
    protected $casts = ['value' => 'json'];

    public const DEFAULTS = [
        'business_name' => 'Auto Wrench',
        'business_tagline' => 'Service and spare parts',
        'address' => '',
        'phone' => '',
        'email' => '',
        'tin' => '',
        'vrn' => '',
        'vat_on' => false,
        'vat_rate' => 18,
        'currency' => 'TZS',
        'open_from' => '07:00',
        'open_to' => '22:00',
        'low_stock_default' => 2,
        'slow_stock_days' => 60,
        'dead_stock_days' => 120,
        'portal_url' => 'https://autowrench.co.tz',
        'service_months' => 3,
        'service_km_choices' => [4000, 5000, 10000, 15000],
    ];

    public static function get(string $key, mixed $default = null): mixed
    {
        $all = Cache::rememberForever('settings.all', fn () => static::query()->pluck('value', 'key')->all());

        return array_key_exists($key, $all) ? $all[$key] : ($default ?? (self::DEFAULTS[$key] ?? null));
    }

    public static function put(string $key, mixed $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => $value]);
        Cache::forget('settings.all');
    }
}
