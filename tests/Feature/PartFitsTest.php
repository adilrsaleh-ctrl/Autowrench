<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use App\Support\PartFits;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The part_fits table and GET /api/parts-for (only the parts for the chosen car). */
class PartFitsTest extends TestCase
{
    use RefreshDatabase;

    private function rows(string $part): array
    {
        return DB::table('part_fits')->where('part_id', $part)->orderBy('variant_id')->pluck('variant_id')->all();
    }

    public function test_saving_a_part_keeps_the_table_up_to_date_and_expands_old_ids(): void
    {
        // c642 is an old merged Vitz id that stands for v2, v6 and v11
        St::save('parts', ['id' => 'pT1', 'number' => 'T1', 'type' => 'Oil filter', 'fits' => ['c642', 'v1'], 'qty' => 2, 'price' => 9000, 'cost' => 4000]);
        $this->assertSame(['v1', 'v11', 'v2', 'v6'], $this->rows('pT1'));
        St::save('parts', ['id' => 'pT1', 'number' => 'T1', 'type' => 'Oil filter', 'fits' => ['v1'], 'qty' => 2, 'price' => 9000]);
        $this->assertSame(['v1'], $this->rows('pT1'));
        St::save('parts', ['id' => 'pT1', 'number' => 'T1', 'type' => 'Oil filter', 'fits' => ['v1'], 'hidden' => true]);
        $this->assertSame([], $this->rows('pT1'));
        St::delete('parts', 'pT1');
        $this->assertSame([], $this->rows('pT1'));
    }

    public function test_rebuild_includes_built_in_numbers_and_saved_changes(): void
    {
        $b = PartFits::builtin();
        $id = array_key_first(array_filter($b, fn ($p) => !empty($p['fits']) && empty($p['universal'])));
        $this->artisan('aw:fits-rebuild')->assertSuccessful();
        $this->assertNotEmpty($this->rows($id));
        // a saved record's fits replace the built-in ones
        DB::table('aw_docs')->insert(['col' => 'parts', 'id' => $id, 'data' => json_encode(['fits' => ['v0']]), 'updated_ms' => 1, 'deleted' => false]);
        PartFits::rebuild();
        $this->assertSame(['v0'], $this->rows($id));
    }

    public function test_api_sends_only_this_cars_parts_without_private_fields(): void
    {
        St::save('parts', ['id' => 'pA', 'number' => 'A', 'type' => 'Brake pads, front', 'fits' => ['v1'], 'qty' => 5, 'price' => 30000, 'cost' => 12000, 'supplier' => 'X Ltd', 'bin' => 'A3']);
        St::save('parts', ['id' => 'pB', 'number' => 'B', 'type' => 'Brake pads, front', 'fits' => ['v2'], 'qty' => 0, 'price' => 31000]);
        St::save('parts', ['id' => 'pU', 'number' => 'U', 'type' => 'Brake fluid', 'universal' => true, 'qty' => 1, 'price' => 3000]);
        $j = $this->getJson('/api/parts-for?variant=v1')->assertOk()->json();
        $ids = array_column($j['parts'], 'id');
        $this->assertContains('pA', $ids);
        $this->assertNotContains('pB', $ids);
        $this->assertContains('pU', $ids);
        $a = collect($j['parts'])->firstWhere('id', 'pA');
        foreach (['cost', 'supplier', 'bin', 'fits'] as $k) {
            $this->assertArrayNotHasKey($k, $a);
        }
        $this->assertSame(1, (int) $a['qty']);
        // the whole model: both pads, and each says it fits only some versions
        $m = $this->getJson('/api/parts-for?make=Toyota&model=Vitz')->assertOk()->json();
        $ids = array_column($m['parts'], 'id');
        $this->assertContains('pA', $ids);
        $this->assertContains('pB', $ids);
        $this->assertTrue(collect($m['parts'])->firstWhere('id', 'pA')['some']);
        $this->assertSame([], $this->getJson('/api/parts-for?make=Nope&model=None')->json('parts'));
    }

    public function test_frame_number_finds_the_car_version(): void
    {
        $j = $this->getJson('/cars/frame?n=ACA31-5012345')->assertOk()->json();
        $this->assertSame('code', $j['kind']);
        $this->assertSame('ACA31', $j['code']);
        $this->assertSame('RAV4', $j['matches'][0][2]);
        $this->assertSame('ACA31', $this->getJson('/cars/frame?n=DBA-ACA31W')->json('code'));
        $this->assertSame('NZE121', $this->getJson('/cars/frame?n=nze1213123456')->json('code'));
        $this->assertGreaterThan(1, count($this->getJson('/cars/frame?n=NZE121-3123456')->json('matches')));
        $v = $this->getJson('/cars/frame?n=JTMBD33V005123456')->json();
        $this->assertSame(['vin', 'Toyota'], [$v['kind'], $v['make']]);
        $this->assertSame('unknown', $this->getJson('/cars/frame?n=ZZZZ-99')->json('kind'));
        $this->getJson('/cars/frame?n=AB')->assertOk()->assertJson(['kind' => 'short']);
    }
}
