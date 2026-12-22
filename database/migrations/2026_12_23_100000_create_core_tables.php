<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key', 80)->primary();
            $t->json('value')->nullable();
            $t->timestamps();
        });

        Schema::create('bays', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60);
            $t->boolean('active')->default(true);
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });

        Schema::create('car_makes', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60)->unique();
            $t->timestamps();
        });
        Schema::create('car_models', function (Blueprint $t) {
            $t->id();
            $t->foreignId('car_make_id')->constrained()->cascadeOnDelete();
            $t->string('name', 80);
            $t->unique(['car_make_id', 'name']);
            $t->timestamps();
        });
        Schema::create('car_variants', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->nullable()->unique();      // id from the built-in list (v12, c345)
            $t->foreignId('car_model_id')->constrained()->cascadeOnDelete();
            $t->string('generation', 80)->nullable();
            $t->string('chassis', 80);
            $t->string('engine', 255)->nullable();
            $t->string('fuel_size', 120)->nullable();           // e.g. "1.5 petrol"
            $t->string('drive', 40)->nullable();
            $t->string('years', 40)->nullable();
            $t->boolean('custom')->default(false);              // added by the shop
            $t->timestamps();
            $t->index('chassis');
        });

        Schema::create('customers', function (Blueprint $t) {
            $t->id();
            $t->string('code', 10)->unique();
            $t->string('name', 120);
            $t->string('phone', 20)->unique();
            $t->string('email', 160)->nullable();
            $t->string('locale', 5)->default('sw');              // message language
            $t->text('notes')->nullable();
            $t->decimal('total_spent', 14, 0)->default(0);       // kept up to date by bills
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index('name');
        });
        Schema::create('vehicles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $t->string('plate', 20);
            $t->foreignId('car_variant_id')->nullable()->constrained()->nullOnDelete();
            $t->string('make', 60)->nullable();
            $t->string('model', 80)->nullable();
            $t->string('year', 10)->nullable();
            $t->string('vin', 40)->nullable();
            $t->string('colour', 30)->nullable();
            $t->timestamps();
            $t->index('plate');
        });

        Schema::create('part_groups', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80)->unique();
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });
        Schema::create('part_types', function (Blueprint $t) {
            $t->id();
            $t->foreignId('part_group_id')->constrained()->cascadeOnDelete();
            $t->string('section', 80)->nullable();               // sub heading inside the group
            $t->string('name', 120)->unique();
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });
        Schema::create('suppliers', function (Blueprint $t) {
            $t->id();
            $t->string('name', 160);
            $t->string('contact', 120)->nullable();
            $t->string('phone', 30)->nullable();
            $t->string('email', 160)->nullable();
            $t->string('payment_1', 60)->nullable();
            $t->string('payment_1_details', 255)->nullable();
            $t->string('payment_2', 60)->nullable();
            $t->string('payment_2_details', 255)->nullable();
            $t->text('notes')->nullable();
            $t->timestamps();
        });
        Schema::create('parts', function (Blueprint $t) {
            $t->id();
            $t->string('number', 60)->unique();
            $t->string('number_key', 60)->index();               // number without spaces/dashes, for search
            $t->string('other_numbers', 255)->nullable();
            $t->foreignId('part_type_id')->nullable()->constrained()->nullOnDelete();
            $t->string('brand', 80)->nullable();
            $t->text('description')->nullable();
            $t->string('bin_location', 60)->nullable();
            $t->string('photo')->nullable();
            $t->string('sku', 60)->nullable();
            $t->decimal('cost', 14, 0)->default(0);
            $t->decimal('price', 14, 0)->default(0);
            $t->integer('qty')->default(0);
            $t->boolean('alert_on')->default(false);
            $t->integer('alert_qty')->default(0);
            $t->boolean('in_inventory')->default(false);
            $t->boolean('universal')->default(false);
            $t->text('fits_text')->nullable();                   // supplier's application text
            $t->string('source', 255)->nullable();
            $t->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
        });
        Schema::create('car_variant_part', function (Blueprint $t) {
            $t->foreignId('part_id')->constrained()->cascadeOnDelete();
            $t->foreignId('car_variant_id')->constrained()->cascadeOnDelete();
            $t->primary(['part_id', 'car_variant_id']);
        });
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('part_id')->constrained()->cascadeOnDelete();
            $t->integer('change');                                // + in, - out
            $t->integer('qty_after');
            $t->string('reason', 30);                             // count, purchase, sale, return, damage, workshop
            $t->decimal('unit_cost', 14, 0)->nullable();
            $t->string('note', 255)->nullable();
            $t->nullableMorphs('source');                         // bill, purchase... later
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('services', function (Blueprint $t) {
            $t->id();
            $t->string('category', 60);
            $t->string('name', 160);
            $t->unsignedSmallInteger('minutes')->default(30);
            $t->decimal('price', 14, 0)->default(0);
            $t->json('bay_ids')->nullable();                      // null = all bays
            $t->json('part_types')->nullable();                   // part types usually needed
            $t->boolean('active')->default(true);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['services', 'stock_movements', 'car_variant_part', 'parts', 'suppliers', 'part_types', 'part_groups', 'vehicles', 'customers', 'car_variants', 'car_models', 'car_makes', 'bays', 'settings'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
