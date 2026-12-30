<?php

use App\Models\Card;
use App\Models\Cashier;
use App\Models\Category;
use App\Models\Debt;
use App\Models\Debtor;
use App\Models\Product;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->admin = User::factory()->create([
        'email' => 'boss@test.local',
        'role' => 'supervisor',
        'email_verified_at' => now(),
    ]);
});

test('admin can create cashier account and cashier is restricted to counter pages', function () {
    $this->actingAs($this->admin)
        ->post(route('cashiers-management.store'), [
            'name' => 'Counter Staff',
            'email' => 'staff@test.local',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])
        ->assertRedirect(route('cashiers-management.index'));

    $cashier = Cashier::where('email', 'staff@test.local')->firstOrFail();
    $staffUser = User::where('email', 'staff@test.local')->firstOrFail();

    expect($staffUser->role)->toBe('cashier');
    expect($staffUser->isCashier())->toBeTrue();
    expect($staffUser->email_verified_at)->not->toBeNull();

    // Cashier can access counter screens
    $this->actingAs($staffUser)->get(route('cashier'))->assertOk();
    $this->actingAs($staffUser)->get(route('product.index'))->assertOk();
    $this->actingAs($staffUser)->get(route('sales.index'))->assertOk();

    // Card cashier loads without leaking cost or profit to cashier
    Card::create([
        'provider' => 'Korek',
        'name' => 'Korek 5000',
        'cost_price' => 4800,
        'sell_price' => 5250,
        'stock' => 10,
    ]);
    $this->actingAs($staffUser)->get(route('cards.cashier'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('canViewProfit', false)
            ->where('cards.0.cost_price', null)
            ->where('cards.0.unit_profit', null)
            ->where('todayStats.profit', null)
            ->where('todayStats.cost', null)
            ->where('todayStats.outstanding_debt', null)
        );

    // Cashier CANNOT access admin/profit/debtor-maintenance/staff/settings/data-transfer screens
    $this->actingAs($staffUser)->get(route('dashboard'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('debtors.index'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('debts.index'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('reports.index'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('product.create'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('cashiers-management.index'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('cards.index'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('settings.store'))->assertRedirect(route('cashier'));
    $this->actingAs($staffUser)->get(route('data-transfer.index'))->assertRedirect(route('cashier'));

    // Deactivating cashier blocks login and hides account from quick-pick login screen
    $cashier->update(['status' => 'inactive']);
    $this->post('/logout');
    $this->get('/login')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('accounts', 1)
            ->where('accounts.0.email', 'boss@test.local')
        );
    $this->post('/login', ['email' => 'staff@test.local', 'password' => 'secret123'])
        ->assertSessionHasErrors('email');
});

test('product box cost computes unit cost, unit profit/loss, and box profit/loss accurately', function () {
    $cat = Category::create(['name' => 'Snacks', 'active' => true]);

    Product::create([
        'name' => 'Cake Box',
        'category_id' => $cat->id,
        'batch_price' => 12000,
        'units_per_batch' => 24, // 500 IQD per piece
        'price' => 250,          // loss of 250/pc, -6000/box
        'stock' => 24,
    ]);

    $this->actingAs($this->admin)
        ->get(route('product.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.0.unit_cost', 500)
            ->where('products.0.unit_profit', -250)
            ->where('products.0.box_profit', -6000)
        );
});

test('name-only debtor ledger supports adding debts, lump-sum repayments, and chronological timeline', function () {
    $this->actingAs($this->admin)
        ->post(route('debtors.store'), ['name' => 'Hawar Rawanduz'])
        ->assertRedirect();

    $debtor = Debtor::where('name', 'Hawar Rawanduz')->firstOrFail();

    $this->actingAs($this->admin)
        ->post(route('debtors.add-debt', $debtor->id), [
            'store_type' => 'main',
            'amount' => 10000,
            'description' => 'Cake & tea',
        ]);

    $this->actingAs($this->admin)
        ->post(route('debtors.add-debt', $debtor->id), [
            'store_type' => 'main',
            'amount' => 15000,
            'description' => 'Groceries',
        ]);

    // Repay 12,000 IQD -> clears first 10k debt and takes 2k off second debt
    $this->actingAs($this->admin)
        ->post(route('debtors.pay', $debtor->id), [
            'store_type' => 'main',
            'amount' => 12000,
            'notes' => 'Salary payment',
        ])
        ->assertSessionHas('success');

    expect((float) $debtor->debts()->sum('balance'))->toBe(13000.0);

    $this->actingAs($this->admin)
        ->get(route('debtors.show', $debtor->id))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('timeline', 4) // 2 debts + 2 split payment records
        );
});

test('catalog export and import transfers categories, products, and cards to a second store', function () {
    $cat = Category::create(['name' => 'Drinks', 'active' => true]);
    Product::create([
        'name' => 'Water 500ml',
        'barcode' => '111222333',
        'category_id' => $cat->id,
        'batch_price' => 3000,
        'units_per_batch' => 12,
        'price' => 500,
        'stock' => 24,
    ]);
    Card::create([
        'provider' => 'Zain',
        'name' => 'Zain 5000',
        'cost_price' => 4800,
        'sell_price' => 5250,
        'stock' => 5,
    ]);

    $resp = $this->actingAs($this->admin)
        ->get(route('data-transfer.export.json', ['scope' => 'catalog']))
        ->assertOk();

    $json = $resp->streamedContent();
    $decoded = json_decode($json, true);
    expect($decoded['format'])->toBe('pos-mini-export');
    expect($decoded['data']['products'])->toHaveCount(1);
    expect($decoded['data']['cards'])->toHaveCount(1);

    // Wipe catalog to simulate Market #2
    Product::query()->delete();
    Category::query()->delete();
    Card::query()->delete();

    $tmp = \Illuminate\Http\UploadedFile::fake()->createWithContent('market1.json', $json);

    $this->actingAs($this->admin)
        ->post(route('data-transfer.import'), ['file' => $tmp, 'mode' => 'merge'])
        ->assertSessionHas('success');

    expect(Category::count())->toBe(1);
    expect(Product::where('barcode', '111222333')->count())->toBe(1);
    expect(Card::where('name', 'Zain 5000')->count())->toBe(1);
});

test('dynamic receipt threshold and paper width persist in settings and share globally', function () {
    // Default is 5000 IQD and 80mm
    $this->actingAs($this->admin)
        ->get(route('settings.store'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('receiptMinAmount', 5000)
            ->where('receiptPaperWidth', '80mm')
            ->where('storeInfo.receiptMinAmount', 5000)
            ->where('storeInfo.receiptPaperWidth', '80mm')
        );

    // Admin updates to 10,000 IQD and 58mm narrow thermal paper
    $this->actingAs($this->admin)
        ->put(route('settings.store.update'), [
            'store_name' => 'Rawanduz Market',
            'store_phone' => '07500000000',
            'store_address' => 'Main Road',
            'receipt_min_amount' => 10000,
            'receipt_paper_width' => '58mm',
            'partners' => [['name' => 'Muhammad', 'percent' => 100]],
        ])
        ->assertRedirect();

    $this->actingAs($this->admin)
        ->get(route('cashier'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('storeInfo.receiptMinAmount', 10000)
            ->where('storeInfo.receiptPaperWidth', '58mm')
        );
});

test('login page lists active admin and cashier accounts for quick switching', function () {
    $this->actingAs($this->admin)->post(route('cashiers-management.store'), [
        'name' => 'Mustafa',
        'email' => 'mustafa@test.local',
        'password' => 'pass1234',
        'password_confirmation' => 'pass1234',
    ]);

    $this->post('/logout');

    $this->get('/login')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('accounts', 2)
            ->where('accounts.0.role', 'supervisor')
            ->where('accounts.1.name', 'Mustafa')
            ->where('accounts.1.role', 'cashier')
        );
});

test('checkout flashes receipt payload and web receipt endpoint returns authenticated json', function () {
    $cat = Category::create(['name' => 'General', 'active' => true]);
    $product = Product::create([
        'name' => 'Test Juice',
        'category_id' => $cat->id,
        'batch_price' => 6000,
        'units_per_batch' => 12,
        'price' => 3000,
        'stock' => 20,
    ]);

    $resp = $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [[
                'id' => (string) $product->id,
                'name' => $product->name,
                'quantity' => 2,
                'price' => 3000,
                'subtotal' => 6000,
            ]],
            'total_amount' => 6000,
            'amount_paid' => 6000,
            'change' => 0,
        ])
        ->assertRedirect(route('cashier'))
        ->assertSessionHas('receipt');

    $tx = session('transaction_number');
    $receipt = session('receipt');
    expect($receipt['total_amount'])->toBe(6000.0);
    expect($receipt['items'])->toHaveCount(1);
    expect($receipt['items'][0]['product_name'])->toBe('Test Juice');

    // Web-authenticated receipt endpoint must return JSON 200 (never 302 /login)
    $this->actingAs($this->admin)
        ->getJson(route('sales.receipt', $tx))
        ->assertOk()
        ->assertJsonPath('transaction_number', $tx)
        ->assertJsonPath('total_amount', 6000);
});

test('inline category creation returns active category JSON and blocks duplicate names', function () {
    $this->actingAs($this->admin)
        ->postJson(route('categories.store'), ['name' => '  Hair Care  '])
        ->assertCreated()
        ->assertJson([
            'name' => 'Hair Care',
            'active' => true,
        ]);

    $this->actingAs($this->admin)
        ->postJson(route('categories.store'), ['name' => 'Hair Care'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('name');
});

test('mixed weighted (kg) and barcode (piece) sale deducts decimal stock, returns receipt units, and computes exact profit', function () {
    $produce = Category::create(['name' => 'Produce', 'active' => true]);
    $snacks = Category::create(['name' => 'Snacks', 'active' => true]);

    $tomatoes = Product::create([
        'name' => 'Tomatoes',
        'unit_type' => 'kg',
        'category_id' => $produce->id,
        'batch_price' => 15000,
        'units_per_batch' => 15, // 1,000 IQD / kg cost
        'price' => 1500,
        'stock' => 20,
    ]);

    $cucumber = Product::create([
        'name' => 'Cucumber',
        'unit_type' => 'kg',
        'category_id' => $produce->id,
        'batch_price' => 7000,
        'units_per_batch' => 10, // 700 IQD / kg cost
        'price' => 1000,
        'stock' => 15,
    ]);

    $chips = Product::create([
        'name' => 'Canned Chips',
        'unit_type' => 'piece',
        'barcode' => '999888777',
        'category_id' => $snacks->id,
        'batch_price' => 12000,
        'units_per_batch' => 24, // 500 IQD / pc cost
        'price' => 1000,
        'stock' => 30,
    ]);

    // Sell 2 kg tomatoes (3000) + 1.5 kg cucumber (1500) + 3 chips (3000) = 7500 total
    // Exact COGS = 2*1000 + 1.5*700 + 3*500 = 4550; Gross profit = 2950
    $saleResp = $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [
                ['id' => (string) $tomatoes->id, 'quantity' => 2, 'price' => 1500, 'subtotal' => 3000],
                ['id' => (string) $cucumber->id, 'quantity' => 1.5, 'price' => 1000, 'subtotal' => 1500],
                ['id' => (string) $chips->id, 'quantity' => 3, 'price' => 1000, 'subtotal' => 3000],
            ],
            'total_amount' => 7500,
            'amount_paid' => 10000,
            'change' => 2500,
        ])
        ->assertRedirect(route('cashier'))
        ->assertSessionHas('success');

    $tx = session('transaction_number');
    expect($tx)->not->toBeNull();

    expect((float) $tomatoes->fresh()->stock)->toBe(18.0);
    expect((float) $cucumber->fresh()->stock)->toBe(13.5);
    expect((float) $chips->fresh()->stock)->toBe(27.0);

    $flashedItems = collect(session('receipt')['items'])->keyBy('product_name');
    expect($flashedItems['Cucumber']['unit_type'])->toBe('kg');
    expect((float) $flashedItems['Cucumber']['quantity'])->toBe(1.5);

    $webReceipt = $this->actingAs($this->admin)
        ->getJson(route('sales.receipt', $tx))
        ->assertOk()
        ->json();
    $webItemsByName = collect($webReceipt['items'])->keyBy('product_name');
    expect($webItemsByName['Cucumber']['unit_type'])->toBe('kg');
    expect((float) $webItemsByName['Cucumber']['quantity'])->toBe(1.5);

    $receipt = $this->actingAs($this->admin)
        ->getJson("/api/sales/{$tx}")
        ->assertOk()
        ->json();

    $itemsByName = collect($receipt['items'])->keyBy('product_name');
    expect($itemsByName['Tomatoes']['unit_type'])->toBe('kg');
    expect((float) $itemsByName['Tomatoes']['quantity'])->toBe(2.0);
    expect($itemsByName['Cucumber']['unit_type'])->toBe('kg');
    expect((float) $itemsByName['Cucumber']['quantity'])->toBe(1.5);
    expect($itemsByName['Canned Chips']['unit_type'])->toBe('piece');
    expect((float) $itemsByName['Canned Chips']['quantity'])->toBe(3.0);

    $this->actingAs($this->admin)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('mainStore.summary.total_revenue', 7500)
            ->where('mainStore.summary.cost_of_goods', 4550)
            ->where('mainStore.summary.gross_profit', 2950)
        );

    $this->actingAs($this->admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.todaySales', 7500)
            ->where('stats.todayMainProfit', 2950)
        );

    // Fractional quantity on piece product must fail cleanly
    $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [
                ['id' => (string) $chips->id, 'quantity' => 1.5, 'price' => 1000, 'subtotal' => 1500],
            ],
            'total_amount' => 1500,
            'amount_paid' => 1500,
            'change' => 0,
        ])
        ->assertSessionHas('error');

    // Overselling weighted stock must fail cleanly
    $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [
                ['id' => (string) $tomatoes->id, 'quantity' => 25, 'price' => 1500, 'subtotal' => 37500],
            ],
            'total_amount' => 37500,
            'amount_paid' => 37500,
            'change' => 0,
        ])
        ->assertSessionHas('error');

    // Catalog JSON export & import preserves unit_type and decimal stock
    $exportJson = $this->actingAs($this->admin)
        ->get(route('data-transfer.export.json', ['scope' => 'catalog']))
        ->assertOk()
        ->streamedContent();

    Product::query()->delete();
    $tmp = \Illuminate\Http\UploadedFile::fake()->createWithContent('produce.json', $exportJson);
    $this->actingAs($this->admin)
        ->post(route('data-transfer.import'), ['file' => $tmp, 'mode' => 'merge'])
        ->assertSessionHas('success');

    $reimported = Product::where('name', 'Cucumber')->firstOrFail();
    expect($reimported->unit_type)->toBe('kg');
    expect((float) $reimported->stock)->toBe(13.5);
});

test('edit page preserves unit_type and weighted-only sale (2 kg tomatoes) works cleanly', function () {
    $produce = Category::create(['name' => 'Produce', 'active' => true]);

    $tomatoes = Product::create([
        'name' => 'Tomatoes',
        'unit_type' => 'kg',
        'barcode' => '101',
        'category_id' => $produce->id,
        'batch_price' => 15000,
        'units_per_batch' => 15,
        'price' => 1500,
        'stock' => 16,
    ]);

    $this->actingAs($this->admin)
        ->get(route('product.edit', $tomatoes->id))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('product.unit_type', 'kg')
            ->where('product.stock', 16)
        );

    $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [
                ['id' => (string) $tomatoes->id, 'quantity' => 2, 'price' => 1500, 'subtotal' => 3000],
            ],
            'total_amount' => 3000,
            'amount_paid' => 5000,
            'change' => 2000,
        ])
        ->assertRedirect(route('cashier'))
        ->assertSessionHas('success')
        ->assertSessionHas('receipt');

    expect((float) $tomatoes->fresh()->stock)->toBe(14.0);

    $receipt = session('receipt');
    expect($receipt['total_amount'])->toBe(3000.0);
    expect($receipt['items'])->toHaveCount(1);
    expect($receipt['items'][0]['unit_type'])->toBe('kg');
    expect((float) $receipt['items'][0]['quantity'])->toBe(2.0);
});

test('FIB and QiCard money transfers auto-calculate tiered fee (250 per 25,000), track profit by provider, and record card debts', function () {
    $debtor = Debtor::create(['name' => 'Karwan']);

    // 1. Send 100,000 IQD via FIB (omit fee -> server auto-calculates 1,000 IQD)
    $this->actingAs($this->admin)
        ->post(route('cards.transfer'), [
            'provider' => 'FIB',
            'send_amount' => 100000,
            'payment_type' => 'cash',
            'amount_paid' => 101000,
            'recipient' => '07501112233',
        ])
        ->assertRedirect(route('cards.cashier'))
        ->assertSessionHas('success')
        ->assertSessionHas('card_transaction_number');

    $fibSale = \App\Models\CardSale::latest('id')->firstOrFail();
    expect(str_starts_with($fibSale->transaction_number, 'TRF-'))->toBeTrue();
    expect((float) $fibSale->total_cost)->toBe(100000.0);
    expect((float) $fibSale->total_amount)->toBe(101000.0);
    expect((float) $fibSale->total_profit)->toBe(1000.0);
    expect($fibSale->items()->first()->card_id)->toBeNull();
    expect($fibSale->items()->first()->provider)->toBe('FIB');

    // 2. Send 75,000 IQD via QiCard on credit (debt) -> auto fee 750, card store debt 75,750
    $this->actingAs($this->admin)
        ->post(route('cards.transfer'), [
            'provider' => 'QiCard',
            'send_amount' => 75000,
            'payment_type' => 'debt',
            'debtor_id' => $debtor->id,
        ])
        ->assertRedirect(route('cards.cashier'))
        ->assertSessionHas('success');

    $debt = Debt::where('debtor_id', $debtor->id)->firstOrFail();
    expect($debt->store_type)->toBe('cards');
    expect((float) $debt->balance)->toBe(75750.0);

    // 3. Reports show exact 100% owner transfer profit by provider, separate from main store
    $this->actingAs($this->admin)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('cardStore.summary.total_revenue', 176750)
            ->where('cardStore.summary.cost_of_goods', 175000)
            ->where('cardStore.summary.gross_profit', 1750)
            ->where('mainStore.summary.gross_profit', 0)
            ->where('cardStore.byProvider.0.provider', 'FIB')
            ->where('cardStore.byProvider.0.total_profit', 1000)
            ->where('cardStore.byProvider.1.provider', 'QiCard')
            ->where('cardStore.byProvider.1.total_profit', 750)
        );

    // 4. Admin can update fee rates; cashier can send money but cannot change fee rates
    $this->actingAs($this->admin)
        ->put(route('cards.transfer-services.update'), [
            'services' => [
                ['name' => 'FIB', 'step_amount' => 25000, 'fee_per_step' => 500],
            ],
        ])
        ->assertSessionHas('success');

    $cashierUser = User::factory()->create([
        'email' => 'counter@test.local',
        'role' => 'cashier',
        'email_verified_at' => now(),
    ]);

    $this->actingAs($cashierUser)
        ->put(route('cards.transfer-services.update'), [
            'services' => [
                ['name' => 'FIB', 'step_amount' => 25000, 'fee_per_step' => 0],
            ],
        ])
        ->assertRedirect(route('cashier'));

    $this->actingAs($cashierUser)
        ->post(route('cards.transfer'), [
            'provider' => 'FIB',
            'send_amount' => 50000,
            'payment_type' => 'cash',
            'amount_paid' => 51000,
        ])
        ->assertRedirect(route('cards.cashier'))
        ->assertSessionHas('success');

    $latest = \App\Models\CardSale::latest('id')->firstOrFail();
    expect((float) $latest->total_profit)->toBe(1000.0); // 2 * 500 updated rate
});

test('sales checkout enforces server-side price, aggregates duplicate lines, and guards idempotency', function () {
    $cat = Category::create(['name' => 'General', 'active' => true]);
    $product = Product::create([
        'name' => 'Soda Can',
        'category_id' => $cat->id,
        'batch_price' => 6000,
        'units_per_batch' => 12,
        'price' => 1000,
        'stock' => 5,
    ]);

    // 1. Tampered client price (0) must be overridden by server products.price (1000)
    $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'idempotency_key' => 'idem-key-001',
            'items' => [
                ['id' => (string) $product->id, 'quantity' => 2, 'price' => 0, 'subtotal' => 0],
            ],
            'total_amount' => 0,
            'amount_paid' => 2000,
            'change' => 0,
        ])
        ->assertRedirect(route('cashier'))
        ->assertSessionHas('success');

    expect(\App\Models\Sale::count())->toBe(1);
    $sale = \App\Models\Sale::firstOrFail();
    expect((float) $sale->total_amount)->toBe(2000.0);
    expect((float) $product->fresh()->stock)->toBe(3.0);
    expect(\App\Models\ProductStockLog::where('product_id', $product->id)->where('reason', 'sale')->count())->toBe(1);

    // 2. Replaying same idempotency_key must NOT create a second sale or deduct stock again
    $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'idempotency_key' => 'idem-key-001',
            'items' => [
                ['id' => (string) $product->id, 'quantity' => 2, 'price' => 1000, 'subtotal' => 2000],
            ],
            'total_amount' => 2000,
            'amount_paid' => 2000,
            'change' => 0,
        ])
        ->assertRedirect(route('cashier'))
        ->assertSessionHas('transaction_number', $sale->transaction_number);

    expect(\App\Models\Sale::count())->toBe(1);
    expect((float) $product->fresh()->stock)->toBe(3.0);

    // 3. Duplicate line items summing past available stock (2 + 2 = 4 > 3) must fail
    $this->actingAs($this->admin)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [
                ['id' => (string) $product->id, 'quantity' => 2, 'price' => 1000, 'subtotal' => 2000],
                ['id' => (string) $product->id, 'quantity' => 2, 'price' => 1000, 'subtotal' => 2000],
            ],
            'total_amount' => 4000,
            'amount_paid' => 4000,
            'change' => 0,
        ])
        ->assertSessionHas('error');

    expect((float) $product->fresh()->stock)->toBe(3.0);
});

test('voiding a credit sale restocks inventory, clears linked debt, writes audit log, and excludes from reports', function () {
    $cat = Category::create(['name' => 'General', 'active' => true]);
    $product = Product::create([
        'name' => 'Rice Bag',
        'category_id' => $cat->id,
        'batch_price' => 10000,
        'units_per_batch' => 2,
        'price' => 7000,
        'stock' => 10,
    ]);
    $debtor = Debtor::create(['name' => 'Saman']);

    $this->actingAs($this->admin)->post(route('sales.store'), [
        'payment_method' => 'debt',
        'payment_type' => 'debt',
        'debtor_id' => $debtor->id,
        'items' => [['id' => (string) $product->id, 'quantity' => 2, 'price' => 7000, 'subtotal' => 14000]],
        'total_amount' => 14000,
        'amount_paid' => 0,
    ])->assertSessionHas('success');

    $sale = \App\Models\Sale::firstOrFail();
    expect((float) $product->fresh()->stock)->toBe(8.0);
    expect((float) Debt::where('debtor_id', $debtor->id)->sum('balance'))->toBe(14000.0);

    $this->actingAs($this->admin)
        ->post(route('sales.void', $sale->id), ['reason' => 'Customer cancelled', 'restock' => true])
        ->assertSessionHas('success');

    expect($sale->fresh()->status)->toBe('voided');
    expect((float) $product->fresh()->stock)->toBe(10.0);
    expect((float) Debt::where('debtor_id', $debtor->id)->sum('balance'))->toBe(0.0);
    expect(\App\Models\AuditLog::where('action', 'sale.void')->count())->toBe(1);

    $this->actingAs($this->admin)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('mainStore.summary.total_revenue', 0)
        );
});

test('cashier cannot view unit_cost on sale detail or receipt endpoint', function () {
    $cashier = User::factory()->create([
        'email' => 'viewcheck@test.local',
        'role' => 'cashier',
        'email_verified_at' => now(),
    ]);
    $cat = Category::create(['name' => 'Snacks', 'active' => true]);
    $product = Product::create([
        'name' => 'Secret Margin Item',
        'category_id' => $cat->id,
        'batch_price' => 10000,
        'units_per_batch' => 10,
        'price' => 2000,
        'stock' => 10,
    ]);

    $this->actingAs($cashier)->post(route('sales.store'), [
        'payment_method' => 'cash',
        'payment_type' => 'cash',
        'items' => [['id' => (string) $product->id, 'quantity' => 1, 'price' => 2000, 'subtotal' => 2000]],
        'total_amount' => 2000,
        'amount_paid' => 2000,
    ])->assertSessionHas('success');

    $sale = \App\Models\Sale::firstOrFail();

    $json = $this->actingAs($cashier)
        ->getJson(route('sales.receipt', $sale->transaction_number))
        ->assertOk()
        ->json();
    expect(array_key_exists('unit_cost', $json['items'][0]))->toBeFalse();

    $this->actingAs($cashier)
        ->get(route('sales.show', $sale->id))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('canVoid', false)
            ->missing('sale.items.0.unit_cost')
        );
});

test('full backup JSON export/import restores card_sales, card_sale_items, and card_stock_logs', function () {
    $card = Card::create([
        'provider' => 'Korek',
        'name' => 'Korek 10000',
        'cost_price' => 9500,
        'sell_price' => 10250,
        'stock' => 10,
    ]);

    $this->actingAs($this->admin)->post(route('cards.sell'), [
        'items' => [['card_id' => $card->id, 'quantity' => 2, 'sell_price' => 10250]],
        'payment_type' => 'cash',
        'amount_paid' => 20500,
    ])->assertSessionHas('success');

    expect(\App\Models\CardSale::count())->toBe(1);
    expect(\App\Models\CardSaleItem::count())->toBe(1);
    expect(\App\Models\CardStockLog::count())->toBe(1);

    $exportJson = $this->actingAs($this->admin)
        ->get(route('data-transfer.export.json', ['scope' => 'full']))
        ->assertOk()
        ->streamedContent();

    \App\Models\CardSaleItem::query()->delete();
    \App\Models\CardSale::query()->delete();
    \App\Models\CardStockLog::query()->delete();
    Card::query()->delete();

    $tmp = \Illuminate\Http\UploadedFile::fake()->createWithContent('full-backup.json', $exportJson);
    $this->actingAs($this->admin)
        ->post(route('data-transfer.import'), ['file' => $tmp, 'mode' => 'replace'])
        ->assertSessionHas('success');

    expect(Card::count())->toBe(1);
    expect(\App\Models\CardSale::count())->toBe(1);
    expect(\App\Models\CardSaleItem::count())->toBe(1);
    expect(\App\Models\CardStockLog::count())->toBe(1);
});

test('operations page tracks expenses, deducts net profit in reports, and saves daily Z-report close', function () {
    $cat = Category::create(['name' => 'Drinks', 'active' => true]);
    $product = Product::create([
        'name' => 'Tea Pack',
        'category_id' => $cat->id,
        'batch_price' => 5000,
        'units_per_batch' => 1,
        'price' => 8000,
        'stock' => 5,
    ]);

    $this->actingAs($this->admin)->post(route('sales.store'), [
        'payment_method' => 'cash',
        'payment_type' => 'cash',
        'items' => [['id' => (string) $product->id, 'quantity' => 1, 'price' => 8000, 'subtotal' => 8000]],
        'total_amount' => 8000,
        'amount_paid' => 8000,
    ])->assertSessionHas('success');

    $this->actingAs($this->admin)->post(route('operations.expenses.store'), [
        'store_type' => 'main',
        'category' => 'Utilities',
        'amount' => 1000,
        'expense_date' => now()->toDateString(),
        'description' => 'Generator fee',
    ])->assertSessionHas('success');

    $this->actingAs($this->admin)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('mainStore.summary.gross_profit', 3000)
            ->where('mainStore.summary.expenses', 1000)
            ->where('mainStore.summary.net_profit', 2000)
        );

    // Expected cash in drawer: 10000 opening + 8000 cash sales - 1000 expense = 17000
    $this->actingAs($this->admin)->post(route('operations.close-day'), [
        'close_date' => now()->toDateString(),
        'opening_float' => 10000,
        'counted_cash' => 16500,
        'notes' => 'Short 500 IQD',
    ])->assertSessionHas('success');

    $close = \App\Models\CashClose::firstOrFail();
    expect((float) $close->expected_cash)->toBe(17000.0);
    expect((float) $close->counted_cash)->toBe(16500.0);
    expect((float) $close->variance)->toBe(-500.0);
});
