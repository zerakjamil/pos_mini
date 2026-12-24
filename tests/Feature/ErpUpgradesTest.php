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
