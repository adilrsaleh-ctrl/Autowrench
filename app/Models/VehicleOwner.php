<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleOwner extends Model
{
    protected $fillable = ['vehicle_id', 'customer_id', 'started_on', 'ended_on'];
    protected $casts = ['started_on' => 'date', 'ended_on' => 'date'];

    public function vehicle(): BelongsTo { return $this->belongsTo(Vehicle::class); }
    public function customer(): BelongsTo { return $this->belongsTo(Customer::class); }
}
