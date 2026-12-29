<?php

namespace Tests\Feature;

use App\Support\AwStore as St;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BackupTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    public function test_backup_holds_the_records_and_keeps_only_the_newest(): void
    {
        $dir = storage_path('app/backups');
        array_map('unlink', glob($dir . '/autowrench-*.json.gz') ?: []);
        St::save('customers', ['id' => 'c1', 'name' => 'Amina Juma', 'phone' => '+255 712 345 678']);
        $this->artisan('aw:backup')->assertSuccessful();
        $files = glob($dir . '/autowrench-*.json.gz');
        $this->assertCount(1, $files);
        $data = json_decode(gzdecode(file_get_contents($files[0])), true);
        $this->assertSame('Amina Juma', json_decode(collect($data['tables']['aw_docs'])->firstWhere('id', 'c1')['data'], true)['name']);
        touch($dir . '/autowrench-2000-01-01-000000.json.gz');
        $this->artisan('aw:backup', ['--keep' => 1])->assertSuccessful();
        $this->assertCount(1, glob($dir . '/autowrench-*.json.gz'));
        array_map('unlink', glob($dir . '/autowrench-*.json.gz') ?: []);
    }
}
