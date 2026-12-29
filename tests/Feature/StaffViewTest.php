<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffViewTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    public function test_cashier_gets_no_salaries_costs_or_suppliers_and_saving_keeps_hidden_fields(): void
    {
        St::save('settings', ['id' => 'main', 'bizName' => 'AutoWrench', 'workers' => [['name' => 'Juma', 'salary' => 500000]]]);
        St::save('staff', ['id' => 's1', 'name' => 'Asha', 'role' => 'Cashier', '_perms' => ['sell', 'stock_view']]);
        St::save('staff', ['id' => 's2', 'name' => 'Peter', 'role' => 'Manager', '_perms' => ['staff', 'stock_cost', 'money']]);
        St::save('parts', ['id' => 'p1', 'name' => 'Brake pads', 'price' => 50000, 'cost' => 25000]);
        St::save('payroll', ['id' => 'pr1', 'amount' => 500000]);
        St::save('suppliers', ['id' => 'su1', 'name' => 'Winners']);

        $asha = ['aw_me' => ['id' => 's1', 'owner' => false, 'role' => 'Cashier']];
        $d = $this->withSession($asha)->getJson('/api/boot')->json('data');
        $this->assertArrayNotHasKey('cost', $d['parts']['p1']);
        $this->assertArrayNotHasKey('payroll', $d);
        $this->assertArrayNotHasKey('suppliers', $d);
        $this->assertArrayNotHasKey('workers', $d['settings']['main']);
        $this->assertArrayNotHasKey('_perms', $d['staff']['s2']);
        $this->assertSame(['sell', 'stock_view'], $d['staff']['s1']['_perms']);
        $sync = $this->withSession($asha)->getJson('/api/sync?since=0')->json('docs');
        $this->assertEmpty(array_filter($sync, fn ($x) => $x[0] === 'payroll'));

        // Asha changes the price; the cost she never saw stays
        $this->withSession($asha)->postJson('/api/put', ['c' => 'parts', 'doc' => ['id' => 'p1', 'name' => 'Brake pads', 'price' => 52000]])->assertOk();
        $this->assertSame(25000, St::get('parts', 'p1')['cost']);
        $this->assertSame(52000, St::get('parts', 'p1')['price']);

        $peter = $this->withSession(['aw_me' => ['id' => 's2', 'owner' => false, 'role' => 'Manager']])->getJson('/api/boot')->json('data');
        $this->assertSame(25000, $peter['parts']['p1']['cost']);
        $this->assertArrayHasKey('payroll', $peter);
    }
}
