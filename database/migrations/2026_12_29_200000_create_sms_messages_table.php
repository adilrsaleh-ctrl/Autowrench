<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sms_messages', function (Blueprint $t) {
            $t->id();
            $t->string('phone', 16);                 // 255XXXXXXXXX
            $t->string('customer_id', 40)->nullable();
            $t->string('name', 120)->nullable();
            $t->string('event', 30)->default('manual'); // welcome, booking, ready, reminder, service_due, code, manual ...
            $t->string('ref_id', 60)->nullable();       // booking / job / message the SMS is about
            $t->text('body');
            $t->unsignedTinyInteger('parts')->default(1);
            $t->boolean('unicode')->default(false);
            $t->string('status', 16)->default('queued'); // queued, scheduled, sending, sent, delivered, failed, cancelled
            $t->string('provider_id', 80)->nullable();
            $t->string('provider_status', 60)->nullable();
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->string('error', 255)->nullable();
            $t->timestamp('send_after')->nullable();
            $t->timestamp('sent_at')->nullable();
            $t->timestamp('delivered_at')->nullable();
            $t->string('created_by', 60)->nullable();
            $t->timestamps();
            $t->index(['status', 'send_after']);
            $t->index('customer_id');
            $t->index(['event', 'ref_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sms_messages');
    }
};
