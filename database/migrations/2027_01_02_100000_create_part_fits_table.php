<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** One row per part and car version it fits, so "parts for this car" is one quick look-up. Filled by App\Support\PartFits. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('part_fits', function (Blueprint $t) {
            $t->string('part_id', 80);
            $t->string('variant_id', 40);
            $t->primary(['part_id', 'variant_id']);
            $t->index('variant_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('part_fits');
    }
};
