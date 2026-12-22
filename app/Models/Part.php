<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Part extends Model
{
    protected $fillable = ['number', 'other_numbers', 'part_type_id', 'brand', 'description', 'bin_location', 'photo', 'sku', 'cost', 'price', 'qty', 'alert_on', 'alert_qty', 'in_inventory', 'universal', 'fits_text', 'source', 'supplier_id'];

    protected $casts = ['alert_on' => 'boolean', 'in_inventory' => 'boolean', 'universal' => 'boolean', 'cost' => 'integer', 'price' => 'integer', 'qty' => 'integer', 'alert_qty' => 'integer'];

    public static function key(?string $number): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $number));
    }

    protected static function booted(): void
    {
        static::saving(function (Part $p) {
            $p->number = strtoupper(trim((string) $p->number));
            $p->number_key = static::key($p->number . '');
            $p->bin_location = $p->bin_location ? strtoupper(trim($p->bin_location)) : null;
            if ($p->price > 0 || $p->qty > 0) {
                $p->in_inventory = true;
            }
        });
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(PartType::class, 'part_type_id');
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function fits(): BelongsToMany
    {
        return $this->belongsToMany(CarVariant::class);
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class)->latest();
    }

    public function scopeLowStock(Builder $q): Builder
    {
        return $q->where(fn ($w) => $w->where(fn ($a) => $a->where('alert_on', true)->whereColumn('qty', '<=', 'alert_qty'))
            ->orWhere(fn ($b) => $b->where('in_inventory', true)->where('qty', '<=', 0)));
    }

    public function scopeSearch(Builder $q, ?string $term): Builder
    {
        $term = trim((string) $term);
        if ($term === '') {
            return $q;
        }
        $key = static::key($term);

        return $q->where(function ($w) use ($term, $key) {
            $w->where('number', 'like', "%{$term}%")
                ->orWhere('other_numbers', 'like', "%{$term}%")
                ->orWhere('brand', 'like', "%{$term}%")
                ->orWhere('description', 'like', "%{$term}%")
                ->orWhere('bin_location', 'like', "%{$term}%")
                ->orWhereHas('type', fn ($t) => $t->where('name', 'like', "%{$term}%"));
            if (strlen($key) >= 3) {
                $w->orWhere('number_key', 'like', "%{$key}%");
            }
        });
    }

    public function getProfitAttribute(): int
    {
        return $this->price && $this->cost ? $this->price - $this->cost : 0;
    }

    /** Change stock and write the movement in one step. */
    public function moveStock(int $change, string $reason, ?string $note = null, ?int $unitCost = null, ?Model $source = null): StockMovement
    {
        return DB::transaction(function () use ($change, $reason, $note, $unitCost, $source) {
            $fresh = static::lockForUpdate()->findOrFail($this->id);
            $fresh->qty += $change;
            $fresh->in_inventory = true;
            $fresh->save();
            $this->qty = $fresh->qty;

            return $fresh->movements()->create([
                'change' => $change,
                'qty_after' => $fresh->qty,
                'reason' => $reason,
                'unit_cost' => $unitCost,
                'note' => $note,
                'source_type' => $source ? $source->getMorphClass() : null,
                'source_id' => $source?->getKey(),
                'user_id' => auth()->id(),
            ]);
        });
    }
}
