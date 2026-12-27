<?php

namespace Tests\Feature;

use App\Filament\Resources\JobCardResource\Pages\CreateJobCard;
use App\Models\Customer;
use App\Models\JobCard;
use App\Models\Setting;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\ServiceHistory;
use App\Support\ServiceHistoryPdf;
use App\Support\Sms;
use Database\Seeders\ServiceHistorySampleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;
use Livewire\Livewire;
use Tests\TestCase;

class ServiceHistoryTest extends TestCase
{
    use RefreshDatabase;

    protected Customer $neema;
    protected Customer $juma;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-27 10:00:00');
        Cache::flush();
        $this->seed(ServiceHistorySampleSeeder::class);
        $this->neema = Customer::where('phone', '+255 712 345 678')->first();
        $this->juma = Customer::where('phone', '+255 754 111 222')->first();
    }

    protected function car(string $plate): Vehicle
    {
        return Vehicle::where('plate', $plate)->first();
    }

    protected function history(Customer $c, string $plate): ServiceHistory
    {
        return new ServiceHistory($c, $this->car($plate));
    }

    protected function servicing(Vehicle $v, string $on, ?int $km, ?int $after, array $extra = []): JobCard
    {
        return JobCard::create(array_merge(['vehicle_id' => $v->id, 'visit_on' => $on, 'odometer_km' => $km, 'title' => 'Minor service',
            'work_type' => 'Servicing', 'next_service_after_km' => $after, 'status' => 'closed'], $extra));
    }

    // Access ----------------------------------------------------------------

    public function test_customer_sees_only_their_own_vehicles(): void
    {
        $page = $this->actingAs($this->neema, 'customer')->get('/portal?lang=en')->assertOk();
        $page->assertSee('T 555 ELC')->assertSee('T 318 DKM')->assertSee('T 742 EAB')->assertDontSee('T 901 DZA')->assertDontSee('Juma Hassan');
    }

    public function test_changing_the_vehicle_id_never_shows_another_customers_data(): void
    {
        $other = $this->car('T 901 DZA')->id;
        $this->actingAs($this->neema, 'customer');
        $this->get("/portal/vehicles/$other")->assertNotFound();
        $this->get("/portal/vehicles/$other/service-history.pdf")->assertNotFound();
        $this->get("/portal/vehicles/$other/service-history.pdf?hide_phones=1")->assertNotFound();
        $this->get('/portal/vehicles/99999')->assertNotFound();
        $this->get('/portal/vehicles/' . $other . 'x')->assertNotFound();
        $this->get('/portal/vehicles/' . $this->car('T 555 ELC')->id)->assertOk()->assertDontSee('T 901 DZA');
    }

    public function test_pages_and_pdf_need_a_signed_in_customer(): void
    {
        $id = $this->car('T 555 ELC')->id;
        $this->get("/portal/vehicles/$id/service-history.pdf")->assertRedirect(route('portal.login'));
        $this->get('/portal')->assertRedirect(route('portal.login'));
        $staff = User::create(['name' => 'Owner', 'phone' => '+255 700 000 001', 'password' => 'secret-123', 'role' => 'Owner', 'is_owner' => true]);
        $this->actingAs($staff)->get("/portal/vehicles/$id")->assertRedirect(route('portal.login'));
    }

    public function test_sign_in_with_sms_code_and_sign_out(): void
    {
        Sms::$sent = [];
        $this->post('/portal/login', ['phone' => '0712 345 678'])->assertRedirect(route('portal.code'));
        $this->assertCount(1, Sms::$sent);
        preg_match('/(\d{6})/', Sms::$sent[0]['message'], $m);
        $this->post('/portal/code', ['code' => $m[1] === '000000' ? '111111' : '000000'])->assertSessionHasErrors('code');
        $this->post('/portal/code', ['code' => $m[1]])->assertRedirect(route('portal.vehicles'));
        $this->assertAuthenticatedAs($this->neema, 'customer');

        $id = $this->car('T 555 ELC')->id;
        $this->get("/portal/vehicles/$id/service-history.pdf")->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->post('/portal/logout')->assertRedirect(route('portal.login'));
        $this->get("/portal/vehicles/$id/service-history.pdf")->assertRedirect(route('portal.login'));
    }

    public function test_unknown_number_gets_no_sms_and_the_same_answer(): void
    {
        Sms::$sent = [];
        $this->post('/portal/login', ['phone' => '0799 999 999'])->assertRedirect(route('portal.code'));
        $this->assertCount(0, Sms::$sent);
    }

    public function test_a_used_code_and_too_many_wrong_tries_fail(): void
    {
        Sms::$sent = [];
        $this->post('/portal/login', ['phone' => '712345678']);
        preg_match('/(\d{6})/', Sms::$sent[0]['message'], $m);
        $wrong = $m[1] === '123456' ? '654321' : '123456';
        for ($i = 0; $i < 5; $i++) {
            $this->post('/portal/code', ['code' => $wrong]);
        }
        $this->post('/portal/code', ['code' => $m[1]])->assertSessionHasErrors('code');
        $this->assertGuest('customer');
    }

    public function test_new_owner_does_not_see_visits_from_before_they_owned_the_car(): void
    {
        $fielder = $this->car('T 555 ELC');
        $fielder->update(['customer_id' => $this->juma->id]);
        $this->servicing($fielder, '2026-12-27', 119500, 5000);

        $this->assertCount(1, $this->history($this->juma, 'T 555 ELC')->visits);
        $this->actingAs($this->neema, 'customer')->get('/portal/vehicles/' . $fielder->id)->assertNotFound();
        $this->actingAs($this->juma, 'customer')->get('/portal/vehicles/' . $fielder->id . '?lang=en')->assertOk()->assertDontSee('JC-20418');
    }

    // Data and totals ------------------------------------------------------------

    public function test_open_and_draft_job_cards_never_appear(): void
    {
        $h = $this->history($this->neema, 'T 555 ELC');
        $this->assertSame(['JC-20418', 'JC-19377', 'JC-18260', 'JC-16984', 'JC-15802'], $h->visits->pluck('number')->all());
        $page = $this->actingAs($this->neema, 'customer')->get('/portal/vehicles/' . $h->vehicle->id);
        $page->assertDontSee('JC-20502')->assertDontSee('JC-20503')->assertDontSee('in progress');
        $this->assertStringNotContainsString('JC-20502', ServiceHistoryPdf::html($h));
    }

    public function test_totals_are_right_and_match_between_portal_and_pdf(): void
    {
        $h = $this->history($this->neema, 'T 555 ELC');
        $this->assertSame(1622000, $h->total);
        $this->assertSame(684000, $h->yearTotal);
        $this->assertSame([348000, 160000, 176000, 516000, 422000], $h->visits->map(fn ($j) => ServiceHistory::visitTotal($j))->all());

        $page = $this->actingAs($this->neema, 'customer')->get('/portal/vehicles/' . $h->vehicle->id . '?lang=en')->getContent();
        $pdf = ServiceHistoryPdf::html($h);
        foreach (['348,000', '160,000', '176,000', '516,000', '422,000', '1,622,000'] as $amount) {
            $this->assertStringContainsString($amount, $page);
            $this->assertStringContainsString($amount, $pdf);
        }
        $this->assertStringContainsString('TZS 684,000 of it in 2026', $page);
        $this->assertStringContainsString('5 visits, 12 Mar 2025 to 14 Nov 2026', $pdf);
        $this->assertSame('service-history-T-555-ELC-2026-12-27.pdf', ServiceHistoryPdf::filename($h));
    }

    public function test_mockup_values_with_six_months(): void
    {
        Setting::put('service_months', 6);
        $fielder = $this->car('T 555 ELC');
        // Re-close the Nov card under the new setting, as a fresh record would be.
        JobCard::where('number', 'JC-20418')->update(['next_service_on' => '2027-05-14']);
        $h = new ServiceHistory($this->neema, $fielder);
        $this->assertSame('14 May 2027 or 123,240 km', $h->nextText());
    }

    // Next service ------------------------------------------------------------------

    public function test_next_service_uses_the_km_staff_chose(): void
    {
        $v = $this->car('T 742 EAB');
        foreach ([4000 => 122240, 5000 => 123240, 10000 => 128240, 15000 => 133240, 7500 => 125740] as $after => $expected) {
            $n = ServiceHistory::nextServiceFor('Servicing', '2026-11-14', 118240, $after);
            $this->assertSame($expected, $n['km']);
            $this->assertSame('2027-02-14', $n['on']->toDateString());
        }
        $j = $this->servicing($v, '2026-12-27', 70000, 10000);
        $this->assertSame(80000, $j->next_service_km);
        $this->assertSame('2027-03-27', $j->next_service_on->toDateString());
    }

    public function test_months_are_a_setting_and_closed_cards_keep_their_values(): void
    {
        $j = $this->servicing($this->car('T 742 EAB'), '2026-12-27', 70000, 5000);
        Setting::put('service_months', 6);
        $j->refresh()->update(['technician_note' => 'Checked again']);
        $this->assertSame('2027-03-27', $j->refresh()->next_service_on->toDateString());

        $open = $this->servicing($this->car('T 742 EAB'), '2026-12-27', 70000, 5000, ['status' => 'open']);
        $this->assertSame('2027-06-27', $open->next_service_on->toDateString());
        $open->update(['odometer_km' => 71000, 'next_service_after_km' => 10000]);
        $this->assertSame(81000, $open->refresh()->next_service_km);
    }

    public function test_invalid_intervals_are_rejected(): void
    {
        $v = $this->car('T 742 EAB');
        foreach ([0, -5] as $bad) {
            try {
                $this->servicing($v, '2026-12-27', 70000, $bad, ['status' => 'open']);
                $this->fail("$bad km was accepted");
            } catch (ValidationException) {
                $this->assertTrue(true);
            }
        }

        $owner = User::create(['name' => 'Owner', 'phone' => '+255 700 000 001', 'password' => 'secret-123', 'role' => 'Owner', 'is_owner' => true]);
        $this->actingAs($owner);
        foreach (['', '0', '-5', 'abc'] as $bad) {
            Livewire::test(CreateJobCard::class)->fillForm([
                'vehicle_id' => $v->id, 'visit_on' => '2026-12-27', 'title' => 'Minor service', 'work_type' => 'Servicing',
                'odometer_km' => 70000, 'next_service_after_km' => $bad, 'status' => 'closed',
            ])->call('create')->assertHasFormErrors(['next_service_after_km']);
        }
        Livewire::test(CreateJobCard::class)->fillForm([
            'vehicle_id' => $v->id, 'visit_on' => '2026-12-27', 'title' => 'Minor service', 'work_type' => 'Servicing',
            'odometer_km' => 70000, 'next_service_after_km' => 7500, 'status' => 'closed',
        ])->call('create')->assertHasNoFormErrors();
        $this->assertSame(77500, JobCard::latest('id')->first()->next_service_km);
    }

    public function test_unusual_interval_asks_for_confirmation_but_is_allowed(): void
    {
        $owner = User::create(['name' => 'Owner', 'phone' => '+255 700 000 001', 'password' => 'secret-123', 'role' => 'Owner', 'is_owner' => true]);
        $this->actingAs($owner);
        $data = ['vehicle_id' => $this->car('T 742 EAB')->id, 'visit_on' => '2026-12-27', 'title' => 'Minor service', 'work_type' => 'Servicing',
            'odometer_km' => 70000, 'next_service_after_km' => 25000, 'status' => 'closed'];
        Livewire::test(CreateJobCard::class)->fillForm($data)->call('create')->assertHasFormErrors(['confirm_unusual']);
        Livewire::test(CreateJobCard::class)->fillForm($data + ['confirm_unusual' => true])->call('create')->assertHasNoFormErrors();
    }

    public function test_servicing_card_cannot_close_without_odometer_and_interval(): void
    {
        $v = $this->car('T 742 EAB');
        foreach ([[null, 5000], [70000, null]] as [$km, $after]) {
            try {
                $this->servicing($v, '2026-12-27', $km, $after);
                $this->fail('Closed without odometer or interval');
            } catch (ValidationException) {
                $this->assertTrue(true);
            }
        }
        // Other work types close without them, and never keep an interval.
        $j = JobCard::create(['vehicle_id' => $v->id, 'visit_on' => '2026-12-27', 'title' => 'Wipers', 'work_type' => 'Other', 'status' => 'closed', 'next_service_after_km' => 5000]);
        $this->assertNull($j->next_service_after_km);
        $this->assertNull($j->next_service_on);
    }

    public function test_later_brake_visit_does_not_change_the_next_service(): void
    {
        $before = $this->history($this->neema, 'T 555 ELC')->nextText();
        JobCard::create(['vehicle_id' => $this->car('T 555 ELC')->id, 'visit_on' => '2026-12-26', 'odometer_km' => 119000, 'title' => 'Brake pads',
            'work_type' => 'Brakes', 'status' => 'closed']);
        $this->assertSame($before, $this->history($this->neema, 'T 555 ELC')->nextText());
        $this->assertSame('14 Feb 2027 or 123,240 km', $before);
    }

    public function test_overdue_by_date_and_by_odometer(): void
    {
        $this->assertTrue($this->history($this->neema, 'T 318 DKM')->overdue);   // due 27 Aug 2026
        $this->assertFalse($this->history($this->neema, 'T 555 ELC')->overdue);

        // Due 3 Mar 2027 or 76,850 km; a tyre visit at 77,000 km makes it overdue before the date.
        JobCard::create(['vehicle_id' => $this->car('T 742 EAB')->id, 'visit_on' => '2026-12-20', 'odometer_km' => 77000, 'title' => 'Puncture',
            'work_type' => 'Tyres and suspension', 'status' => 'closed']);
        $this->assertTrue($this->history($this->neema, 'T 742 EAB')->overdue);
        $this->actingAs($this->neema, 'customer')->get('/portal?lang=en')->assertSee('Service overdue since 3 Mar 2027');
    }

    public function test_old_service_without_interval_shows_only_the_date(): void
    {
        $v = Vehicle::create(['customer_id' => $this->juma->id, 'plate' => 'T 100 AAA', 'make' => 'Toyota', 'model' => 'Vitz']);
        JobCard::$importingOldRecords = true;
        $this->servicing($v, '2026-11-01', 50000, null);
        JobCard::$importingOldRecords = false;

        $h = new ServiceHistory($this->juma, $v);
        $this->assertSame('1 Feb 2027', $h->nextText());
        $page = $this->actingAs($this->juma, 'customer')->get("/portal/vehicles/{$v->id}?lang=en")->assertOk();
        $page->assertDontSee('Next due')->assertSee('1 Feb 2027');
        $this->assertStringNotContainsString(' km</div>', ServiceHistoryPdf::html($h));
    }

    // Display -----------------------------------------------------------------------

    public function test_missing_alt_phone_no_visits_and_one_visit_display_correctly(): void
    {
        $fielder = $this->history($this->neema, 'T 555 ELC');
        $this->assertStringContainsString('Not given', ServiceHistoryPdf::html($fielder));   // Neema has no alternative phone
        $this->actingAs($this->neema, 'customer')->get('/portal/vehicles/' . $fielder->vehicle->id . '?lang=en')->assertDontSee('Alternative phone');

        $empty = Vehicle::create(['customer_id' => $this->juma->id, 'plate' => 'T 200 BBB', 'make' => 'Honda', 'model' => 'Fit']);
        $this->actingAs($this->juma, 'customer')->get("/portal/vehicles/{$empty->id}?lang=en")->assertOk()->assertSee('No visits on record yet');
        $pdf = ServiceHistoryPdf::html(new ServiceHistory($this->juma, $empty));
        $this->assertStringContainsString('0 visits', $pdf);
        $this->assertStringContainsString('+255 655 333 444', $pdf);

        $one = new ServiceHistory($this->juma, $this->car('T 901 DZA'));
        $this->assertStringContainsString('1 visit, 1 Oct 2026', ServiceHistoryPdf::html($one));
        $this->actingAs($this->juma, 'customer')->get('/portal?lang=en')->assertSee('View 1 visit');
        $this->assertNotEmpty(ServiceHistoryPdf::make($one)->output());
    }

    public function test_phone_numbers_can_be_left_out_of_the_pdf(): void
    {
        $h = new ServiceHistory($this->juma, $this->car('T 901 DZA'));
        $html = ServiceHistoryPdf::html($h, true);
        $this->assertStringNotContainsString('+255 754 111 222', $html);
        $this->assertStringNotContainsString('+255 655 333 444', $html);
        $this->assertStringContainsString('Not shown', $html);
    }

    public function test_forty_visits_print_across_pages(): void
    {
        $v = Vehicle::create(['customer_id' => $this->juma->id, 'plate' => 'T 400 FFF', 'make' => 'Toyota', 'model' => 'Hiace']);
        JobCard::$importingOldRecords = true;
        for ($i = 0; $i < 40; $i++) {
            $j = JobCard::create(['vehicle_id' => $v->id, 'visit_on' => now()->subMonths(40 - $i)->toDateString(), 'odometer_km' => 100000 + $i * 3000,
                'title' => 'Visit ' . ($i + 1), 'work_type' => $i % 2 ? 'Servicing' : 'Brakes', 'status' => 'closed']);
            $j->lines()->create(['kind' => 'part', 'description' => 'Engine oil 5W-30, oil filter, air filter and a long description to fill the line', 'amount' => 10000]);
        }
        JobCard::$importingOldRecords = false;

        $h = new ServiceHistory($this->juma, $v);
        $this->assertSame(400000, $h->total);
        $pdf = ServiceHistoryPdf::make($h);
        $pages = $pdf->getDomPDF()->getCanvas()->get_page_count();
        $this->assertGreaterThanOrEqual(2, $pages);

        $file = tempnam(sys_get_temp_dir(), 'sh') . '.pdf';
        file_put_contents($file, $pdf->output());
        if (trim((string) shell_exec('command -v pdftotext'))) {
            $text = shell_exec('pdftotext -layout ' . escapeshellarg($file) . ' -');
            $perPage = array_values(array_filter(explode("\f", $text), fn ($p) => trim($p) !== ""));
            $this->assertCount($pages, $perPage);
            foreach ($perPage as $n => $p) {
                $this->assertStringContainsString('Work and parts', $p, 'Table header repeats on page ' . ($n + 1));
                $this->assertStringContainsString('Page ' . ($n + 1) . ' of ' . $pages, $p);
            }
            // Every visit's title and its job card number are on the same page.
            foreach ($h->visits as $j) {
                $this->assertTrue(collect($perPage)->contains(fn ($p) => str_contains($p, $j->number) && preg_match('/Visit ' . substr($j->title, 6) . '\b/', $p)), $j->number . ' split');
            }
        }
    }
}
