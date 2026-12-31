<?php

namespace App\Console\Commands;

use App\Support\AwStore as St;
use Illuminate\Console\Command;

/**
 * Load records made from the old AutoWrench system into the app.
 * The file is JSON: {"customers": [...], "jobs": [...], ...}. Each record needs an "id".
 * A record that already exists is merged (the file's fields win), so running it twice is safe.
 * Nothing is queued or sent to customers.
 */
class AwImportDocs extends Command
{
    protected $signature = 'aw:import-docs {file} {--dry : Only count, change nothing}';

    protected $description = 'Import old-system records (customers, cars, jobs, invoices, parts...) without sending messages';

    private const ALLOWED = ['services', 'customers', 'suppliers', 'parts', 'purchases', 'jobs', 'invoices'];

    public function handle(): int
    {
        $data = json_decode((string) @file_get_contents($this->argument('file')), true);
        if (! is_array($data)) {
            $this->error('Cannot read the file.');
            return 1;
        }
        // customers already in the app with the same phone: keep that customer, add the old cars to it
        $byPhone = [];
        foreach (St::all('customers') as $c) {
            $k = preg_replace('/\D/', '', (string) ($c['phone'] ?? ''));
            if ($k !== '' && ! str_starts_with($c['id'], 'old_')) {
                $byPhone[substr($k, -9)] = $c;
            }
        }
        $remap = [];
        foreach ($data as $col => $docs) {
            if (! in_array($col, self::ALLOWED, true) || ! is_array($docs)) {
                $this->warn("Skipped: $col");
                continue;
            }
            $new = 0;
            $merged = 0;
            foreach ($docs as $doc) {
                if ($col === 'customers') {
                    $k = substr(preg_replace('/\D/', '', (string) ($doc['phone'] ?? '')), -9);
                    if ($k !== '' && isset($byPhone[$k])) {
                        $have = $byPhone[$k];
                        $plates = array_map(fn ($x) => $x['plate'] ?? '', $have['cars'] ?? []);
                        foreach ($doc['cars'] ?? [] as $car) {
                            if (! in_array($car['plate'] ?? '', $plates, true)) {
                                $have['cars'][] = $car;
                            }
                        }
                        $have['oldNo'] = $doc['oldNo'] ?? '';
                        $remap[$doc['id']] = $have['id'];
                        $doc = $have;
                    }
                } elseif (in_array($col, ['jobs', 'invoices'], true) && isset($remap[$doc['custId'] ?? ''])) {
                    $doc['custId'] = $remap[$doc['custId']];
                }
                $id = (string) ($doc['id'] ?? '');
                if (! St::validId($id)) {
                    continue;
                }
                $old = St::get($col, $id);
                $old ? $merged++ : $new++;
                if (! $this->option('dry')) {
                    St::save($col, array_merge($old ?? [], $doc));
                }
            }
            $this->line(sprintf('%-10s new %5d  updated %5d', $col, $new, $merged));
        }
        $this->info($this->option('dry') ? 'Dry run: nothing changed.' : 'Import done. No messages were sent.');
        return 0;
    }
}
