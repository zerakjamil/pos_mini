<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('sales')) {
            Schema::table('sales', function (Blueprint $table) {
                if (!Schema::hasColumn('sales', 'idempotency_key')) {
                    $table->string('idempotency_key', 80)->nullable()->unique();
                }
                if (!Schema::hasColumn('sales', 'discount_amount')) {
                    $table->decimal('discount_amount', 12, 2)->default(0);
                }
                if (!Schema::hasColumn('sales', 'status')) {
                    $table->string('status', 20)->default('completed');
                }
                if (!Schema::hasColumn('sales', 'voided_at')) {
                    $table->timestamp('voided_at')->nullable();
                }
                if (!Schema::hasColumn('sales', 'voided_by')) {
                    $table->unsignedBigInteger('voided_by')->nullable();
                }
                if (!Schema::hasColumn('sales', 'void_reason')) {
                    $table->string('void_reason', 255)->nullable();
                }
            });
        }

        if (Schema::hasTable('card_sales')) {
            Schema::table('card_sales', function (Blueprint $table) {
                if (!Schema::hasColumn('card_sales', 'idempotency_key')) {
                    $table->string('idempotency_key', 80)->nullable()->unique();
                }
                if (!Schema::hasColumn('card_sales', 'status')) {
                    $table->string('status', 20)->default('completed');
                }
                if (!Schema::hasColumn('card_sales', 'voided_at')) {
                    $table->timestamp('voided_at')->nullable();
                }
                if (!Schema::hasColumn('card_sales', 'voided_by')) {
                    $table->unsignedBigInteger('voided_by')->nullable();
                }
                if (!Schema::hasColumn('card_sales', 'void_reason')) {
                    $table->string('void_reason', 255)->nullable();
                }
            });
        }

        if (!Schema::hasTable('product_stock_logs')) {
            Schema::create('product_stock_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('product_id')->constrained('products')->onDelete('cascade');
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->decimal('quantity_change', 12, 3);
                $table->decimal('stock_after', 12, 3)->nullable();
                $table->decimal('unit_cost', 12, 2)->default(0);
                $table->string('reason', 40); // sale, void, restock, expired, damaged, adjustment
                $table->string('notes', 500)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('expenses')) {
            Schema::create('expenses', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('store_type', 20)->default('main'); // main | cards
                $table->string('category', 80)->default('general');
                $table->decimal('amount', 12, 2);
                $table->string('description', 255);
                $table->date('expense_date');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('cash_closes')) {
            Schema::create('cash_closes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->date('close_date');
                $table->decimal('opening_float', 12, 2)->default(0);
                $table->decimal('main_cash_sales', 12, 2)->default(0);
                $table->decimal('card_cash_sales', 12, 2)->default(0);
                $table->decimal('debt_payments_collected', 12, 2)->default(0);
                $table->decimal('total_expenses', 12, 2)->default(0);
                $table->decimal('expected_cash', 12, 2)->default(0);
                $table->decimal('counted_cash', 12, 2)->default(0);
                $table->decimal('variance', 12, 2)->default(0);
                $table->string('notes', 500)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('audit_logs')) {
            Schema::create('audit_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('action', 60);
                $table->string('subject_type', 80)->nullable();
                $table->unsignedBigInteger('subject_id')->nullable();
                $table->text('details')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('cash_closes');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('product_stock_logs');
    }
};
