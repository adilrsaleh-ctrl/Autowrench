<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class AppApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;
    protected string $seeder = \Database\Seeders\DatabaseSeeder::class;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(\Illuminate\Foundation\Http\Middleware\VerifyCsrfToken::class);
        RateLimiter::clear('aw-pin:owner');
        St::save('settings', ['id' => 'main', 'bizName' => 'AutoWrench', 'ownerName' => 'Adil', 'ownerPinHash' => St::pinHash('staff', '2580')]);
        St::save('staff', ['id' => 'st1', 'name' => 'Peter', 'role' => 'Manager', 'active' => true, 'pinHash' => St::pinHash('staff', '2468'), '_perms' => ['discount_approve']]);
        St::save('parts', ['id' => 'pX1', 'cost' => 5000, 'price' => 9000, 'qty' => 7, 'bin' => 'A1', 'supplier' => 'Winners']);
        St::save('customers', ['id' => 'cu1', 'name' => 'Neema Mollel', 'phone' => '+255 712 345 678', 'code' => 'ABC123', 'cars' => [['plate' => 'T 555 ELC']]]);
        St::save('jobs', ['id' => 'jo1', 'custId' => 'cu1', 'status' => 'Released', 'lines' => [['name' => 'Oil', 'price' => 1000, 'cost' => 400, 'qty' => 1]]]);
    }

    public function test_public_sees_no_secrets(): void
    {
        $body = $this->getJson('/api/boot')->assertOk()->getContent();
        $this->assertStringNotContainsString('pinHash', $body);
        $this->assertStringNotContainsString('"cost"', $body);
        $this->assertStringNotContainsString('Neema', $body);
        $this->assertStringNotContainsString('Winners', $body);
        $this->assertSame(1, json_decode($body, true)['data']['parts']['pX1']['qty']);
    }

    public function test_pin_login_and_lockout(): void
    {
        $this->postJson('/api/login', ['who' => 'st1', 'pin' => '2468'])->assertOk()->assertJsonPath('me.id', 'st1');
        $this->postJson('/api/logout')->assertOk();
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['who' => 'owner', 'pin' => '1111'])->assertStatus(422);
        }
        $this->postJson('/api/login', ['who' => 'owner', 'pin' => '2580'])->assertStatus(429);
    }

    public function test_only_owner_changes_settings_and_pins_are_hashed(): void
    {
        $this->postJson('/api/login', ['who' => 'st1', 'pin' => '2468'])->assertOk();
        $this->postJson('/api/put', ['c' => 'settings', 'doc' => ['id' => 'main', 'bizName' => 'X']])->assertStatus(403);
        $this->postJson('/api/logout');
        $this->postJson('/api/login', ['who' => 'owner', 'pin' => '2580'])->assertOk();
        $this->postJson('/api/put', ['c' => 'staff', 'doc' => ['id' => 'st2', 'name' => 'Asha', 'role' => 'Cashier', 'pin' => '2468']])->assertStatus(422)->assertJsonPath('error', 'pin_taken');
        $this->postJson('/api/put', ['c' => 'staff', 'doc' => ['id' => 'st2', 'name' => 'Asha', 'role' => 'Cashier', 'pin' => '1357']])->assertOk()->assertJsonPath('doc.pin', '');
        $this->assertSame(St::pinHash('staff', '1357'), St::get('staff', 'st2')['pinHash']);
        $this->assertArrayNotHasKey('pin', St::get('staff', 'st2'));
        $this->postJson('/api/put', ['c' => 'staff', 'doc' => ['id' => 'st3', 'name' => 'Sample', 'role' => 'Cashier', 'pin' => '4444', 'sample' => true]])->assertOk();
        $this->assertArrayNotHasKey('pinHash', St::get('staff', 'st3'));
    }

    public function test_portal_needs_last_four_digits_and_shows_only_own_data(): void
    {
        $this->getJson('/api/portal/ABC123')->assertOk()->assertJsonPath('name', 'Neema')->assertJsonMissing(['phone' => '+255 712 345 678']);
        $this->postJson('/api/portal-open', ['ref' => 'ABC123', 'last4' => '0000'])->assertStatus(422);
        $res = $this->postJson('/api/portal-open', ['ref' => 'ABC123', 'last4' => '5678'])->assertOk();
        $this->assertArrayHasKey('jo1', $res->json('data.jobs'));
        $this->assertStringNotContainsString('"cost"', $res->getContent());
        $this->postJson('/api/put', ['c' => 'invoices', 'doc' => ['id' => 'in9', 'total' => 1]])->assertStatus(401);
    }
}
