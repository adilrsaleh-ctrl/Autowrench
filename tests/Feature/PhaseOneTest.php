<?php

namespace Tests\Feature;

use App\Filament\Resources\CustomerResource;
use App\Filament\Resources\PartResource;
use App\Filament\Resources\UserResource;
use App\Filament\Pages\Settings;
use App\Models\Customer;
use App\Models\Part;
use App\Models\Setting;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class PhaseOneTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;
    protected string $seeder = DatabaseSeeder::class;

    protected function owner(): User
    {
        return User::create(['name' => 'Test Owner', 'phone' => '+255 700 000 001', 'password' => 'secret-123', 'role' => 'Owner', 'is_owner' => true]);
    }

    protected function staff(string $role, array $perms): User
    {
        $u = User::create(['name' => "Test $role", 'phone' => '+255 700 000 0' . rand(10, 99), 'password' => 'secret-123', 'role' => $role]);
        $u->syncPermissions($perms);

        return $u;
    }

    public function test_starting_data_is_loaded(): void
    {
        $this->assertSame(367, Part::count());
        $this->assertSame(3794, \App\Models\CarVariant::count());
        $this->assertSame(75, \App\Models\Service::count());
        $this->assertSame(0, Customer::count());
    }

    public function test_login_with_phone_number(): void
    {
        $this->owner();
        Livewire::test(\App\Filament\Pages\Auth\Login::class)
            ->set('data.login', '0700 000 001')->set('data.password', 'secret-123')
            ->call('authenticate')->assertHasNoErrors();
        $this->assertAuthenticated();
    }

    public function test_blocked_staff_cannot_log_in(): void
    {
        $u = $this->staff('Cashier', []);
        $u->update(['active' => false]);
        Livewire::test(\App\Filament\Pages\Auth\Login::class)
            ->set('data.login', $u->phone)->set('data.password', 'secret-123')
            ->call('authenticate')->assertHasErrors();
        $this->assertGuest();
    }

    public function test_owner_adds_customer_with_two_cars(): void
    {
        $this->actingAs($this->owner());
        Livewire::test(CustomerResource\Pages\CreateCustomer::class)
            ->fillForm(['name' => 'Juma Hassan', 'phone' => '754123456', 'locale' => 'sw'])
            ->set('data.vehicles', [
                'a' => ['plate' => 't 123 abc', 'make' => 'Toyota', 'model' => 'Vitz', 'year' => 2008],
                'b' => ['plate' => 'T 456 DEF', 'make' => 'Nissan', 'model' => 'March'],
            ])
            ->call('create')->assertHasNoFormErrors();
        $c = Customer::with('vehicles')->first();
        $this->assertSame('+255 754 123 456', $c->phone);
        $this->assertCount(2, $c->vehicles);
        $this->assertContains('T 123 ABC', $c->vehicles->pluck('plate')->all());
    }

    public function test_phone_must_be_unique_and_valid(): void
    {
        $this->actingAs($this->owner());
        Customer::create(['name' => 'A', 'phone' => '+255 754 123 456']);
        Livewire::test(CustomerResource\Pages\CreateCustomer::class)
            ->fillForm(['name' => 'B', 'phone' => '754 123 456'])->call('create')->assertHasFormErrors(['phone']);
        Livewire::test(CustomerResource\Pages\CreateCustomer::class)
            ->fillForm(['name' => 'C', 'phone' => '123'])->call('create')->assertHasFormErrors(['phone']);
    }

    public function test_stock_change_is_recorded(): void
    {
        $this->actingAs($this->owner());
        $p = Part::first();
        $p->moveStock(5, 'purchase', 'test');
        $p->moveStock(-2, 'sale');
        $this->assertSame(3, $p->fresh()->qty);
        $this->assertSame(2, $p->movements()->count());
        $this->assertSame(3, $p->movements()->latest('id')->first()->qty_after);
    }

    public function test_owner_creates_cashier_with_role_permissions(): void
    {
        $this->actingAs($this->owner());
        $perms = \App\Support\Perms::ROLES['Cashier'];
        $state = [];
        foreach (\App\Support\Perms::GROUPS as $g => $items) {
            $state['perm_' . md5($g)] = array_values(array_intersect(array_keys($items), $perms));
        }
        Livewire::test(UserResource\Pages\CreateUser::class)
            ->fillForm(array_merge(['name' => 'Asha', 'role' => 'Cashier', 'phone' => '765000111', 'password' => 'cashier-123', 'locale' => 'sw', 'active' => true], $state))
            ->call('create')->assertHasNoFormErrors();
        $u = User::where('name', 'Asha')->first();
        $this->assertTrue($u->can('customers.edit'));
        $this->assertFalse($u->can('cost.view'));
        $this->assertFalse($u->can('reports.export'));
    }

    public function test_cashier_cannot_see_staff_settings_or_costs(): void
    {
        $u = $this->staff('Cashier', \App\Support\Perms::ROLES['Cashier']);
        $this->actingAs($u);
        $this->get(UserResource::getUrl())->assertForbidden();
        $this->get(Settings::getUrl())->assertForbidden();
        $this->get(PartResource::getUrl())->assertOk()->assertDontSee('Cost (TZS)')->assertDontSee('Report of this list');
        $this->get(CustomerResource::getUrl())->assertOk();
    }

    public function test_technician_cannot_edit_customers(): void
    {
        $this->actingAs($this->staff('Technician', \App\Support\Perms::ROLES['Technician']));
        $this->get(CustomerResource::getUrl())->assertOk();
        $this->get(CustomerResource::getUrl('create'))->assertForbidden();
    }

    public function test_owner_is_notified_when_staff_logs_in(): void
    {
        $owner = $this->owner();
        $u = $this->staff('Cashier', []);
        event(new \Illuminate\Auth\Events\Login('web', $u, false));
        $this->assertSame(1, $owner->notifications()->count());
        $this->assertNotNull($u->fresh()->last_login_at);
    }

    public function test_settings_save(): void
    {
        $this->actingAs($this->owner());
        Livewire::test(Settings::class)
            ->set('data.business_name', 'Auto Wrench Ltd')->set('data.vat_on', true)->set('data.vat_rate', 18)
            ->call('save')->assertHasNoErrors();
        $this->assertSame('Auto Wrench Ltd', Setting::get('business_name'));
        $this->assertTrue((bool) Setting::get('vat_on'));
    }

    public function test_report_downloads(): void
    {
        $this->actingAs($this->owner());
        Customer::create(['name' => 'Juma', 'phone' => '+255 754 000 111']);
        $r = Livewire::test(CustomerResource\Pages\ListCustomers::class)->call('exportReport', 'excel');
        $r->assertFileDownloaded();
        $r = Livewire::test(PartResource\Pages\ListParts::class)->call('exportReport', 'pdf');
        $r->assertFileDownloaded();
    }

    public function test_cashier_cannot_download_reports(): void
    {
        $this->actingAs($this->staff('Cashier', \App\Support\Perms::ROLES['Cashier']));
        Livewire::test(CustomerResource\Pages\ListCustomers::class)->call('exportReport', 'excel')->assertForbidden();
    }

    public function test_swahili_staff_sees_swahili(): void
    {
        $u = $this->owner();
        $u->update(['locale' => 'sw']);
        $this->actingAs($u)->get(CustomerResource::getUrl())->assertSee('Wateja')->assertSee('Ripoti ya orodha hii');
    }

    public function test_owner_command_creates_and_resets_owner(): void
    {
        $this->artisan('aw:owner')
            ->expectsQuestion('Owner full name', 'Test Owner')
            ->expectsQuestion('Owner phone (9 digits after +255, e.g. 712345678)', '0712 345 678')
            ->expectsQuestion('Owner email (for password reset, optional)', '')
            ->expectsQuestion('Password (at least 8 characters, not shown)', 'first-pass-1')
            ->expectsQuestion('Type the password again', 'first-pass-1')
            ->assertSuccessful();
        $u = User::where('phone', '+255 712 345 678')->first();
        $this->assertTrue($u->is_owner);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('first-pass-1', $u->password));

        $this->artisan('aw:owner')
            ->expectsQuestion('Owner full name', 'Test Owner')
            ->expectsQuestion('Owner phone (9 digits after +255, e.g. 712345678)', '712345678')
            ->expectsQuestion('Owner email (for password reset, optional)', '')
            ->expectsQuestion('Password (at least 8 characters, not shown)', 'second-pass-2')
            ->expectsQuestion('Type the password again', 'second-pass-2')
            ->assertSuccessful();
        $this->assertSame(1, User::count());
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('second-pass-2', $u->fresh()->password));
    }
}
