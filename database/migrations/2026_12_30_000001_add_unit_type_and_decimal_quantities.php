<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::disableForeignKeyConstraints();

        try {
            Schema::table('products', function (Blueprint $table) {
                if (!Schema::hasColumn('products', 'unit_type')) {
                    $table->string('unit_type', 16)->default('piece')->after('name');
                }
            });

            Schema::table('products', function (Blueprint $table) {
                $table->decimal('stock', 12, 3)->default(0)->change();
                $table->decimal('reorder_level', 12, 3)->nullable()->change();
                $table->decimal('units_per_batch', 12, 3)->nullable()->change();
            });

            Schema::table('sale_items', function (Blueprint $table) {
                if (!Schema::hasColumn('sale_items', 'unit_type')) {
                    $table->string('unit_type', 16)->default('piece')->after('product_name');
                }
            });

            Schema::table('sale_items', function (Blueprint $table) {
                $table->decimal('quantity', 12, 3)->change();
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }

    public function down(): void
    {
        Schema::disableForeignKeyConstraints();

        try {
            Schema::table('sale_items', function (Blueprint $table) {
                if (Schema::hasColumn('sale_items', 'unit_type')) {
                    $table->dropColumn('unit_type');
                }
                $table->integer('quantity')->change();
            });

            Schema::table('products', function (Blueprint $table) {
                if (Schema::hasColumn('products', 'unit_type')) {
                    $table->dropColumn('unit_type');
                }
                $table->integer('stock')->default(0)->change();
                $table->integer('reorder_level')->nullable()->change();
                $table->integer('units_per_batch')->nullable()->change();
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }
};
