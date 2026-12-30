<?php

use App\Http\Controllers\{
    CardController,
    CashierController,
    CategoryController,
    DashboardController,
    DataTransferController,
    DebtController,
    DebtorController,
    DebtPaymentController,
    OperationsController,
    PrinterController,
    ProductController,
    ReportsController,
    SalesController,
    StoreSettingsController
};
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    if (!auth()->check()) {
        return redirect()->route('login');
    }
    return auth()->user()->isCashier()
        ? redirect()->route('cashier')
        : redirect()->route('dashboard');
});

Route::middleware(['auth', 'verified'])->group(function () {
    // Accessible to both Admin (Supervisor) and Cashier (counter operations only)
    Route::get('/products', [ProductController::class, 'index'])->name('product.index');
    Route::get('/sales', [SalesController::class, 'index'])->name('sales.index');
    Route::post('/sales/print-direct', [PrinterController::class, 'printDirect'])->name('sales.print-direct');
    Route::get('/sales/receipt/{transactionNumber}', [SalesController::class, 'getByTransactionNumber'])->name('sales.receipt');
    Route::get('/sales/{sale}', [SalesController::class, 'show'])->name('sales.show');
    Route::get('/cashier', [ProductController::class, 'cashier'])->name('cashier');
    Route::post('/sales', [SalesController::class, 'store'])->name('sales.store');

    // Card Cashier (counter selling only; profit & cost stripped for cashiers)
    Route::get('/cards/cashier', [CardController::class, 'cashier'])->name('cards.cashier');
    Route::post('/cards/sell', [CardController::class, 'sell'])->name('cards.sell');
    Route::post('/cards/transfer', [CardController::class, 'sendMoney'])->name('cards.transfer');

    // Quick-add customer name during credit checkout (no access to ledger/edit/delete)
    Route::post('debtors', [DebtorController::class, 'store'])->name('debtors.store');

    // Admin / Supervisor ONLY (dashboard profits, debtor ledger, cost prices, reports, inventory edits, staff accounts, settings, import/export)
    Route::middleware(['role:supervisor'])->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

        // Debtor accounts & debt maintenance (Main Store & Card Store)
        Route::resource('debtors', DebtorController::class)->except(['store']);
        Route::post('debtors/{debtor}/pay', [DebtorController::class, 'recordPayment'])->name('debtors.pay');
        Route::post('debtors/{debtor}/add-debt', [DebtorController::class, 'addDebt'])->name('debtors.add-debt');
        Route::resource('debts', DebtController::class);

        Route::resource('payments', DebtPaymentController::class)
            ->except(['index', 'create', 'store']);
        Route::get('debts/{debt}/payments', [DebtPaymentController::class, 'index'])
            ->name('debts.payments.index');
        Route::get('debts/{debt}/payments/create', [DebtPaymentController::class, 'create'])
            ->name('debts.payments.create');
        Route::post('debts/{debt}/payments', [DebtPaymentController::class, 'store'])
            ->name('debts.payments.store');

        Route::post('/sales/{sale}/void', [SalesController::class, 'void'])->name('sales.void');

        // Card Store management (cost prices, stock, profit, debts admin)
        Route::prefix('cards')->name('cards.')->group(function () {
            Route::get('/', [CardController::class, 'index'])->name('index');
            Route::post('/', [CardController::class, 'store'])->name('store');
            Route::put('/transfer-services', [CardController::class, 'updateTransferServices'])->name('transfer-services.update');
            Route::put('/{card}', [CardController::class, 'update'])->name('update');
            Route::post('/{card}/restock', [CardController::class, 'restock'])->name('restock');
            Route::delete('/{card}', [CardController::class, 'destroy'])->name('destroy');
            Route::get('/sales', [CardController::class, 'sales'])->name('sales');
            Route::post('/sales/{cardSale}/void', [CardController::class, 'voidSale'])->name('sales.void');
            Route::get('/debts', [CardController::class, 'debts'])->name('debts');
        });

        // Product Management
        Route::get('/products/create', [ProductController::class, 'create'])->name('product.create');
        Route::post('/products', [ProductController::class, 'store'])->name('product.store');
        Route::get('/products/{product}/edit', [ProductController::class, 'edit'])->name('product.edit');
        Route::put('/products/{product}', [ProductController::class, 'update'])->name('product.update');
        Route::delete('/products/{product}', [ProductController::class, 'destroy'])->name('product.destroy');

        // Staff / Cashiers Management
        Route::resource('cashiers-management', CashierController::class);

        // Profit Reports (Main Store partners vs Card Store owner)
        Route::get('/reports', [ReportsController::class, 'index'])->name('reports.index');

        // Categories
        Route::resource('categories', CategoryController::class);

        // Daily Cash Close (Z-Report), Expenses & Audit Log
        Route::get('/operations', [OperationsController::class, 'index'])->name('operations.index');
        Route::post('/operations/expenses', [OperationsController::class, 'storeExpense'])->name('operations.expenses.store');
        Route::delete('/operations/expenses/{expense}', [OperationsController::class, 'destroyExpense'])->name('operations.expenses.destroy');
        Route::post('/operations/close-day', [OperationsController::class, 'closeDay'])->name('operations.close-day');

        // Store & Partners
        Route::get('/settings/store', [StoreSettingsController::class, 'edit'])->name('settings.store');
        Route::put('/settings/store', [StoreSettingsController::class, 'update'])->name('settings.store.update');
        Route::get('/settings/printer/status', [PrinterController::class, 'status'])->name('settings.printer.status');
        Route::post('/settings/printer/test', [PrinterController::class, 'testPrint'])->name('settings.printer.test');

        // Store Data Import / Export (Move catalog or full store to another market)
        Route::get('/data-transfer', [DataTransferController::class, 'index'])->name('data-transfer.index');
        Route::get('/data-transfer/export/json', [DataTransferController::class, 'exportJson'])->name('data-transfer.export.json');
        Route::get('/data-transfer/export/csv/{type}', [DataTransferController::class, 'exportCsv'])->name('data-transfer.export.csv');
        Route::post('/data-transfer/preview', [DataTransferController::class, 'preview'])->name('data-transfer.preview');
        Route::post('/data-transfer/import', [DataTransferController::class, 'importJson'])->name('data-transfer.import');
    });
});

require __DIR__ . '/auth.php';
require __DIR__ . '/settings.php';
