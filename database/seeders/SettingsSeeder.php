<?php

namespace Database\Seeders;

use App\Models\Bay;
use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingsSeeder extends Seeder
{
    public function run(): void
    {
        foreach (Setting::DEFAULTS as $k => $v) {
            Setting::firstOrCreate(['key' => $k], ['value' => $v]);
        }
        if (! Bay::exists()) {
            foreach (['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4'] as $i => $name) {
                Bay::create(['name' => $name, 'sort' => $i]);
            }
        }
    }
}
