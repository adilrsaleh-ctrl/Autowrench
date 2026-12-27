<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\JobCard;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Database\Seeder;

/** Made-up service history for local testing and mockup checks. Never run on the live server. */
class ServiceHistorySampleSeeder extends Seeder
{
    public function run(): void
    {
        abort_if(app()->isProduction(), 403, 'Not on the live server.');

        $tech = fn (string $name, string $phone) => User::firstOrCreate(['phone' => $phone], ['name' => $name, 'password' => 'tech-test-123', 'role' => 'Technician']);
        $peter = $tech('Peter Mushi', '+255 700 000 011');
        $mercy = $tech('Mercy Kimaro', '+255 700 000 012');
        $david = $tech('David Massawe', '+255 700 000 013');

        $neema = Customer::firstOrCreate(['phone' => '+255 712 345 678'], ['name' => 'Neema Mollel', 'email' => 'neema@example.com', 'locale' => 'en']);
        $juma = Customer::firstOrCreate(['phone' => '+255 754 111 222'], ['name' => 'Juma Hassan', 'phone_alt' => '+255 655 333 444', 'locale' => 'sw']);

        $car = fn (Customer $c, array $a) => Vehicle::firstOrCreate(['plate' => $a['plate']], $a + ['customer_id' => $c->id]);
        $fielder = $car($neema, ['plate' => 'T 555 ELC', 'make' => 'Toyota', 'model' => 'Fielder', 'year' => '2016', 'engine' => '1.5 L', 'fuel' => 'petrol', 'transmission' => 'automatic', 'colour' => 'silver', 'vin' => 'NKE165-SAMPLE1']);
        $forester = $car($neema, ['plate' => 'T 318 DKM', 'make' => 'Subaru', 'model' => 'Forester', 'year' => '2013', 'engine' => '2.0 L', 'fuel' => 'petrol', 'transmission' => 'automatic', 'colour' => 'blue']);
        $note = $car($neema, ['plate' => 'T 742 EAB', 'make' => 'Nissan', 'model' => 'Note', 'year' => '2015', 'engine' => '1.2 L', 'fuel' => 'petrol', 'transmission' => 'automatic', 'colour' => 'white']);
        $ist = $car($juma, ['plate' => 'T 901 DZA', 'make' => 'Toyota', 'model' => 'IST', 'year' => '2006', 'engine' => '1.3 L', 'fuel' => 'petrol', 'transmission' => 'automatic']);

        JobCard::$importingOldRecords = true;
        $job = function (Vehicle $v, string $no, string $on, ?int $km, string $title, string $type, User $t, array $lines, array $extra = []) {
            if (JobCard::where('number', $no)->exists()) {
                return JobCard::where('number', $no)->first();
            }
            $j = JobCard::create(array_merge([
                'number' => $no, 'vehicle_id' => $v->id, 'visit_on' => $on, 'odometer_km' => $km, 'title' => $title,
                'work_type' => $type, 'technician_id' => $t->id, 'status' => 'closed',
            ], $extra));
            foreach ($lines as $i => [$desc, $amount]) {
                $j->lines()->create(['kind' => $desc === 'Labour' ? 'labour' : 'part', 'description' => $desc, 'amount' => $amount, 'sort' => $i]);
            }

            return $j;
        };

        $nov = $job($fielder, 'JC-20418', '2026-11-14', 118240, 'Major service', 'Servicing', $peter,
            [['Engine oil 5W-30, 4 L', 104000], ['Oil filter', 22000], ['Air filter', 36000], ['Spark plugs, set of 4', 96000], ['Labour', 90000]],
            ['next_service_after_km' => 5000, 'technician_note' => 'Front brake pads measured at 4 mm. Replace at the next service.']);
        if ($nov->recommendations()->doesntExist()) {
            $nov->recommendations()->create(['vehicle_id' => $fielder->id, 'description' => 'Front brake pads are down to 4 mm. Replace them at the next service.']);
        }
        $job($fielder, 'JC-19377', '2026-06-08', 111905, 'Rear brake shoes replaced', 'Brakes', $mercy,
            [['Rear brake shoes', 85000], ['Brake fluid DOT 4', 25000], ['Labour', 50000]], ['technician_note' => 'Handbrake adjusted.']);
        $job($fielder, 'JC-18260', '2026-01-21', 107610, 'Minor service', 'Servicing', $peter,
            [['Engine oil 5W-30, 4 L', 104000], ['Oil filter', 22000], ['Labour', 50000]]);
        $job($fielder, 'JC-16984', '2025-08-05', 101330, 'Front suspension repair', 'Tyres and suspension', $david,
            [['Front shock absorbers', 320000], ['Stabiliser links', 86000], ['Wheel alignment', 40000], ['Labour', 70000]]);
        $job($fielder, 'JC-15802', '2025-03-12', 95480, 'Major service', 'Servicing', $peter,
            [['CVT fluid', 180000], ['Engine oil 5W-30, 4 L', 104000], ['Oil filter', 22000], ['Coolant', 26000], ['Labour', 90000]]);
        // Not finished: must never show in the portal.
        $job($fielder, 'JC-20502', '2026-12-20', 119100, 'Wheel balancing (in progress)', 'Tyres and suspension', $david, [['Labour', 30000]], ['status' => 'open']);
        $job($fielder, 'JC-20503', '2026-12-21', null, 'Quote for new tyres', 'Tyres and suspension', $david, [['Tyres, set of 4', 640000]], ['status' => 'draft']);

        $job($forester, 'JC-17710', '2025-11-02', 88400, 'Minor service', 'Servicing', $peter, [['Engine oil 5W-40, 5 L', 125000], ['Oil filter', 25000], ['Labour', 50000]]);
        $job($forester, 'JC-18901', '2026-02-15', 91950, 'Battery replaced', 'Electrical', $mercy, [['Battery 75 Ah', 290000], ['Labour', 20000]]);
        $job($forester, 'JC-19210', '2026-05-27', 93100, 'Minor service', 'Servicing', $peter, [['Engine oil 5W-40, 5 L', 125000], ['Oil filter', 25000], ['Labour', 50000]], ['next_service_after_km' => 5000]);

        $job($note, 'JC-17002', '2025-09-10', 61200, 'Front brake pads', 'Brakes', $mercy, [['Front brake pads', 65000], ['Labour', 30000]]);
        $job($note, 'JC-20611', '2026-12-03', 66850, 'Minor service', 'Servicing', $peter, [['Engine oil 0W-20, 3.5 L', 98000], ['Oil filter', 20000], ['Labour', 50000]], ['next_service_after_km' => 10000]);

        $job($ist, 'JC-20044', '2026-10-01', 154000, 'Minor service', 'Servicing', $david, [['Engine oil 10W-30, 3.5 L', 70000], ['Oil filter', 18000], ['Labour', 40000]], ['next_service_after_km' => 4000]);
        JobCard::$importingOldRecords = false;
    }
}
