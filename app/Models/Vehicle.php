<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends Model
{
    protected $fillable = ['customer_id', 'plate', 'car_variant_id', 'make', 'model', 'year', 'engine', 'fuel', 'transmission', 'vin', 'colour'];

    protected static function booted(): void
    {
        static::saving(function (Vehicle $v) {
            $v->plate = strtoupper(preg_replace('/\s+/', ' ', trim((string) $v->plate)));
            if ($v->car_variant_id && $var = CarVariant::with('carModel.make')->find($v->car_variant_id)) {
                $v->make = $var->carModel->make->name;
                $v->model = $var->carModel->name;
            }
        });

        // Keep the ownership history in step with the current owner.
        static::created(function (Vehicle $v) {
            VehicleOwner::create(['vehicle_id' => $v->id, 'customer_id' => $v->customer_id, 'started_on' => today()]);
        });
        static::updated(function (Vehicle $v) {
            if ($v->wasChanged('customer_id')) {
                VehicleOwner::where('vehicle_id', $v->id)->whereNull('ended_on')->update(['ended_on' => today()]);
                VehicleOwner::create(['vehicle_id' => $v->id, 'customer_id' => $v->customer_id, 'started_on' => today()]);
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

    public function owners(): HasMany
    {
        return $this->hasMany(VehicleOwner::class);
    }

    public function jobCards(): HasMany
    {
        return $this->hasMany(JobCard::class);
    }

    public function recommendations(): HasMany
    {
        return $this->hasMany(Recommendation::class);
    }

    /** "1.5 L petrol, automatic" */
    public function getEngineTextAttribute(): string
    {
        $text = trim(implode(' ', array_filter([$this->engine ?: $this->variant?->fuel_size, $this->fuel])));
        return implode(', ', array_filter([$text, $this->transmission]));
    }
}
