<?php

use App\Models\Card;
use App\Models\CardSale;
use App\Models\Category;
use App\Models\Debt;
use App\Models\Debtor;
use App\Models\Product;
use App\Models\Sale;
use App\Models\StoreSetting;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->supervisor = User::factory()->create([
        'role' => 'supervisor',
        'email_verified_at' => now(),
    ]);
    $this->category = Category::create([
        'name' => 'General',
        'active' => true,
    ]);
});

test('main store multi-item sale calculates exact profit without double-counting revenue', function () {
    $p1 = Product::create([
        'name' => 'Sugar 1kg',
        'price' => 2000,
        'batch_price' => 12000,
        'units_per_batch' => 10, // cost 1200 each
        'category_id' => $this->category->id,
        'stock' => 20,
    ]);
    $p2 = Product::create([
        'name' => 'Tea Box',
        'price' => 5000,
        'batch_price' => 30000,
        'units_per_batch' => 10, // cost 3000 each
        'category_id' => $this->category->id,
        'stock' => 10,
    ]);

    StoreSetting::setValue('main_store_partners', [
        ['name' => 'Owner', 'percent' => 60],
        ['name' => 'Partner A', 'percent' => 40],
    ]);

    $this->actingAs($this->supervisor)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [
                ['id' => (string) $p1->id, 'quantity' => 2, 'price' => 2000, 'subtotal' => 4000],
                ['id' => (string) $p2->id, 'quantity' => 1, 'price' => 5000, 'subtotal' => 5000],
            ],
            'total_amount' => 9000,
            'amount_paid' => 10000,
            'change' => 1000,
        ])
        ->assertRedirect(route('cashier'));

    expect((float) $p1->fresh()->stock)->toBe(18.0);
    expect((float) $p2->fresh()->stock)->toBe(9.0);

    $sale = Sale::firstOrFail();
    expect((float) $sale->total_amount)->toBe(9000.0);
    expect((float) $sale->amount_paid)->toBe(9000.0);
    expect((float) $sale->change_amount)->toBe(1000.0);

    // Revenue = 9000 (NOT 18000!), Cost = 2*1200 + 3000 = 5400, Profit = 3600
    $this->actingAs($this->supervisor)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('mainStore.summary.total_revenue', 9000)
            ->where('mainStore.summary.cost_of_goods', 5400)
            ->where('mainStore.summary.gross_profit', 3600)
            ->where('mainStore.partners.0.share_amount', 2160) // 60% of 3600
            ->where('mainStore.partners.1.share_amount', 1440) // 40% of 3600
            ->where('cardStore.summary.total_revenue', 0)
        );
});

test('main store partial sale records main ledger debt and rejects overselling', function () {
    $product = Product::create([
        'name' => 'Cooking Oil',
        'price' => 10000,
        'batch_price' => 80000,
        'units_per_batch' => 10,
        'category_id' => $this->category->id,
        'stock' => 2,
    ]);
    $debtor = Debtor::create(['name' => 'Ali Ahmed', 'phone' => '07501234567']);

    // Oversell should fail and keep stock intact
    $this->actingAs($this->supervisor)
        ->post(route('sales.store'), [
            'payment_method' => 'cash',
            'payment_type' => 'cash',
            'items' => [['id' => (string) $product->id, 'quantity' => 5, 'price' => 10000, 'subtotal' => 50000]],
            'total_amount' => 50000,
            'amount_paid' => 50000,
            'change' => 0,
        ])
        ->assertSessionHas('error');
    expect((float) $product->fresh()->stock)->toBe(2.0);

    // Partial payment: 6000 paid now, 4000 debt on main ledger
    $this->actingAs($this->supervisor)
        ->post(route('sales.store'), [
            'payment_method' => 'debt',
            'payment_type' => 'partial',
            'debtor_id' => $debtor->id,
            'items' => [['id' => (string) $product->id, 'quantity' => 1, 'price' => 10000, 'subtotal' => 10000]],
            'total_amount' => 10000,
            'amount_paid' => 6000,
            'change' => 0,
        ])
        ->assertSessionHas('success');

    $debt = Debt::firstOrFail();
    expect($debt->store_type)->toBe('main');
    expect((float) $debt->amount)->toBe(4000.0);
    expect((float) $debt->balance)->toBe(4000.0);
    expect($debt->sale_id)->not->toBeNull();
});

test('card store sales and debts are completely segregated from main store profit', function () {
    $korek = Card::create([
        'provider' => 'Korek Telecom',
        'name' => 'Korek 5,000 IQD',
        'cost_price' => 4800,
        'sell_price' => 5250,
        'stock' => 10,
        'reorder_level' => 3,
    ]);
    $ftth = Card::create([
        'provider' => 'FTTH',
        'name' => 'FTTH 35,000 IQD',
        'cost_price' => 33000,
        'sell_price' => 35000,
        'stock' => 5,
        'reorder_level' => 2,
    ]);

    $customer = Debtor::create(['name' => 'Karwan', 'phone' => '07701112233']);

    // Sell 2 Korek cards on credit
    $this->actingAs($this->supervisor)
        ->post(route('cards.sell'), [
            'items' => [
                ['card_id' => $korek->id, 'quantity' => 2, 'sell_price' => 5250, 'serial_or_pin' => 'KRK-001'],
            ],
            'payment_type' => 'debt',
            'debtor_id' => $customer->id,
        ])
        ->assertRedirect(route('cards.cashier'))
        ->assertSessionHas('success');

    // Sell 1 FTTH card cash
    $this->actingAs($this->supervisor)
        ->post(route('cards.sell'), [
            'items' => [
                ['card_id' => $ftth->id, 'quantity' => 1, 'sell_price' => 35000],
            ],
            'payment_type' => 'cash',
            'amount_paid' => 35000,
        ])
        ->assertRedirect(route('cards.cashier'))
        ->assertSessionHas('success');

    expect($korek->fresh()->stock)->toBe(8);
    expect($ftth->fresh()->stock)->toBe(4);
    expect(CardSale::count())->toBe(2);

    $cardDebt = Debt::cardStore()->firstOrFail();
    expect((float) $cardDebt->balance)->toBe(10500.0);
    expect(Debt::mainStore()->count())->toBe(0);

    // Card Store: revenue = 10500 + 35000 = 45500, cost = 9600 + 33000 = 42600, profit = 2900
    // Main Store MUST remain 0
    $this->actingAs($this->supervisor)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('mainStore.summary.total_revenue', 0)
            ->where('mainStore.summary.gross_profit', 0)
            ->where('mainStore.summary.outstanding_debt', 0)
            ->where('cardStore.summary.total_revenue', 45500)
            ->where('cardStore.summary.cost_of_goods', 42600)
            ->where('cardStore.summary.gross_profit', 2900)
            ->where('cardStore.summary.outstanding_debt', 10500)
        );

    // Paying part of card debt updates balance & status
    $this->actingAs($this->supervisor)
        ->post(route('debts.payments.store', $cardDebt->id), [
            'amount' => 5500,
            'payment_date' => now()->toDateString(),
            'payment_method' => 'cash',
        ])
        ->assertRedirect(route('debts.show', $cardDebt->id));

    expect((float) $cardDebt->fresh()->balance)->toBe(5000.0);
    expect($cardDebt->fresh()->status)->toBe('partial');

    // Overpayment rejected
    $this->actingAs($this->supervisor)
        ->post(route('debts.payments.store', $cardDebt->id), [
            'amount' => 99999,
            'payment_date' => now()->toDateString(),
            'payment_method' => 'cash',
        ])
        ->assertSessionHasErrors('amount');
});

test('store partner settings reject percentages not summing to 100', function () {
    $this->actingAs($this->supervisor)
        ->put(route('settings.store.update'), [
            'store_name' => 'Test Shop',
            'partners' => [
                ['name' => 'Owner', 'percent' => 50],
                ['name' => 'Partner', 'percent' => 30],
            ],
        ])
        ->assertSessionHasErrors('partners');

    $this->actingAs($this->supervisor)
        ->put(route('settings.store.update'), [
            'store_name' => 'Test Shop',
            'partners' => [
                ['name' => 'Owner', 'percent' => 50],
                ['name' => 'Partner', 'percent' => 50],
            ],
        ])
        ->assertSessionHas('success');
});

test('all core pages load without errors', function () {
    $this->actingAs($this->supervisor)->get(route('dashboard'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('cashier'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('cards.index'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('cards.cashier'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('cards.sales'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('cards.debts'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('debtors.index'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('debts.index'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('reports.index'))->assertOk();
    $this->actingAs($this->supervisor)->get(route('settings.store'))->assertOk();
});
