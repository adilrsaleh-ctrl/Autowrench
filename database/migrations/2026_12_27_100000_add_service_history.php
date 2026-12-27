<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Service history: job cards, job lines, recommendations, vehicle ownership and customer sign-in codes.
 * Only adds columns and tables. Existing data is kept; current owners are copied into vehicle_owners.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $t) {
            $t->string('phone_alt', 20)->nullable()->after('phone');
        });

        Schema::table('vehicles', function (Blueprint $t) {
            $t->string('engine', 60)->nullable()->after('year');      // e.g. "1.5 L"
            $t->string('fuel', 20)->nullable()->after('engine');      // petrol, diesel, hybrid, electric
            $t->string('transmission', 20)->nullable()->after('fuel'); // manual, automatic
        });

        Schema::create('vehicle_owners', function (Blueprint $t) {
            $t->id();
            $t->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $t->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $t->date('started_on');
            $t->date('ended_on')->nullable();                         // empty = current owner
            $t->timestamps();
            $t->index(['customer_id', 'ended_on']);
        });

        DB::table('vehicles')->orderBy('id')->each(function ($v) {
            DB::table('vehicle_owners')->insert([
                'vehicle_id' => $v->id,
                'customer_id' => $v->customer_id,
                'started_on' => substr((string) ($v->created_at ?? now()), 0, 10),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        Schema::create('job_cards', function (Blueprint $t) {
            $t->id();
            $t->string('number', 20)->unique();                       // JC-20418
            $t->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $t->foreignId('customer_id')->nullable()->constrained()->nullOnDelete(); // owner at the visit
            $t->date('visit_on');
            $t->unsignedInteger('odometer_km')->nullable();
            $t->string('title', 160);
            $t->string('work_type', 30);                              // Servicing, Brakes, Tyres and suspension, Electrical, Other
            $t->foreignId('technician_id')->nullable()->constrained('users')->nullOnDelete();
            $t->text('technician_note')->nullable();
            $t->string('status', 12)->default('draft');               // draft, open, closed
            $t->timestamp('closed_at')->nullable();
            $t->unsignedInteger('next_service_after_km')->nullable(); // chosen by staff from the oil used
            $t->unsignedInteger('next_service_km')->nullable();       // odometer + interval, saved when closed
            $t->date('next_service_on')->nullable();                  // visit date + months setting, saved when closed
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['vehicle_id', 'status', 'visit_on']);
        });

        Schema::create('job_lines', function (Blueprint $t) {
            $t->id();
            $t->foreignId('job_card_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 10)->default('part');                  // part or labour
            $t->foreignId('part_id')->nullable()->constrained()->nullOnDelete();
            $t->string('description', 200);
            $t->decimal('quantity', 10, 2)->default(1);
            $t->decimal('amount', 14, 0)->default(0);                 // line total in TZS, including VAT
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });

        Schema::create('recommendations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $t->foreignId('job_card_id')->nullable()->constrained()->nullOnDelete();
            $t->text('description');
            $t->date('done_on')->nullable();                          // empty = still outstanding
            $t->timestamps();
        });

        Schema::create('customer_login_codes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $t->string('code_hash');
            $t->timestamp('expires_at');
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->timestamp('used_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['customer_login_codes', 'recommendations', 'job_lines', 'job_cards', 'vehicle_owners'] as $t) {
            Schema::dropIfExists($t);
        }
        Schema::table('vehicles', fn (Blueprint $t) => $t->dropColumn(['engine', 'fuel', 'transmission']));
        Schema::table('customers', fn (Blueprint $t) => $t->dropColumn('phone_alt'));
    }
};
