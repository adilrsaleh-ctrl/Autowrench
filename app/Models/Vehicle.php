<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Vehicle extends Model
{
    protected $fillable = ['customer_id', 'plate', 'car_variant_id', 'make', 'model', 'year', 'vin', 'colour'];

    protected static function booted(): void
    {
        static::saving(function (Vehicle $v) {
            $v->plate = strtoupper(preg_replace('/\s+/', ' ', trim((string) $v->plate)));
            if ($v->car_variant_id && $var = CarVariant::with('carModel.make')->find($v->car_variant_id)) {
                $v->make = $var->carModel->make->name;
                $v->model = $var->carModel->name;
            }
        });
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(CarVariant::class, 'car_variant_id');
    }

    public function getLabelAttribute(): string
    {
        return trim($this->plate . ' · ' . trim($this->make . ' ' . $this->model . ' ' . ($this->variant?->chassis ?? '')));
    }
}
