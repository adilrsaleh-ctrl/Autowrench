<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/** Only for local tests. Never run on the live server. */
class LocalTestSeeder extends Seeder
{
    public function run(): void
    {
        abort_if(app()->isProduction(), 403, 'Not on the live server.');
        User::updateOrCreate(['phone' => '+255 700 000 001'], ['name' => 'Adil (test owner)', 'email' => 'owner@test.local', 'password' => 'owner-test-123', 'role' => 'Owner', 'is_owner' => true]);
        $c = User::updateOrCreate(['phone' => '+255 700 000 002'], ['name' => 'Asha (test cashier)', 'password' => 'cashier-test-123', 'role' => 'Cashier']);
        $c->syncRoles(['Cashier']);
        $t = User::updateOrCreate(['phone' => '+255 700 000 003'], ['name' => 'Musa (test technician)', 'password' => 'tech-test-123', 'role' => 'Technician']);
        $t->syncRoles(['Technician']);
    }
}
