<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sale_items', function (Blueprint $table) {
            if (!Schema::hasColumn('sale_items', 'unit_cost')) {
                $table->decimal('unit_cost', 12, 2)->nullable()->after('unit_price');
            }
        });

        // Backfill unit_cost from products safely (avoiding division by zero)
        $items = DB::table('sale_items')->whereNull('unit_cost')->get();
        foreach ($items as $item) {
            $product = DB::table('products')->where('id', $item->product_id)->first();
            $cost = 0;
            if ($product && $product->batch_price !== null && $product->units_per_batch && $product->units_per_batch > 0) {
                $cost = round((float) $product->batch_price / (float) $product->units_per_batch, 2);
            }
            DB::table('sale_items')->where('id', $item->id)->update(['unit_cost' => $cost]);
        }

        Schema::table('debts', function (Blueprint $table) {
            if (!Schema::hasColumn('debts', 'store_type')) {
                $table->string('store_type', 20)->default('main')->after('debtor_id')->index();
            }
            if (!Schema::hasColumn('debts', 'sale_id')) {
                $table->foreignId('sale_id')->nullable()->after('store_type')->constrained('sales')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('debts', function (Blueprint $table) {
            if (Schema::hasColumn('debts', 'sale_id')) {
                $table->dropForeign(['sale_id']);
                $table->dropColumn('sale_id');
            }
            if (Schema::hasColumn('debts', 'store_type')) {
                $table->dropIndex(['store_type']);
                $table->dropColumn('store_type');
            }
        });

        Schema::table('sale_items', function (Blueprint $table) {
            if (Schema::hasColumn('sale_items', 'unit_cost')) {
                $table->dropColumn('unit_cost');
            }
        });
    }
};
