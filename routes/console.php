<?php

use App\Support\SmsOutbox;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('aw:sms-run', fn () => $this->info(SmsOutbox::run() . ' SMS handled'))->purpose('Send SMS that are due');
Artisan::command('aw:sms-reports', fn () => $this->info(SmsOutbox::reports() . ' SMS delivered'))->purpose('Check which SMS arrived');
Artisan::command('aw:sms-balance', fn () => $this->info('SMS credit: ' . (SmsOutbox::checkBalance() ?? 'unknown')))->purpose('Check the SMS credit');
Artisan::command('aw:sms-reminders', fn () => $this->info(SmsOutbox::reminders() . ' reminders made'))->purpose('Make booking and service reminders');

// The server's timer runs "php artisan schedule:run" every minute.
Schedule::command('aw:sms-run')->everyMinute()->withoutOverlapping(5);
Schedule::command('aw:sms-reports')->everyTenMinutes()->withoutOverlapping(10);
Schedule::command('aw:sms-reminders')->hourly()->withoutOverlapping(30);
Schedule::command('aw:sms-balance')->dailyAt('05:00');

// Daily backup at 01:00 Tanzania time (22:00 UTC), newest 30 kept
Schedule::command('aw:backup')->dailyAt('22:00')->withoutOverlapping(60);
