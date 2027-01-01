<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The new website (shown only in preview until approved) and parts reserved online. */
class NewSiteTest extends TestCase
{
    use RefreshDatabase;

    private function customer(string $id = 'cu_a'): array
    {
        return St::save('customers', ['id' => $id, 'name' => 'Juma Hassani', 'phone' => '+255 712 345 678', 'cars' => [['make' => 'Toyota', 'model' => 'Vitz', 'plate' => 'T 123 ABC']], 'code' => 'ABC' . $id]);
    }

    public function test_the_old_site_stays_until_preview_is_opened(): void
    {
        $this->get('/')->assertOk()->assertDontSee('Preview of the new website');
        $this->get('/book')->assertOk()->assertDontSee('Register first, then book');
        $this->withCookie('aw_preview', '1')->get('/')->assertOk()->assertSee('Preview of the new website')->assertSee('night-1920.jpg');
        $this->withCookie('aw_preview', '1')->get('/book')->assertOk()->assertSee('Register first, then book');
        $this->withCookie('aw_preview', '1')->get('/parts')->assertOk()->assertSee('/app/site.js', false);
        $this->get('/preview')->assertRedirect('/')->assertCookie('aw_preview');
    }

    public function test_signed_in_customer_gets_the_live_booking_page(): void
    {
        $c = $this->customer();
        $this->withCookie('aw_preview', '1')->withSession(['aw_cust' => $c['id']])->get('/book')->assertOk()->assertSee('data-mode="book"', false);
        $this->withCookie('aw_preview', '1')->withSession(['aw_cust' => $c['id']])->get('/account')->assertOk()->assertSee('data-mode="account"', false);
    }

    public function test_reserve_checks_stock_and_price_on_the_server(): void
    {
        $c = $this->customer();
        St::save('parts', ['id' => 'pX1', 'number' => 'X1', 'type' => 'Brake pads, front', 'qty' => 1, 'price' => 85000, 'cost' => 40000]);
        St::save('parts', ['id' => 'pX2', 'number' => 'X2', 'type' => 'Oil filter', 'qty' => 0, 'price' => 15000]);
        $this->postJson('/api/reserve', ['partId' => 'pX1'])->assertStatus(401);
        $r = $this->withSession(['aw_cust' => $c['id']])->postJson('/api/reserve', ['partId' => 'pX1', 'plate' => 't 123 abc'])->assertOk()->json('reserve');
        $this->assertSame(85000.0, (float) $r['price']);
        $this->assertSame('Reserved', $r['status']);
        $this->assertSame('T 123 ABC', $r['plate']);
        $this->assertGreaterThan(St::now() + 2 * 86400000, $r['until']);
        $this->assertCount(1, array_filter(St::all('notes'), fn ($n) => $n['title'] === 'Part reserved online'));
        // the one in stock is now kept: others see it as not available
        $this->assertSame(0, (int) St::publicSnapshot()['parts']['pX1']['qty']);
        $this->assertArrayNotHasKey('cost', St::publicSnapshot()['parts']['pX1']);
        $other = $this->customer('cu_b');
        $this->withSession(['aw_cust' => $other['id']])->postJson('/api/reserve', ['partId' => 'pX1'])->assertStatus(409);
        $this->withSession(['aw_cust' => $c['id']])->postJson('/api/reserve', ['partId' => 'pX2'])->assertStatus(409);
        // only the owner of a reservation can cancel it
        $this->withSession(['aw_cust' => $other['id']])->postJson('/api/reserve-cancel', ['id' => $r['id']])->assertStatus(404);
        $this->withSession(['aw_cust' => $c['id']])->postJson('/api/reserve-cancel', ['id' => $r['id']])->assertOk();
        $this->assertSame('Cancelled', St::get('reserves', $r['id'])['status']);
        $this->assertSame(1, (int) St::publicSnapshot()['parts']['pX1']['qty']);
    }

    public function test_customer_sees_only_their_own_reservations(): void
    {
        $a = $this->customer();
        $b = $this->customer('cu_b');
        St::save('reserves', ['id' => 'rs_a', 'custId' => $a['id'], 'partId' => 'pX1', 'status' => 'Reserved', 'until' => St::now() + 1000000]);
        St::save('reserves', ['id' => 'rs_b', 'custId' => $b['id'], 'partId' => 'pX1', 'status' => 'Reserved', 'until' => St::now() + 1000000]);
        $bundle = St::customerBundle($a);
        $this->assertSame(['rs_a'], array_keys($bundle['reserves']));
        $this->assertArrayNotHasKey('reserves', St::publicSnapshot());
    }
}
