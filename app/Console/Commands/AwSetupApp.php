<?php

namespace App\Console\Commands;

use App\Support\AwStore as St;
use Illuminate\Console\Command;

/** One-time set-up of the app data: cost prices of the Winners order (kept on the server, never sent to the public). */
class AwSetupApp extends Command
{
    protected $signature = 'aw:setup-app';
    protected $description = 'Add the supplier cost prices to the app data (safe to run again)';

    private const WINNERS_COSTS = [
        '26296-FE080' => 20000, '04465-0K240' => 23000, '04465-42160' => 19000, '04465-42060' => 15000, '04465-12592' => 17000,
        '04466-30230' => 16000, '04465-30330' => 19000, '04466-20090' => 14000, '04466-42060' => 15000, 'CL-UNI-GRN-1L' => 3500, 'BF-UNI-DOT4-200ML' => 1500,
    ];

    public function handle(): int
    {
        $n = 0;
        foreach (self::WINNERS_COSTS as $number => $cost) {
            $id = 'p' . St::slug($number);
            $p = St::get('parts', $id) ?? ['id' => $id];
            if (empty($p['cost'])) {
                $p['cost'] = $cost;
                St::save('parts', $p);
                $n++;
            }
        }
        $this->info("Cost prices added: {$n}");
        return self::SUCCESS;
    }
}
