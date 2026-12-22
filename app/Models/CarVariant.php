<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class CarVariant extends Model
{
    protected $fillable = ['code', 'car_model_id', 'generation', 'chassis', 'engine', 'fuel_size', 'drive', 'years', 'custom'];
    protected $casts = ['custom' => 'boolean'];

    public function carModel(): BelongsTo
    {
        return $this->belongsTo(CarModel::class);
    }

    public function parts(): BelongsToMany
    {
        return $this->belongsToMany(Part::class);
    }

    /** "Toyota Vitz SCP10 · 1SZ-FE · 1999-2005" */
    public function getLabelAttribute(): string
    {
        $m = $this->carModel;

        return trim(($m?->make?->name ?? '') . ' ' . ($m?->name ?? '') . ' ' . $this->chassis)
            . collect([$this->engine, $this->fuel_size, $this->years])->filter()->map(fn ($x) => ' · ' . $x)->implode('');
    }

    public function getShortLabelAttribute(): string
    {
        return collect([$this->chassis, $this->generation, $this->years])->filter()->implode(' · ');
    }
}
