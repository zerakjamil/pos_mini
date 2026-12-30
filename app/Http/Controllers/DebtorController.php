<?php

namespace App\Http\Controllers;

use App\Models\Debt;
use App\Models\Debtor;
use App\Models\DebtPayment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class DebtorController extends Controller
{
    public function index()
    {
        $debtors = Debtor::with(['debts.payments'])
            ->withCount('debts')
            ->orderBy('name')
            ->get()
            ->map(function ($debtor) {
                $mainBalance = (float) $debtor->debts->where('store_type', 'main')->sum('balance');
                $cardBalance = (float) $debtor->debts->where('store_type', 'cards')->sum('balance');
                $totalAmount = (float) $debtor->debts->sum('amount');
                $totalPaid = max(0.0, $totalAmount - ($mainBalance + $cardBalance));

                $lastDebtAt = $debtor->debts->max('created_at');
                $lastPayAt = $debtor->debts->flatMap->payments->max('created_at');
                $lastActivity = collect([$lastDebtAt, $lastPayAt, $debtor->created_at])->filter()->max();

                return [
                    'id' => $debtor->id,
                    'name' => $debtor->name,
                    'email' => $debtor->email,
                    'phone' => $debtor->phone,
                    'address' => $debtor->address,
                    'notes' => $debtor->notes,
                    'created_at' => $debtor->created_at,
                    'updated_at' => $debtor->updated_at,
                    'last_activity_at' => $lastActivity,
                    'debts_count' => $debtor->debts_count,
                    'amount' => round($totalAmount, 2),
                    'paid' => round($totalPaid, 2),
                    'balance' => round($mainBalance + $cardBalance, 2),
                    'main_balance' => round($mainBalance, 2),
                    'card_balance' => round($cardBalance, 2),
                ];
            });

        return Inertia::render('Debtors/Index', [
            'debtors' => $debtors,
            'totals' => [
                'main_balance' => round((float) $debtors->sum('main_balance'), 2),
                'card_balance' => round((float) $debtors->sum('card_balance'), 2),
                'total_taken' => round((float) $debtors->sum('amount'), 2),
                'total_repaid' => round((float) $debtors->sum('paid'), 2),
            ],
        ]);
    }

    public function create()
    {
        return Inertia::render('Debtors/Create');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:30',
            'address' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:1000',
        ]);

        $debtor = Debtor::create($validated);

        if ($request->boolean('stay_back')) {
            return back()->with([
                'success' => 'Customer account created.',
                'created_debtor' => [
                    'id' => $debtor->id,
                    'name' => $debtor->name,
                    'phone' => $debtor->phone ?? '',
                ],
            ]);
        }

        return redirect()->route('debtors.show', $debtor->id)
            ->with('success', 'Customer account created.');
    }

    public function show(Debtor $debtor)
    {
        $debtor->load([
            'debts' => function ($query) {
                $query->with(['payments', 'sale.items', 'cardSale.items'])->orderBy('created_at', 'desc');
            },
        ]);

        // Build unified chronological account statement (both credits taken and repayments made)
        $timeline = collect();
        foreach ($debtor->debts as $debt) {
            $timeline->push([
                'key' => "debt-{$debt->id}",
                'type' => 'debt',
                'store_type' => $debt->store_type ?: 'main',
                'amount' => (float) $debt->amount,
                'description' => $debt->description,
                'debt_id' => $debt->id,
                'reference' => $debt->sale?->transaction_number ?? $debt->cardSale?->transaction_number ?? null,
                'timestamp' => $debt->created_at?->toIso8601String(),
                'items' => $debt->sale?->items?->map(function ($i) {
                    if (($i->unit_type ?? 'piece') === 'kg') {
                        $q = rtrim(rtrim(number_format((float) $i->quantity, 3, '.', ''), '0'), '.');
                        return "{$i->product_name} {$q} kg";
                    }
                    return "{$i->product_name} ×" . (int) round((float) $i->quantity);
                })->values()->all()
                    ?? $debt->cardSale?->items?->map(fn ($i) => "{$i->card_name} ×{$i->quantity}")->values()->all()
                    ?? [],
            ]);

            foreach ($debt->payments as $payment) {
                $timeline->push([
                    'key' => "pay-{$payment->id}",
                    'type' => 'payment',
                    'store_type' => $debt->store_type ?: 'main',
                    'amount' => (float) $payment->amount,
                    'description' => $payment->notes ?: ('Payment on: ' . $debt->description),
                    'debt_id' => $debt->id,
                    'payment_id' => $payment->id,
                    'reference' => $payment->reference_number,
                    'timestamp' => $payment->created_at?->toIso8601String(),
                    'items' => [],
                ]);
            }
        }

        // Compute running balance chronologically, then present newest first
        $sortedAsc = $timeline->sortBy('timestamp')->values();
        $running = 0.0;
        $ledgerWithBalance = $sortedAsc->map(function (array $entry) use (&$running) {
            $running += $entry['type'] === 'debt' ? $entry['amount'] : -$entry['amount'];
            $entry['running_balance'] = round(max(0.0, $running), 2);
            return $entry;
        })->reverse()->values()->all();

        return Inertia::render('Debtors/Show', [
            'debtor' => $debtor,
            'timeline' => $ledgerWithBalance,
        ]);
    }

    /**
     * Quick lump-sum payment applied automatically to oldest open debts in the chosen ledger.
     */
    public function recordPayment(Request $request, Debtor $debtor)
    {
        $validated = $request->validate([
            'store_type' => ['required', Rule::in(['main', 'cards'])],
            'amount' => 'required|numeric|gt:0',
            'notes' => 'nullable|string|max:500',
            'payment_method' => 'nullable|string|max:50',
        ]);

        $openDebts = $debtor->debts()
            ->where('store_type', $validated['store_type'])
            ->where('balance', '>', 0)
            ->orderBy('created_at', 'asc')
            ->get();

        $totalAvailable = round((float) $openDebts->sum('balance'), 2);
        $amount = round((float) $validated['amount'], 2);

        if ($totalAvailable <= 0) {
            return back()->withErrors(['amount' => 'No open debt in this ledger.']);
        }
        if ($amount > $totalAvailable + 0.01) {
            return back()->withErrors(['amount' => 'Amount exceeds remaining balance (' . number_format($totalAvailable, 0) . ').']);
        }

        DB::transaction(function () use ($openDebts, $amount, $validated) {
            $remaining = $amount;
            foreach ($openDebts as $debt) {
                if ($remaining <= 0) break;
                $apply = min($remaining, (float) $debt->balance);
                DebtPayment::create([
                    'debt_id' => $debt->id,
                    'amount' => round($apply, 2),
                    'payment_date' => now()->toDateString(),
                    'payment_method' => $validated['payment_method'] ?? 'cash',
                    'notes' => $validated['notes'] ?? null,
                ]);
                $debt->balance = round(max(0.0, (float) $debt->balance - $apply), 2);
                $debt->save();
                $debt->updateStatus();
                $remaining = round($remaining - $apply, 2);
            }
        });

        return back()->with('success', 'Payment recorded: ' . number_format($amount, 0) . ' IQD.');
    }

    /**
     * Quick add credit directly from the debtor's ledger page.
     */
    public function addDebt(Request $request, Debtor $debtor)
    {
        $validated = $request->validate([
            'store_type' => ['required', Rule::in(['main', 'cards'])],
            'amount' => 'required|numeric|gt:0',
            'description' => 'nullable|string|max:500',
            'due_date' => 'nullable|date',
        ]);

        Debt::create([
            'debtor_id' => $debtor->id,
            'store_type' => $validated['store_type'],
            'amount' => $validated['amount'],
            'balance' => $validated['amount'],
            'description' => !empty(trim((string) ($validated['description'] ?? '')))
                ? trim($validated['description'])
                : ($validated['store_type'] === 'cards' ? 'Card credit' : 'Market credit'),
            'due_date' => $validated['due_date'] ?? now()->addDays(30)->toDateString(),
            'status' => 'pending',
        ]);

        return back()->with('success', 'Debt added.');
    }

    public function edit(Debtor $debtor)
    {
        return Inertia::render('Debtors/Edit', [
            'debtor' => $debtor,
        ]);
    }

    public function update(Request $request, Debtor $debtor)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:30',
            'address' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:1000',
        ]);

        $debtor->update($validated);

        return redirect()->route('debtors.show', $debtor->id)
            ->with('success', 'Customer updated.');
    }

    public function destroy(Debtor $debtor)
    {
        $remaining = (float) $debtor->debts()->sum('balance');
        if ($remaining > 0.01) {
            return back()->with('error', "Cannot delete {$debtor->name} while they still owe " . number_format($remaining) . " IQD.");
        }

        \App\Models\AuditLog::record('debtor.delete', $debtor, ['name' => $debtor->name]);
        $debtor->delete();

        return redirect()->route('debtors.index')
            ->with('success', 'Customer deleted.');
    }
}
