<?php

namespace Database\Seeders;

use App\Models\PartGroup;
use App\Models\PartType;
use Illuminate\Database\Seeder;

/** The 17 part groups with their sections and part types. */
class CatalogueSeeder extends Seeder
{
    public function run(): void
    {
        $groups = json_decode(file_get_contents(database_path('data/groups.json')), true);
        foreach ($groups as $gi => [$gname, $sections]) {
            $g = PartGroup::updateOrCreate(['name' => $gname], ['sort' => $gi]);
            $n = 0;
            foreach ($sections as [$section, $types]) {
                foreach ($types as $t) {
                    PartType::updateOrCreate(['name' => $t], ['part_group_id' => $g->id, 'section' => $section, 'sort' => $n++]);
                }
            }
        }
        // A home for imported parts the app cannot place yet
        $u = PartGroup::firstOrCreate(['name' => 'Unsorted'], ['sort' => 99]);
        PartType::firstOrCreate(['name' => 'Unsorted part'], ['part_group_id' => $u->id, 'section' => 'Unsorted']);
    }
}
