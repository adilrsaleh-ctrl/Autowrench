<?php

namespace Database\Seeders;

use App\Models\Service;
use Illuminate\Database\Seeder;

/** Services with times and labour prices from Adil's list. Prices can be changed in Services. */
class ServiceSeeder extends Seeder
{
    public function run(): void
    {
        foreach (json_decode(file_get_contents(database_path('data/services.json')), true) as $s) {
            Service::firstOrCreate(['name' => $s['name']], [
                'category' => $s['cat'], 'minutes' => $s['minutes'], 'price' => $s['price'],
                'bay_ids' => null, 'part_types' => $s['parts'] ?: null, 'active' => true,
            ]);
        }
    }
}
