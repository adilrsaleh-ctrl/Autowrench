<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use App\Support\Sms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SiteTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    public function test_public_pages_open_and_can_be_found(): void
    {
        $this->get('/')->assertOk()->assertSee('application/ld+json', false)->assertSee('AutoRepair', false)->assertSee('Popular services');
        $this->get('/services')->assertOk()->assertSee('Minor service')->assertSee('TZS 60,000');
        $this->get('/parts')->assertOk()->assertSee('Brakes');
        $this->get('/contact')->assertOk();
        $this->get('/?lang=sw')->assertOk()->assertSee('Huduma maarufu');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/services');
        $this->get('/robots.txt')->assertOk()->assertSee('Disallow: /admin');
        $this->get('/admin')->assertOk()->assertSee('window.AW_SERVER=1', false);
        $this->get('/')->assertDontSee('window.AW_SERVER', false);
    }

    public function test_customer_signs_in_with_sms_code_and_sees_only_their_area(): void
    {
        St::save('customers', ['id' => 'c1', 'code' => 'AMINA1', 'name' => 'Amina Juma', 'phone' => '+255 712 345 678', 'lang' => 'en']);
        $this->get('/account')->assertRedirect('/login');

        Sms::$sent = [];
        $this->post('/login', ['phone' => '712345678'])->assertRedirect('/login/code');
        $this->assertCount(1, Sms::$sent);
        preg_match('/\b(\d{6})\b/', Sms::$sent[0]['message'], $m);

        $this->post('/login/code', ['code' => '000000'])->assertSessionHasErrors('code');
        $this->post('/login/code', ['code' => $m[1]])->assertRedirect('/account');
        $this->get('/account')->assertOk()->assertSee('#\/portal\/AMINA1', false);
        $boot = $this->getJson('/api/boot')->json();
        $this->assertSame('c1', $boot['cust']);
        $this->assertNull($boot['me']);

        $this->post('/logout')->assertRedirect('/');
        $this->get('/account')->assertRedirect('/login');
    }

    public function test_unknown_number_gets_the_same_answer_and_no_sms(): void
    {
        Sms::$sent = [];
        $this->post('/login', ['phone' => '799999999'])->assertRedirect('/login/code');
        $this->assertCount(0, Sms::$sent);
    }
}
