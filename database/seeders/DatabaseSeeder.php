<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/** Starting data only: no sample customers or bills. Safe to run again (it updates, never duplicates). */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            RolesSeeder::class,
            SettingsSeeder::class,
            CatalogueSeeder::class,
            CarSeeder::class,
            PartSeeder::class,
            ServiceSeeder::class,
        ]);
    }
}
