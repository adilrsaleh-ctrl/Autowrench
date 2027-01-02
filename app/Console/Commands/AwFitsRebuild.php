<?php

namespace App\Console\Commands;

use App\Support\PartFits;
use Illuminate\Console\Command;

/** Fill the part_fits table again from every part (built-in numbers + saved records). Safe to run any time. */
class AwFitsRebuild extends Command
{
    protected $signature = 'aw:fits-rebuild';

    protected $description = 'Rebuild the part-to-car matches table';

    public function handle(): int
    {
        [$parts, $rows] = PartFits::rebuild();
        $this->info("$parts parts matched to cars, $rows part-and-version rows.");
        return self::SUCCESS;
    }
}
