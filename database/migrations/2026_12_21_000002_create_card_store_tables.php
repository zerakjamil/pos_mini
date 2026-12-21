<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cards', function (Blueprint $table) {
            $table->id();
            $table->string('provider');
            $table->string('name');
            $table->integer('denomination')->nullable();
            $table->decimal('cost_price', 12, 2);
            $table->decimal('sell_price', 12, 2);
            $table->integer('stock')->default(0);
            $table->integer('reorder_level')->default(5);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['provider', 'is_active']);
        });

        Schema::create('card_sales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('debtor_id')->nullable()->constrained('debtors')->nullOnDelete();
            $table->string('transaction_number')->unique();
            $table->decimal('total_amount', 12, 2);
            $table->decimal('total_cost', 12, 2);
            $table->decimal('total_profit', 12, 2);
            $table->decimal('amount_paid', 12, 2)->default(0);
            $table->decimal('change_amount', 12, 2)->default(0);
            $table->string('payment_status', 20)->default('paid'); // paid, partial, debt
            $table->string('customer_name')->nullable();
            $table->string('customer_phone')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('created_at');
            $table->index('payment_status');
        });

        Schema::create('card_sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('card_sale_id')->constrained('card_sales')->cascadeOnDelete();
            $table->foreignId('card_id')->nullable()->constrained('cards')->nullOnDelete();
            $table->string('provider');
            $table->string('card_name');
            $table->integer('quantity');
            $table->decimal('cost_price', 12, 2);
            $table->decimal('sell_price', 12, 2);
            $table->decimal('subtotal', 12, 2);
            $table->decimal('profit', 12, 2);
            $table->text('serial_or_pin')->nullable();
            $table->timestamps();
        });

        Schema::create('card_stock_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('card_id')->constrained('cards')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->integer('quantity_change');
            $table->decimal('unit_cost', 12, 2)->nullable();
            $table->string('reason', 30); // restock, sale, adjustment
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::table('debts', function (Blueprint $table) {
            if (!Schema::hasColumn('debts', 'card_sale_id')) {
                $table->foreignId('card_sale_id')->nullable()->after('sale_id')->constrained('card_sales')->nullOnDelete();
            }
        });

        Schema::create('store_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::table('debts', function (Blueprint $table) {
            if (Schema::hasColumn('debts', 'card_sale_id')) {
                $table->dropForeign(['card_sale_id']);
                $table->dropColumn('card_sale_id');
            }
        });

        Schema::dropIfExists('store_settings');
        Schema::dropIfExists('card_stock_logs');
        Schema::dropIfExists('card_sale_items');
        Schema::dropIfExists('card_sales');
        Schema::dropIfExists('cards');
    }
};
