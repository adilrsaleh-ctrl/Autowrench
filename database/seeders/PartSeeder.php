<?php

namespace Database\Seeders;

use App\Models\CarVariant;
use App\Models\Part;
use App\Models\PartType;
use App\Models\Supplier;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Built-in part numbers with the cars they fit, including the Winners / SGS order SO-234055 (stock 0, to be received). */
class PartSeeder extends Seeder
{
    public function run(): void
    {
        $rows = json_decode(file_get_contents(database_path('data/parts.json')), true);
        $types = PartType::pluck('id', 'name');
        $variants = CarVariant::whereNotNull('code')->pluck('id', 'code');
        $winners = Supplier::firstOrCreate(['name' => 'Winners / SGS Sales'], ['notes' => 'Sales order SO-234055, 12 Dec 2026']);

        DB::transaction(function () use ($rows, $types, $variants, $winners) {
            foreach ($rows as $r) {
                $part = Part::firstOrNew(['number' => strtoupper(trim($r['number']))]);
                $isNew = ! $part->exists;
                $part->fill([
                    'other_numbers' => $r['other'] ?: $part->other_numbers,
                    'part_type_id' => $types[$r['type']] ?? $types['Unsorted part'] ?? null,
                    'brand' => $r['brand'] ?: $part->brand,
                    'description' => $part->description ?: ($r['desc'] ?: null),
                    'sku' => $r['sku'] ?: $part->sku,
                    'fits_text' => $r['fitsText'] ?: $part->fits_text,
                    'source' => $r['source'] ?: $part->source,
                    'universal' => (bool) $r['universal'],
                ]);
                // never overwrite prices the shop has already changed
                if ($isNew || ! $part->cost) {
                    $part->cost = (int) $r['cost'];
                }
                if ($isNew || ! $part->price) {
                    $part->price = (int) $r['price'];
                }
                if ($r['inInventory']) {
                    $part->in_inventory = true;
                }
                if (str_contains($r['source'] ?? '', 'Winners')) {
                    $part->supplier_id ??= $winners->id;
                }
                $part->save();
                $ids = collect($r['fits'])->map(fn ($c) => $variants[$c] ?? null)->filter()->values()->all();
                if ($ids) {
                    $part->fits()->syncWithoutDetaching($ids);
                }
            }
        });
    }
}
