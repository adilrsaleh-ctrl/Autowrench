<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\JobCard;
use App\Models\Setting;
use App\Models\Vehicle;
use App\Models\VehicleOwner;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * The one place where service history is worked out: which visits a customer may see,
 * the totals, the last odometer reading and the next service. The portal pages, the phone
 * layout and the PDF all read from here, so their numbers can never differ.
 */
class ServiceHistory
{
    public readonly Collection $visits;          // closed job cards, newest first
    public readonly int $total;
    public readonly int $yearTotal;
    public readonly int $year;
    public readonly ?array $lastOdometer;        // ['km' => int, 'on' => Carbon]
    public readonly ?array $next;                // ['on' => Carbon, 'km' => ?int]
    public readonly bool $overdue;
    public readonly Collection $outstanding;     // recommendations not yet done

    public function __construct(public readonly Customer $customer, public readonly Vehicle $vehicle, ?CarbonInterface $today = null)
    {
        $today = Carbon::instance($today ?? now())->startOfDay();
        $this->year = (int) $today->year;

        $this->visits = self::visibleCards($customer, $vehicle)
            ->with(['lines', 'technician'])
            ->orderByDesc('visit_on')->orderByDesc('id')->get();

        $this->total = (int) $this->visits->sum(fn (JobCard $j) => self::visitTotal($j));
        $this->yearTotal = (int) $this->visits->filter(fn (JobCard $j) => $j->visit_on->year === $this->year)
            ->sum(fn (JobCard $j) => self::visitTotal($j));

        $withKm = $this->visits->first(fn (JobCard $j) => $j->odometer_km !== null);
        $this->lastOdometer = $withKm ? ['km' => $withKm->odometer_km, 'on' => $withKm->visit_on] : null;

        $service = $this->visits->first(fn (JobCard $j) => $j->work_type === 'Servicing');
        $this->next = $service ? [
            'on' => $service->next_service_on ?? $service->visit_on->copy()->addMonthsNoOverflow(self::months()),
            'km' => $service->next_service_km,
        ] : null;

        $this->overdue = $this->next !== null && (
            $today->gt($this->next['on'])
            || ($this->next['km'] !== null && $this->lastOdometer !== null && $this->lastOdometer['km'] >= $this->next['km'])
        );

        $this->outstanding = $vehicle->recommendations()->whereNull('done_on')
            ->whereIn('job_card_id', $this->visits->pluck('id'))->orderBy('id')->get();
    }

    public static function months(): int
    {
        return max(1, (int) Setting::get('service_months', 3));
    }

    /** @return int[] */
    public static function kmChoices(): array
    {
        $c = Setting::get('service_km_choices', [4000, 5000, 10000, 15000]);

        return collect(is_array($c) ? $c : explode(',', (string) $c))->map(fn ($v) => (int) $v)->filter(fn ($v) => $v > 0)->values()->all();
    }

    /** Next service for one job card: odometer + km chosen by staff, or visit date + months, whichever comes first. */
    public static function nextServiceFor(?string $workType, mixed $visitOn, ?int $odometer, ?int $afterKm): array
    {
        if ($workType !== 'Servicing' || ! $visitOn) {
            return ['on' => null, 'km' => null];
        }

        return [
            'on' => Carbon::parse($visitOn)->startOfDay()->addMonthsNoOverflow(self::months()),
            'km' => ($odometer !== null && $afterKm) ? $odometer + $afterKm : null,
        ];
    }

    public static function visitTotal(JobCard $j): int
    {
        return (int) $j->lines->sum('amount');
    }

    /** Vehicles the customer owns now. */
    public static function vehiclesFor(Customer $customer): Collection
    {
        return Vehicle::query()
            ->whereIn('id', VehicleOwner::where('customer_id', $customer->id)->whereNull('ended_on')->pluck('vehicle_id'))
            ->with('variant')->orderBy('plate')->get();
    }

    /** The vehicle, only if this customer owns it now. Anything else is "not found". */
    public static function vehicleFor(Customer $customer, mixed $vehicleId): Vehicle
    {
        $v = self::vehiclesFor($customer)->firstWhere('id', (int) $vehicleId);
        abort_unless($v && (string) $v->id === (string) $vehicleId, 404);

        return $v;
    }

    /**
     * Closed job cards on this vehicle from the customer's own time as owner.
     * The first owner on record also sees visits entered from before the car was registered here.
     */
    public static function visibleCards(Customer $customer, Vehicle $vehicle)
    {
        $periods = VehicleOwner::where('vehicle_id', $vehicle->id)->orderBy('started_on')->orderBy('id')->get();
        $firstId = $periods->first()?->id;
        $mine = $periods->where('customer_id', $customer->id);

        return JobCard::query()->closed()->where('vehicle_id', $vehicle->id)
            ->where(function ($q) use ($mine, $firstId) {
                $q->whereRaw('1 = 0');
                foreach ($mine as $p) {
                    $q->orWhere(function ($w) use ($p, $firstId) {
                        $w->whereNotNull('visit_on');
                        if ($p->id !== $firstId) {
                            $w->whereDate('visit_on', '>=', $p->started_on);
                        }
                        if ($p->ended_on) {
                            $w->whereDate('visit_on', '<=', $p->ended_on);
                        }
                    });
                }
            });
    }

    /** Short line for the vehicles list: "Next service May 2027", "Service overdue" or nothing. */
    public function status(): string
    {
        if (! $this->next) {
            return __('No service on record yet');
        }

        return $this->overdue ? __('Service overdue') : __('Next service :date', ['date' => $this->next['on']->translatedFormat('M Y')]);
    }

    /** "14 May 2027 or 123,240 km" (km left out when staff recorded no interval). */
    public function nextText(): string
    {
        if (! $this->next) {
            return '';
        }
        $d = $this->next['on']->translatedFormat('j M Y');

        return $this->next['km'] ? __(':date or :km km', ['date' => $d, 'km' => number_format($this->next['km'])]) : $d;
    }

    public static function money(int|float $v): string
    {
        return number_format((float) $v, 0);
    }
}
