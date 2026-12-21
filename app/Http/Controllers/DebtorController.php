<?php

namespace App\Http\Controllers;

use App\Models\Debtor;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DebtorController extends Controller
{
    public function index()
    {
        $debtors = Debtor::with('debts')
            ->withCount('debts')
            ->orderBy('name')
            ->get()
            ->map(function ($debtor) {
                $mainBalance = (float) $debtor->debts->where('store_type', 'main')->sum('balance');
                $cardBalance = (float) $debtor->debts->where('store_type', 'cards')->sum('balance');

                return [
                    'id' => $debtor->id,
                    'name' => $debtor->name,
                    'email' => $debtor->email,
                    'phone' => $debtor->phone,
                    'address' => $debtor->address,
                    'notes' => $debtor->notes,
                    'created_at' => $debtor->created_at,
                    'updated_at' => $debtor->updated_at,
                    'debts_count' => $debtor->debts_count,
                    'amount' => (float) $debtor->debts->sum('amount'),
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
                'success' => 'Customer added successfully.',
                'created_debtor' => [
                    'id' => $debtor->id,
                    'name' => $debtor->name,
                    'phone' => $debtor->phone ?? '',
                ],
            ]);
        }

        return redirect()->route('debtors.show', $debtor->id)
            ->with('success', 'Debtor created successfully');
    }

    public function show(Debtor $debtor)
    {
        $debtor->load([
            'debts' => function ($query) {
                $query->with('payments')->orderBy('created_at', 'desc');
            },
        ]);

        return Inertia::render('Debtors/Show', [
            'debtor' => $debtor,
        ]);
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
            ->with('success', 'Debtor updated successfully');
    }

    public function destroy(Debtor $debtor)
    {
        $debtor->delete();

        return redirect()->route('debtors.index')
            ->with('success', 'Debtor deleted successfully');
    }
}
