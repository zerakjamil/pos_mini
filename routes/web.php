<?php

use App\Http\Controllers\{
    CardController,
    CashierController,
    CategoryController,
    DashboardController,
    DebtController,
    DebtorController,
    DebtPaymentController,
    ProductController,
    ReportsController,
    SafeAccountController,
    SafeTransactionController,
    SalesController,
    StoreSettingsController,
    UserController
};
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return auth()->check() ? redirect()->route('dashboard') : redirect()->route('login');
});

Route::get('/home', function () {
    return Inertia::render('Home');
})->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Main Store
    Route::get('/products', [ProductController::class, 'index'])->name('product.index');
    Route::get('/sales', [SalesController::class, 'index'])->name('sales.index');
    Route::get('/sales/{sale}', [SalesController::class, 'show'])->name('sales.show');
    Route::get('/cashier', [ProductController::class, 'cashier'])->name('cashier');
    Route::post('/sales', [SalesController::class, 'store'])->name('sales.store');

    // Card Store (separate pocket-money business & separate credit ledger)
    Route::prefix('cards')->name('cards.')->group(function () {
        Route::get('/', [CardController::class, 'index'])->name('index');
        Route::post('/', [CardController::class, 'store'])->name('store');
        Route::put('/{card}', [CardController::class, 'update'])->name('update');
        Route::post('/{card}/restock', [CardController::class, 'restock'])->name('restock');
        Route::delete('/{card}', [CardController::class, 'destroy'])->name('destroy');

        Route::get('/cashier', [CardController::class, 'cashier'])->name('cashier');
        Route::post('/sell', [CardController::class, 'sell'])->name('sell');
        Route::get('/sales', [CardController::class, 'sales'])->name('sales');
        Route::get('/debts', [CardController::class, 'debts'])->name('debts');
    });

    // Shared customer directory + dual-ledger debts (store_type: main | cards)
    Route::resource('debtors', DebtorController::class);
    Route::resource('debts', DebtController::class);

    Route::resource('payments', DebtPaymentController::class)
        ->except(['index', 'create', 'store']);

    Route::get('debts/{debt}/payments', [DebtPaymentController::class, 'index'])
        ->name('debts.payments.index');
    Route::get('debts/{debt}/payments/create', [DebtPaymentController::class, 'create'])
        ->name('debts.payments.create');
    Route::post('debts/{debt}/payments', [DebtPaymentController::class, 'store'])
        ->name('debts.payments.store');

    // Supervisor routes (properly nested inside auth + verified)
    Route::middleware(['role:supervisor'])->group(function () {
        Route::get('/products/create', [ProductController::class, 'create'])->name('product.create');
        Route::post('/products', [ProductController::class, 'store'])->name('product.store');
        Route::get('/products/{product}/edit', [ProductController::class, 'edit'])->name('product.edit');
        Route::put('/products/{product}', [ProductController::class, 'update'])->name('product.update');
        Route::delete('/products/{product}', [ProductController::class, 'destroy'])->name('product.destroy');
        Route::get('/products/{product}', [ProductController::class, 'show'])->name('product.show');

        Route::resource('cashiers-management', CashierController::class);
        Route::get('/reports', [ReportsController::class, 'index'])->name('reports.index');
        Route::resource('categories', CategoryController::class);
        Route::resource('users', UserController::class);

        Route::resource('safe-accounts', SafeAccountController::class);
        Route::resource('safe-transactions', SafeTransactionController::class);

        Route::get('/my-account/{accountNumber}', [SafeAccountController::class, 'myAccount'])
            ->name('my-account');
        Route::post('/transfer-funds', [SafeTransactionController::class, 'transferFunds'])
            ->name('transfer-funds');

        Route::get('/settings/store', [StoreSettingsController::class, 'edit'])->name('settings.store');
        Route::put('/settings/store', [StoreSettingsController::class, 'update'])->name('settings.store.update');
    });
});

require __DIR__ . '/auth.php';
require __DIR__ . '/settings.php';
