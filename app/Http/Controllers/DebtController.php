<?php

namespace App\Http\Controllers;

use App\Models\Debt;
use App\Models\Debtor;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class DebtController extends Controller
{
    public function index(Request $request)
    {
        $storeType = $request->input('store_type', 'all');

        $query = Debt::with('debtor')
            ->withSum('payments', 'amount')
            ->orderByRaw("CASE WHEN status = 'paid' THEN 1 ELSE 0 END")
            ->orderBy('due_date');

        if (in_array($storeType, ['main', 'cards'], true)) {
            $query->where('store_type', $storeType);
        }

        return Inertia::render('Debts/Index', [
            'debts' => $query->get(),
            'filterStoreType' => $storeType,
            'totals' => [
                'main_balance' => round((float) Debt::mainStore()->sum('balance'), 2),
                'cards_balance' => round((float) Debt::cardStore()->sum('balance'), 2),
            ],
        ]);
    }

    public function create(Request $request)
    {
        return Inertia::render('Debts/Create', [
            'debtors' => Debtor::orderBy('name')->get(),
            'defaultStoreType' => $request->input('store_type', 'main') === 'cards' ? 'cards' : 'main',
            'defaultDebtorId' => $request->input('debtor_id') ? (int) $request->input('debtor_id') : null,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'debtor_id' => 'required|exists:debtors,id',
            'store_type' => ['nullable', Rule::in(['main', 'cards'])],
            'amount' => 'required|numeric|min:0.01',
            'description' => 'required|string|max:1000',
            'due_date' => 'required|date',
        ]);

        $validated['store_type'] = $validated['store_type'] ?? 'main';
        $validated['balance'] = $validated['amount'];
        $validated['status'] = 'pending';

        $debt = Debt::create($validated);

        return redirect()->route('debts.show', $debt->id)
            ->with('success', 'Debt recorded successfully');
    }

    public function show(Debt $debt)
    {
        $debt->load(['debtor', 'payments', 'sale.items', 'cardSale.items']);

        return Inertia::render('Debts/Show', [
            'debt' => $debt,
        ]);
    }

    public function edit(Debt $debt)
    {
        return Inertia::render('Debts/Edit', [
            'debt' => $debt,
            'debtors' => Debtor::orderBy('name')->get(),
        ]);
    }

    public function update(Request $request, Debt $debt)
    {
        $validated = $request->validate([
            'debtor_id' => 'required|exists:debtors,id',
            'store_type' => ['nullable', Rule::in(['main', 'cards'])],
            'amount' => 'required|numeric|min:0',
            'description' => 'required|string|max:1000',
            'due_date' => 'required|date',
        ]);

        $validated['store_type'] = $validated['store_type'] ?? $debt->store_type ?? 'main';

        if ((float) $validated['amount'] !== (float) $debt->amount) {
            $totalPaid = (float) $debt->payments()->sum('amount');
            $validated['balance'] = max(0, (float) $validated['amount'] - $totalPaid);
        }

        $debt->update($validated);
        $debt->updateStatus();

        return redirect()->route('debts.show', $debt->id)
            ->with('success', 'Debt updated successfully');
    }

    public function destroy(Debt $debt)
    {
        $storeType = $debt->store_type;
        $debt->delete();

        if ($storeType === 'cards') {
            return redirect()->route('cards.debts')
                ->with('success', 'Card debt deleted successfully');
        }

        return redirect()->route('debts.index')
            ->with('success', 'Debt deleted successfully');
    }

    public function storeFromCashier(Request $request)
    {
        $validated = $request->validate([
            'debtor_id' => 'required|exists:debtors,id',
            'amount' => 'required|numeric|min:0',
            'balance' => 'required|numeric|min:0',
            'description' => 'required|string',
            'due_date' => 'required|date',
            'items' => 'required|array|min:1',
            'items.*.id' => 'required',
            'items.*.name' => 'required|string',
            'items.*.quantity' => 'required|numeric|min:1',
            'items.*.price' => 'required|numeric|min:0',
            'items.*.subtotal' => 'required|numeric|min:0',
        ]);

        DB::beginTransaction();

        try {
            $debtor = Debtor::findOrFail($validated['debtor_id']);

            $sale = Sale::create([
                'user_id' => Auth::id(),
                'debtor_id' => $debtor->id,
                'transaction_number' => 'DEBT-' . time(),
                'total_amount' => $validated['amount'],
                'amount_paid' => 0,
                'change_amount' => 0,
                'payment_method' => 'debt',
                'payment_status' => 'debt',
                'customer_name' => $debtor->name,
                'customer_phone' => $debtor->phone,
                'cashier_name' => Auth::user()->name,
            ]);

            foreach ($validated['items'] as $item) {
                $product = Product::query()->lockForUpdate()->find($item['id']);
                $unitCost = 0.0;

                if ($product) {
                    if ($product->stock < (int) $item['quantity']) {
                        throw new \RuntimeException("Insufficient stock for {$product->name}.");
                    }
                    if ($product->batch_price !== null && $product->units_per_batch && (float) $product->units_per_batch > 0) {
                        $unitCost = round((float) $product->batch_price / (float) $product->units_per_batch, 2);
                    }
                    $product->stock -= (int) $item['quantity'];
                    $product->save();
                }

                SaleItem::create([
                    'sale_id' => $sale->id,
                    'product_id' => $item['id'],
                    'product_name' => $item['name'],
                    'quantity' => (int) $item['quantity'],
                    'unit_price' => $item['price'],
                    'unit_cost' => $unitCost,
                    'subtotal' => $item['subtotal'],
                ]);
            }

            $debt = Debt::create([
                'debtor_id' => $debtor->id,
                'store_type' => 'main',
                'sale_id' => $sale->id,
                'amount' => $validated['amount'],
                'balance' => $validated['balance'],
                'description' => $validated['description'],
                'due_date' => $validated['due_date'],
                'status' => 'pending',
            ]);

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Debt created successfully',
                'debt_id' => $debt->id,
                'transaction_number' => $sale->transaction_number,
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Failed to create debt from cashier', ['error' => $e->getMessage()]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to create debt: ' . $e->getMessage(),
            ], 500);
        }
    }
}
