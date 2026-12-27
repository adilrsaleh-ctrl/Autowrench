<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Recommendation extends Model
{
    protected $fillable = ['vehicle_id', 'job_card_id', 'description', 'done_on'];
    protected $casts = ['done_on' => 'date'];

    protected static function booted(): void
    {
        static::saving(function (Recommendation $r) {
            if (! $r->vehicle_id && $r->job_card_id) {
                $r->vehicle_id = JobCard::find($r->job_card_id)?->vehicle_id;
            }
        });
    }

    public function vehicle(): BelongsTo { return $this->belongsTo(Vehicle::class); }
    public function jobCard(): BelongsTo { return $this->belongsTo(JobCard::class); }
}
