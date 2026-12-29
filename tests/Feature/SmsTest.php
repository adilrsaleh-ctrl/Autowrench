<?php

namespace Tests\Feature;

use App\Models\SmsMessage;
use App\Support\AwStore as St;
use App\Support\SmsOutbox;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SmsTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.sms.driver' => 'nextsms', 'services.sms.nextsms_username' => 'u', 'services.sms.nextsms_password' => 'p', 'services.sms.nextsms_test' => false]);
        St::save('settings', ['id' => 'main', 'bizName' => 'AutoWrench', 'msg' => ['quietFrom' => 21, 'quietTo' => 7]]);
    }

    private function ok(string $id = 'm1')
    {
        return Http::response(['messages' => [['to' => '255712345678', 'status' => ['groupId' => 1, 'groupName' => 'PENDING', 'id' => 51, 'name' => 'ENROUTE'], 'messageId' => $id]]], 200);
    }

    public function test_sends_through_nextsms_with_sender_and_logs_it(): void
    {
        Http::fake(['messaging-service.co.tz/api/sms/v1/text/single' => $this->ok('abc')]);
        $m = SmsOutbox::queue('+255 712 345 678', 'Hello Amina', ['event' => 'manual']);
        $this->assertSame('sent', $m->status);
        $this->assertSame('abc', $m->provider_id);
        Http::assertSent(fn ($r) => $r['from'] === 'AUTOWRENCH' && $r['to'] === '255712345678' && $r['text'] === 'Hello Amina' && $r->hasHeader('Authorization', 'Basic ' . base64_encode('u:p')));
    }

    public function test_test_mode_uses_the_free_test_address_and_token_login(): void
    {
        config(['services.sms.nextsms_test' => true, 'services.sms.nextsms_token' => 'tok']);
        Http::fake(['messaging-service.co.tz/api/sms/v1/test/text/single' => $this->ok()]);
        $this->assertSame('sent', SmsOutbox::queue('712345678', 'Hi')->status);
        Http::assertSent(fn ($r) => $r->hasHeader('Authorization', 'Bearer tok'));
    }

    public function test_tries_again_after_a_server_error_but_not_after_a_rejection(): void
    {
        Http::fake(['*' => Http::sequence()->push('down', 500)->push(['messages' => [['messageId' => 'z', 'status' => ['groupName' => 'PENDING', 'name' => 'ENROUTE']]]], 200)]);
        $m = SmsOutbox::queue('712345678', 'Hi');
        $this->assertSame('queued', $m->status);
        $this->assertTrue($m->send_after->isFuture());
        $this->travel(2)->minutes();
        SmsOutbox::run();
        $this->assertSame('sent', $m->fresh()->status);
        $this->assertSame(2, $m->fresh()->attempts);
    }

    public function test_a_rejected_number_is_not_tried_again(): void
    {
        Http::fake(['*' => Http::response(['messages' => [['messageId' => 'r', 'status' => ['groupName' => 'REJECTED', 'name' => 'REJECTED_DESTINATION']]]], 200)]);
        $r = SmsOutbox::queue('712345679', 'Hi');
        $this->assertSame('failed', $r->status);
        $this->assertSame(1, $r->attempts);
    }

    public function test_reminders_wait_for_the_end_of_quiet_hours_and_respect_no_reminders(): void
    {
        Http::fake(['*' => $this->ok()]);
        $this->travelTo(Carbon::parse('2027-01-05 22:30', SmsOutbox::TZ));
        $m = SmsOutbox::queue('712345678', 'Reminder', ['event' => 'reminder', 'quiet' => true]);
        $this->assertSame('scheduled', $m->status);
        $this->assertSame('2027-01-06 07:00', $m->send_after->setTimezone(SmsOutbox::TZ)->format('Y-m-d H:i'));

        $this->travelTo(Carbon::parse('2027-01-05 09:00', SmsOutbox::TZ));
        St::save('customers', ['id' => 'c1', 'name' => 'Amina Juma', 'phone' => '+255 712 345 678', 'lang' => 'en']);
        St::save('customers', ['id' => 'c2', 'name' => 'Juma', 'phone' => '+255 712 345 600', 'noReminders' => true]);
        St::save('bookings', ['id' => 'b1', 'custId' => 'c1', 'date' => '2027-01-06', 'start' => 9.5, 'plate' => 'T 1 ABC', 'status' => 'Confirmed']);
        St::save('bookings', ['id' => 'b2', 'custId' => 'c2', 'date' => '2027-01-06', 'start' => 10, 'plate' => 'T 2 ABC', 'status' => 'Confirmed']);
        $this->assertSame(1, SmsOutbox::reminders());
        $this->assertSame(0, SmsOutbox::reminders()); // not twice
        $r = SmsMessage::where('event', 'reminder')->where('ref_id', 'b1')->first();
        $this->assertSame('scheduled', $r->status);
        $this->assertStringContainsString('tomorrow at 09:30', $r->body);
        $this->assertSame('18:00', $r->send_after->setTimezone(SmsOutbox::TZ)->format('H:i'));
    }

    public function test_owner_wording_is_used_for_reminders(): void
    {
        Http::fake(['*' => $this->ok()]);
        $this->travelTo(Carbon::parse('2027-01-05 09:00', SmsOutbox::TZ));
        St::save('settings', ['id' => 'main', 'bizName' => 'AutoWrench', 'msg' => ['tpl' => ['reminder' => ['en' => 'Hi {name}, see you tomorrow {time} with {plate}', 'sw' => '']]]]);
        St::save('customers', ['id' => 'c1', 'name' => 'Amina Juma', 'phone' => '+255 712 345 678', 'lang' => 'en']);
        St::save('bookings', ['id' => 'b1', 'custId' => 'c1', 'date' => '2027-01-06', 'start' => 9, 'plate' => 'T 1 ABC', 'status' => 'Confirmed']);
        SmsOutbox::reminders();
        $this->assertSame('Hi Amina, see you tomorrow 09:00 with T 1 ABC', SmsMessage::where('ref_id', 'b1')->value('body'));
    }

    public function test_delivery_report_and_low_credit_note(): void
    {
        Http::fake([
            '*/text/single' => $this->ok('d1'),
            '*/reports*' => Http::response(['results' => [['messageId' => 'd1', 'status' => ['groupName' => 'DELIVERED', 'name' => 'DELIVERED_TO_HANDSET']]]], 200),
            '*/balance' => Http::response(['sms_balance' => 40], 200),
        ]);
        $m = SmsOutbox::queue('712345678', 'Hi');
        $this->assertSame(1, SmsOutbox::reports());
        $this->assertSame('delivered', $m->fresh()->status);
        $this->assertSame(40, SmsOutbox::checkBalance());
        $this->assertCount(1, array_filter(St::all('notes'), fn ($n) => ($n['title'] ?? '') === 'SMS credit is low'));
        SmsOutbox::checkBalance();
        $this->assertCount(1, array_filter(St::all('notes'), fn ($n) => ($n['title'] ?? '') === 'SMS credit is low'));
    }

    public function test_only_signed_in_staff_with_permission_can_send(): void
    {
        Http::fake(['*' => $this->ok()]);
        $this->postJson('/api/sms/send', ['phone' => '712345678', 'text' => 'Hi'])->assertStatus(403);
        $this->withSession(['aw_me' => ['id' => 'owner', 'owner' => true, 'role' => 'Owner']])
            ->postJson('/api/sms/send', ['phone' => '712345678', 'text' => 'Hi', 'event' => 'manual'])->assertOk()->assertJsonPath('sms.status', 'sent');
        St::save('staff', ['id' => 's1', 'name' => 'Asha', 'role' => 'Cashier', '_perms' => ['sell']]);
        $this->withSession(['aw_me' => ['id' => 's1', 'owner' => false, 'role' => 'Cashier']])
            ->postJson('/api/sms/send', ['phone' => '712345678', 'text' => 'Hi'])->assertStatus(403);
        $this->withSession(['aw_me' => ['id' => 'owner', 'owner' => true, 'role' => 'Owner']])
            ->getJson('/api/sms/log')->assertOk()->assertJsonPath('rows.0.text', 'Hi');
    }
}
