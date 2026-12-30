<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use App\Support\Sms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegisterTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private function form(array $o = []): array
    {
        return array_merge(['name' => 'Baraka Mushi', 'phone' => '0715 686 105', 'make' => 'Toyota', 'model' => 'Sienta', 'plate' => 't 123 abc', 'year' => '2016'], $o);
    }

    public function test_new_customer_registers_with_an_sms_code(): void
    {
        $this->get('/register')->assertOk()->assertSee('Register as a new customer')->assertSee('Sienta');
        $this->get('/login')->assertSee('/register', false);

        Sms::$sent = [];
        $this->post('/register', $this->form())->assertRedirect('/register/code');
        $this->assertCount(1, Sms::$sent);
        $this->assertSame([], St::all('customers'), 'nobody is saved before the code is typed');
        preg_match('/\b(\d{6})\b/', Sms::$sent[0]['message'], $m);

        $this->post('/register/code', ['code' => '000000'])->assertSessionHasErrors('code');
        $this->post('/register/code', ['code' => $m[1]])->assertRedirect('/account');

        $all = array_values(St::all('customers'));
        $this->assertCount(1, $all);
        $this->assertSame('+255 715 686 105', $all[0]['phone']);
        $this->assertSame('T 123 ABC', $all[0]['cars'][0]['plate']);
        $this->assertSame('Sienta', $all[0]['cars'][0]['model']);
        $this->assertSame('Website', $all[0]['source']);
        $this->assertNotEmpty(array_filter(St::all('notes'), fn ($n) => $n['title'] === 'New customer registered online'));
        $this->get('/account')->assertOk();
        $this->get('/book')->assertRedirect('/account');
    }

    public function test_existing_number_is_signed_in_not_registered_twice(): void
    {
        St::save('customers', ['id' => 'c1', 'code' => 'AMINA1', 'name' => 'Amina', 'phone' => '+255 715 686 105', 'lang' => 'en', 'cars' => []]);
        Sms::$sent = [];
        $this->post('/register', $this->form())->assertRedirect('/login/code');
        $this->assertStringContainsString('sign-in code', Sms::$sent[0]['message']);
        $this->assertCount(1, St::all('customers'));
    }

    public function test_details_are_checked(): void
    {
        Sms::$sent = [];
        $this->post('/register', $this->form(['plate' => '', 'name' => '']))->assertSessionHasErrors(['plate', 'name']);
        $this->post('/register', $this->form(['phone' => '12345']))->assertSessionHasErrors('phone');
        $this->assertCount(0, Sms::$sent);
    }
}
