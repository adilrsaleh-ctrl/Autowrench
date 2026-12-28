<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Storage for the AutoWrench app screens: one row per record (collection + id), the record itself as JSON. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aw_docs', function (Blueprint $t) {
            $t->string('col', 32);
            $t->string('id', 80);
            $t->longText('data');
            $t->unsignedBigInteger('updated_ms')->index();
            $t->boolean('deleted')->default(false);
            $t->primary(['col', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aw_docs');
    }
};
