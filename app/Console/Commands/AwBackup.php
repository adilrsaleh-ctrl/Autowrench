<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Daily backup: every table that holds the business's records, as one gzip JSON file in storage/app/backups
 * (outside the website folder, so it can't be downloaded from the internet). The newest 30 are kept.
 */
class AwBackup extends Command
{
    protected $signature = 'aw:backup {--keep=30}';

    protected $description = 'Back up all AutoWrench records';

    public const TABLES = ['aw_docs', 'sms_messages', 'users', 'roles', 'permissions', 'model_has_roles', 'model_has_permissions', 'role_has_permissions'];

    public function handle(): int
    {
        $dir = storage_path('app/backups');
        if (! is_dir($dir)) {
            mkdir($dir, 0700, true);
        }
        $name = 'autowrench-' . now('Africa/Dar_es_Salaam')->format('Y-m-d-His') . '.json.gz';
        $path = $dir . '/' . $name;
        $gz = gzopen($path, 'wb6');
        gzwrite($gz, '{"made":' . json_encode(now()->toIso8601String()) . ',"tables":{');
        $rows = 0;
        $first = true;
        foreach (self::TABLES as $t) {
            if (! Schema::hasTable($t)) {
                continue;
            }
            gzwrite($gz, ($first ? '' : ',') . json_encode($t) . ':[');
            $first = false;
            $n = 0;
            foreach (DB::table($t)->orderByRaw('1')->cursor() as $r) {
                gzwrite($gz, ($n ? ',' : '') . json_encode($r, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
                $n++;
            }
            gzwrite($gz, ']');
            $rows += $n;
        }
        gzwrite($gz, '}}');
        gzclose($gz);
        chmod($path, 0600);

        $files = glob($dir . '/autowrench-*.json.gz') ?: [];
        rsort($files);
        foreach (array_slice($files, max(1, (int) $this->option('keep'))) as $old) {
            @unlink($old);
        }
        $this->info("Backup saved: $name ($rows records, " . round(filesize($path) / 1024) . ' KB)');
        return self::SUCCESS;
    }
}
