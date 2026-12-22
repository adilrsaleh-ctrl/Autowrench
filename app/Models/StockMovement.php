<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class StockMovement extends Model
{
    protected $fillable = ['part_id', 'change', 'qty_after', 'reason', 'unit_cost', 'note', 'source_type', 'source_id', 'user_id'];

    public const REASONS = [
        'count' => 'Stock count',
        'opening' => 'Opening stock',
        'purchase' => 'Received from supplier',
        'sale' => 'Sold at the counter',
        'workshop' => 'Used on a job',
        'return' => 'Returned by customer',
        'damage' => 'Damaged or lost',
        'adjust' => 'Correction',
    ];

    public function part(): BelongsTo
    {
        return $this->belongsTo(Part::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function source(): MorphTo
    {
        return $this->morphTo();
    }
}
