<?php

namespace Database\Seeders;

use App\Models\CarMake;
use App\Models\CarModel;
use App\Models\CarVariant;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** 28 makes, their models and 3,794 variants. Years and engines are from general knowledge: spot-check them. */
class CarSeeder extends Seeder
{
    public function run(): void
    {
        $rows = json_decode(file_get_contents(database_path('data/variants.json')), true);
        DB::transaction(function () use ($rows) {
            $makes = [];
            $models = [];
            $now = now();
            $batch = [];
            foreach ($rows as $v) {
                $mk = $makes[$v['make']] ??= CarMake::firstOrCreate(['name' => $v['make']])->id;
                $mdKey = $mk . '|' . $v['model'];
                $md = $models[$mdKey] ??= CarModel::firstOrCreate(['car_make_id' => $mk, 'name' => $v['model']])->id;
                $batch[] = [
                    'code' => $v['id'], 'car_model_id' => $md, 'generation' => $v['gen'] ?: null, 'chassis' => $v['chassis'] ?: $v['model'],
                    'engine' => $v['engine'] ?: null, 'fuel_size' => $v['desc'] ?: null, 'drive' => $v['drive'] ?: null,
                    'years' => $v['years'] ? str_replace('–', '-', $v['years']) : null, 'custom' => false, 'created_at' => $now, 'updated_at' => $now,
                ];
                if (count($batch) >= 500) {
                    CarVariant::upsert($batch, ['code'], ['car_model_id', 'generation', 'chassis', 'engine', 'fuel_size', 'drive', 'years', 'updated_at']);
                    $batch = [];
                }
            }
            if ($batch) {
                CarVariant::upsert($batch, ['code'], ['car_model_id', 'generation', 'chassis', 'engine', 'fuel_size', 'drive', 'years', 'updated_at']);
            }
        });
    }
}
