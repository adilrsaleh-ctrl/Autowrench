<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Customer SMS. Driver "log" writes messages to storage/logs instead of sending; "nextsms" sends through NextSMS.
    'sms' => [
        'driver' => env('SMS_DRIVER', 'log'),
        'nextsms_url' => env('NEXTSMS_URL', 'https://messaging-service.co.tz'),
        'nextsms_username' => env('NEXTSMS_USERNAME'),
        'nextsms_password' => env('NEXTSMS_PASSWORD'),
        'nextsms_token' => env('NEXTSMS_TOKEN'),
        // true: NextSMS's free test address (nothing is sent, no credit used)
        'nextsms_test' => (bool) env('NEXTSMS_TEST', false),
        'nextsms_send_path' => env('NEXTSMS_SEND_PATH', '/api/sms/v1/text/single'),
        'nextsms_reports_path' => env('NEXTSMS_REPORTS_PATH', '/api/sms/v1/reports'),
        'nextsms_balance_path' => env('NEXTSMS_BALANCE_PATH', '/api/sms/v1/balance'),
        'beem_key' => env('BEEM_API_KEY'),
        'beem_secret' => env('BEEM_SECRET_KEY'),
        'sender' => env('NEXTSMS_SENDER', env('SMS_SENDER', 'AUTOWRENCH')),
    ],

];
