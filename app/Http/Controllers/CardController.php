<?php

namespace App\Http\Controllers;

use App\Models\Card;
use App\Models\CardSale;
use App\Models\CardSaleItem;
use App\Models\CardStockLog;
use App\Models\Debt;
use App\Models\Debtor;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CardController extends Controller
{
    public function index(): Response
    {
        $cards = Card::query()
            ->withSum('saleItems as total_sold_qty', 'quantity')
            ->withSum('saleItems as total_profit', 'profit')
            ->orderBy('provider')
            ->orderBy('denomination')
            ->orderBy('name')
            ->get();

        $providers = collect(Card::DEFAULT_PROVIDERS)
            ->merge($cards->pluck('provider'))
            ->unique()
            ->values()
            ->all();

        $stockLogs = CardStockLog::with(['card:id,name,provider', 'user:id,name'])
            ->latest()
            ->take(20)
            ->get();

        $summary = [
            'card_types' => $cards->count(),
            'total_stock_units' => (int) $cards->sum('stock'),
            'stock_cost_value' => round((float) $cards->sum(fn (Card $c) => $c->stock * $c->cost_price), 2),
            'low_stock_count' => $cards->filter(fn (Card $c) => $c->is_active && $c->isLowStock())->count(),
            'outstanding_card_debt' => round((float) Debt::cardStore()->sum('balance'), 2),
        ];

        return Inertia::render('Cards/Index', [
            'cards' => $cards,
            'providers' => $providers,
            'summary' => $summary,
            'stockLogs' => $stockLogs,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'provider' => 'required|string|max:100',
            'name' => 'required|string|max:150',
            'denomination' => 'nullable|integer|min:0',
            'cost_price' => 'required|numeric|min:0',
            'sell_price' => 'required|numeric|min:0',
            'stock' => 'required|integer|min:0',
            'reorder_level' => 'nullable|integer|min:0',
            'notes' => 'nullable|string|max:1000',
        ]);

        DB::transaction(function () use ($validated) {
            $card = Card::create([
                'provider' => trim($validated['provider']),
                'name' => trim($validated['name']),
                'denomination' => $validated['denomination'] ?? null,
                'cost_price' => $validated['cost_price'],
                'sell_price' => $validated['sell_price'],
                'stock' => $validated['stock'],
                'reorder_level' => $validated['reorder_level'] ?? 5,
                'is_active' => true,
                'notes' => $validated['notes'] ?? null,
            ]);

            if ($card->stock > 0) {
                CardStockLog::create([
                    'card_id' => $card->id,
                    'user_id' => auth()->id(),
                    'quantity_change' => $card->stock,
                    'unit_cost' => $card->cost_price,
                    'reason' => 'restock',
                    'notes' => 'Initial stock',
                ]);
            }
        });

        return back()->with('success', 'Card added successfully.');
    }

    public function update(Request $request, Card $card): RedirectResponse
    {
        $validated = $request->validate([
            'provider' => 'required|string|max:100',
            'name' => 'required|string|max:150',
            'denomination' => 'nullable|integer|min:0',
            'cost_price' => 'required|numeric|min:0',
            'sell_price' => 'required|numeric|min:0',
            'stock' => 'required|integer|min:0',
            'reorder_level' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
            'notes' => 'nullable|string|max:1000',
        ]);

        DB::transaction(function () use ($card, $validated) {
            $diff = (int) $validated['stock'] - (int) $card->stock;

            $card->update([
                'provider' => trim($validated['provider']),
                'name' => trim($validated['name']),
                'denomination' => $validated['denomination'] ?? null,
                'cost_price' => $validated['cost_price'],
                'sell_price' => $validated['sell_price'],
                'stock' => $validated['stock'],
                'reorder_level' => $validated['reorder_level'] ?? 5,
                'is_active' => $validated['is_active'] ?? true,
                'notes' => $validated['notes'] ?? null,
            ]);

            if ($diff !== 0) {
                CardStockLog::create([
                    'card_id' => $card->id,
                    'user_id' => auth()->id(),
                    'quantity_change' => $diff,
                    'unit_cost' => $card->cost_price,
                    'reason' => 'adjustment',
                    'notes' => 'Manual stock adjustment',
                ]);
            }
        });

        return back()->with('success', 'Card updated successfully.');
    }

    public function restock(Request $request, Card $card): RedirectResponse
    {
        $validated = $request->validate([
            'quantity' => 'required|integer|min:1',
            'unit_cost' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:500',
        ]);

        DB::transaction(function () use ($card, $validated) {
            $unitCost = isset($validated['unit_cost']) ? (float) $validated['unit_cost'] : (float) $card->cost_price;

            $card->stock += (int) $validated['quantity'];
            if (isset($validated['unit_cost'])) {
                $card->cost_price = $unitCost;
            }
            $card->save();

            CardStockLog::create([
                'card_id' => $card->id,
                'user_id' => auth()->id(),
                'quantity_change' => (int) $validated['quantity'],
                'unit_cost' => $unitCost,
                'reason' => 'restock',
                'notes' => $validated['notes'] ?? null,
            ]);
        });

        return back()->with('success', 'Card stock updated.');
    }

    public function destroy(Card $card): RedirectResponse
    {
        $card->delete();
        return back()->with('success', 'Card deleted.');
    }

    public function cashier(): Response
    {
        $user = auth()->user();
        $isSupervisor = $user && $user->isSupervisor();

        $cardsQuery = Card::query()
            ->where('is_active', true)
            ->orderBy('provider')
            ->orderBy('denomination')
            ->orderBy('name')
            ->get();

        $cards = $cardsQuery->map(function (Card $card) use ($isSupervisor) {
            return [
                'id' => $card->id,
                'provider' => $card->provider,
                'name' => $card->name,
                'sell_price' => (float) $card->sell_price,
                'cost_price' => $isSupervisor ? (float) $card->cost_price : null,
                'unit_profit' => $isSupervisor ? (float) $card->unit_profit : null,
                'stock' => (int) $card->stock,
                'reorder_level' => (int) $card->reorder_level,
            ];
        })->values();

        $debtors = Debtor::query()
            ->withSum(['debts as card_balance' => fn ($q) => $q->where('store_type', 'cards')], 'balance')
            ->orderBy('name')
            ->get()
            ->map(fn (Debtor $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'phone' => $d->phone ?? '',
                'card_balance' => (float) ($d->card_balance ?? 0),
            ]);

        $recentQuery = CardSale::with(['items', 'debtor:id,name'])->latest();
        if (!$isSupervisor) {
            $recentQuery->where('user_id', $user->id);
        }
        $recentCardSales = $recentQuery->take(10)->get()->map(function (CardSale $s) use ($isSupervisor) {
            return [
                'id' => $s->id,
                'transaction_number' => $s->transaction_number,
                'total_amount' => (float) $s->total_amount,
                'total_profit' => $isSupervisor ? (float) $s->total_profit : null,
                'payment_status' => $s->payment_status,
                'customer_name' => $s->customer_name,
                'created_at' => $s->created_at,
                'items' => $s->items->map(fn ($i) => [
                    'card_name' => $i->card_name,
                    'quantity' => (int) $i->quantity,
                    'sell_price' => (float) $i->sell_price,
                    'subtotal' => (float) $i->subtotal,
                ])->values(),
            ];
        });

        $todayQuery = CardSale::whereDate('created_at', today());
        if (!$isSupervisor) {
            $todayQuery->where('user_id', $user->id);
        }
        $todayStats = $todayQuery
            ->selectRaw('COUNT(*) as sales_count, COALESCE(SUM(total_amount), 0) as revenue, COALESCE(SUM(total_cost), 0) as cost, COALESCE(SUM(total_profit), 0) as profit')
            ->first();

        return Inertia::render('Cards/Cashier', [
            'cards' => $cards,
            'debtors' => $debtors,
            'recentSales' => $recentCardSales,
            'canViewProfit' => $isSupervisor,
            'todayStats' => [
                'sales_count' => (int) ($todayStats->sales_count ?? 0),
                'revenue' => (float) ($todayStats->revenue ?? 0),
                'cost' => $isSupervisor ? (float) ($todayStats->cost ?? 0) : null,
                'profit' => $isSupervisor ? (float) ($todayStats->profit ?? 0) : null,
                'outstanding_debt' => $isSupervisor ? (float) Debt::cardStore()->sum('balance') : null,
            ],
        ]);
    }

    public function sell(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.card_id' => 'required|exists:cards,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.sell_price' => 'required|numeric|min:0',
            'items.*.serial_or_pin' => 'nullable|string|max:500',
            'payment_type' => ['required', Rule::in(['cash', 'partial', 'debt'])],
            'amount_paid' => 'nullable|numeric|min:0',
            'debtor_id' => 'nullable|exists:debtors,id',
            'due_date' => 'nullable|date',
            'notes' => 'nullable|string|max:500',
        ]);

        if (in_array($validated['payment_type'], ['debt', 'partial'], true) && empty($validated['debtor_id'])) {
            return back()->withErrors(['debtor_id' => 'Please select a customer for credit or partial card sales.']);
        }

        try {
            $result = DB::transaction(function () use ($validated) {
                $totalAmount = 0.0;
                $totalCost = 0.0;
                $preparedItems = [];

                foreach ($validated['items'] as $entry) {
                    $card = Card::query()->lockForUpdate()->findOrFail($entry['card_id']);
                    $qty = (int) $entry['quantity'];

                    if ($card->stock < $qty) {
                        throw new \RuntimeException("Insufficient stock for {$card->name} ({$card->stock} remaining).");
                    }

                    $costPrice = (float) $card->cost_price;
                    $sellPrice = (float) $entry['sell_price'];
                    $subtotal = round($sellPrice * $qty, 2);
                    $costSubtotal = round($costPrice * $qty, 2);
                    $profit = round($subtotal - $costSubtotal, 2);

                    $totalAmount += $subtotal;
                    $totalCost += $costSubtotal;

                    $preparedItems[] = [
                        'card' => $card,
                        'quantity' => $qty,
                        'cost_price' => $costPrice,
                        'sell_price' => $sellPrice,
                        'subtotal' => $subtotal,
                        'profit' => $profit,
                        'serial_or_pin' => $entry['serial_or_pin'] ?? null,
                    ];
                }

                $paymentType = $validated['payment_type'];
                $amountPaid = (float) ($validated['amount_paid'] ?? 0);

                if ($paymentType === 'cash') {
                    if ($amountPaid < $totalAmount) {
                        $amountPaid = $totalAmount;
                    }
                    $changeAmount = round($amountPaid - $totalAmount, 2);
                    $recordedPaid = $totalAmount;
                    $paymentStatus = 'paid';
                    $debtAmount = 0.0;
                } elseif ($paymentType === 'partial') {
                    if ($amountPaid <= 0 || $amountPaid >= $totalAmount) {
                        throw new \RuntimeException('For partial payment, enter an amount greater than 0 and less than the total.');
                    }
                    $changeAmount = 0.0;
                    $recordedPaid = round($amountPaid, 2);
                    $paymentStatus = 'partial';
                    $debtAmount = round($totalAmount - $recordedPaid, 2);
                } else {
                    $changeAmount = 0.0;
                    $recordedPaid = 0.0;
                    $paymentStatus = 'debt';
                    $debtAmount = round($totalAmount, 2);
                }

                $debtor = !empty($validated['debtor_id']) ? Debtor::findOrFail($validated['debtor_id']) : null;
                $transactionNumber = 'CRD-' . strtoupper(Str::random(8));

                $sale = CardSale::create([
                    'user_id' => auth()->id(),
                    'debtor_id' => $debtor?->id,
                    'transaction_number' => $transactionNumber,
                    'total_amount' => round($totalAmount, 2),
                    'total_cost' => round($totalCost, 2),
                    'total_profit' => round($totalAmount - $totalCost, 2),
                    'amount_paid' => $recordedPaid,
                    'change_amount' => $changeAmount,
                    'payment_status' => $paymentStatus,
                    'customer_name' => $debtor?->name,
                    'customer_phone' => $debtor?->phone,
                    'notes' => $validated['notes'] ?? null,
                ]);

                $descParts = [];
                foreach ($preparedItems as $item) {
                    /** @var Card $card */
                    $card = $item['card'];
                    CardSaleItem::create([
                        'card_sale_id' => $sale->id,
                        'card_id' => $card->id,
                        'provider' => $card->provider,
                        'card_name' => $card->name,
                        'quantity' => $item['quantity'],
                        'cost_price' => $item['cost_price'],
                        'sell_price' => $item['sell_price'],
                        'subtotal' => $item['subtotal'],
                        'profit' => $item['profit'],
                        'serial_or_pin' => $item['serial_or_pin'],
                    ]);

                    $card->stock -= $item['quantity'];
                    $card->save();

                    CardStockLog::create([
                        'card_id' => $card->id,
                        'user_id' => auth()->id(),
                        'quantity_change' => -$item['quantity'],
                        'unit_cost' => $item['cost_price'],
                        'reason' => 'sale',
                        'notes' => "Sale {$transactionNumber}",
                    ]);

                    $descParts[] = "{$card->name} x{$item['quantity']}";
                }

                if ($debtAmount > 0 && $debtor) {
                    Debt::create([
                        'debtor_id' => $debtor->id,
                        'store_type' => 'cards',
                        'card_sale_id' => $sale->id,
                        'amount' => $debtAmount,
                        'balance' => $debtAmount,
                        'description' => "Card sale {$transactionNumber}: " . implode(', ', $descParts),
                        'due_date' => $validated['due_date'] ?? now()->addDays(30)->toDateString(),
                        'status' => 'pending',
                    ]);
                }

                return $sale;
            });

            return redirect()->route('cards.cashier')->with([
                'success' => "Card sale {$result->transaction_number} completed.",
                'card_transaction_number' => $result->transaction_number,
                'card_sale_id' => $result->id,
            ]);
        } catch (\Throwable $e) {
            Log::error('Card sale failed: ' . $e->getMessage());
            return back()->with('error', $e->getMessage());
        }
    }

    public function sales(): Response
    {
        $sales = CardSale::with(['items', 'debtor:id,name', 'user:id,name', 'debt:id,balance,status'])
            ->latest()
            ->get();

        $summary = [
            'count' => $sales->count(),
            'revenue' => round((float) $sales->sum('total_amount'), 2),
            'cost' => round((float) $sales->sum('total_cost'), 2),
            'profit' => round((float) $sales->sum('total_profit'), 2),
            'outstanding_debt' => round((float) Debt::cardStore()->sum('balance'), 2),
        ];

        return Inertia::render('Cards/Sales', [
            'sales' => $sales,
            'summary' => $summary,
        ]);
    }

    public function debts(): Response
    {
        $debts = Debt::cardStore()
            ->with(['debtor', 'cardSale.items'])
            ->withSum('payments', 'amount')
            ->orderByRaw("CASE WHEN status = 'paid' THEN 1 ELSE 0 END")
            ->orderBy('due_date')
            ->get();

        $summary = [
            'total_amount' => round((float) $debts->sum('amount'), 2),
            'total_balance' => round((float) $debts->sum('balance'), 2),
            'total_paid' => round((float) $debts->sum(fn (Debt $d) => max(0, $d->amount - $d->balance)), 2),
            'open_count' => $debts->where('status', '!=', 'paid')->count(),
        ];

        return Inertia::render('Cards/Debts', [
            'debts' => $debts,
            'summary' => $summary,
            'debtors' => Debtor::orderBy('name')->get(['id', 'name', 'phone']),
        ]);
    }
}
