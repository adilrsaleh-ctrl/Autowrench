<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobLine extends Model
{
    protected $fillable = ['job_card_id', 'kind', 'part_id', 'description', 'quantity', 'amount', 'sort'];
    protected $casts = ['quantity' => 'float', 'amount' => 'integer'];

    public function jobCard(): BelongsTo { return $this->belongsTo(JobCard::class); }
    public function part(): BelongsTo { return $this->belongsTo(Part::class); }
}
