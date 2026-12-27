<?php

namespace App\Models;

use App\Services\ServiceHistory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

class JobCard extends Model
{
    public const WORK_TYPES = ['Servicing', 'Brakes', 'Tyres and suspension', 'Electrical', 'Other'];
    public const STATUSES = ['draft' => 'Draft', 'open' => 'Open', 'closed' => 'Closed'];

    /** Only for importing old paper records, which have no km interval. */
    public static bool $importingOldRecords = false;

    protected $fillable = [
        'number', 'vehicle_id', 'customer_id', 'visit_on', 'odometer_km', 'title', 'work_type', 'technician_id',
        'technician_note', 'status', 'closed_at', 'next_service_after_km', 'created_by',
    ];

    protected $casts = [
        'visit_on' => 'date',
        'next_service_on' => 'date',
        'closed_at' => 'datetime',
        'odometer_km' => 'integer',
        'next_service_after_km' => 'integer',
        'next_service_km' => 'integer',
    ];

    protected static function booted(): void
    {
        static::creating(function (JobCard $j) {
            $j->number ??= static::nextNumber();
            $j->created_by ??= auth()->id();
            $j->customer_id ??= Vehicle::find($j->vehicle_id)?->customer_id;
        });

        static::saving(function (JobCard $j) {
            if ($j->work_type !== 'Servicing') {
                $j->next_service_after_km = null;
            }
            if ($j->next_service_after_km !== null && $j->next_service_after_km <= 0) {
                throw ValidationException::withMessages(['next_service_after_km' => __('Enter a whole number of km above 0.')]);
            }
            $closing = $j->status === 'closed' && (! $j->exists || $j->getOriginal('status') !== 'closed');
            if ($closing && $j->work_type === 'Servicing' && ! static::$importingOldRecords
                && ($j->odometer_km === null || ! $j->next_service_after_km)) {
                throw ValidationException::withMessages(['next_service_after_km' => __('A servicing job card needs the odometer reading and "Next service after (km)" before it can be closed.')]);
            }
            // A closed card keeps the values it was closed with; settings changed later never alter it.
            $wasClosed = $j->exists && $j->getOriginal('status') === 'closed';
            if (! $wasClosed) {
                $next = ServiceHistory::nextServiceFor($j->work_type, $j->visit_on, $j->odometer_km, $j->next_service_after_km);
                $j->next_service_on = $next['on'];
                $j->next_service_km = $next['km'];
            }
            if ($j->status === 'closed') {
                $j->closed_at ??= now();
            } else {
                $j->closed_at = null;
            }
        });
    }

    public static function nextNumber(): string
    {
        $last = static::query()->where('number', 'like', 'JC-%')->orderByDesc('id')->value('number');
        $n = $last ? (int) substr($last, 3) + 1 : 10001;

        return 'JC-' . $n;
    }

    public function scopeClosed(Builder $q): Builder
    {
        return $q->where('status', 'closed');
    }

    public function vehicle(): BelongsTo { return $this->belongsTo(Vehicle::class); }
    public function customer(): BelongsTo { return $this->belongsTo(Customer::class); }
    public function technician(): BelongsTo { return $this->belongsTo(User::class, 'technician_id'); }
    public function lines(): HasMany { return $this->hasMany(JobLine::class)->orderBy('sort')->orderBy('id'); }
    public function recommendations(): HasMany { return $this->hasMany(Recommendation::class); }
}
