<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\CardSale;
use App\Models\CashClose;
use App\Models\Expense;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OperationsController extends Controller
{
    public function index(Request $request): Response
    {
        $date = $request->input('date', now()->toDateString());
        $day = Carbon::parse($date)->toDateString();

        $mainCashSales = round((float) DB::table('sales')
            ->where(fn ($q) => $q->whereNull('status')->orWhere('status', '!=', 'voided'))
            ->whereDate('created_at', $day)
            ->sum('amount_paid'), 2);

        $cardCashSales = round((float) CardSale::query()
            ->where(fn ($q) => $q->whereNull('status')->orWhere('status', '!=', 'voided'))
            ->whereDate('created_at', $day)
            ->sum('amount_paid'), 2);

        $debtCollected = round((float) DB::table('debt_payments')
            ->whereDate('payment_date', $day)
            ->sum('amount'), 2);

        $expensesToday = round((float) Expense::whereDate('expense_date', $day)->sum('amount'), 2);

        $expenses = Expense::with('user:id,name')
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->take(100)
            ->get();

        $closes = CashClose::with('closer:id,name')
            ->orderByDesc('close_date')
            ->orderByDesc('id')
            ->take(30)
            ->get();

        $logs = AuditLog::with('user:id,name')
            ->orderByDesc('id')
            ->take(50)
            ->get();

        return Inertia::render('Operations/Index', [
            'selectedDate' => $day,
            'todaySummary' => [
                'main_cash_sales' => $mainCashSales,
                'card_cash_sales' => $cardCashSales,
                'debt_payments_collected' => $debtCollected,
                'total_expenses' => $expensesToday,
                'net_expected_without_float' => round($mainCashSales + $cardCashSales + $debtCollected - $expensesToday, 2),
            ],
            'expenses' => $expenses,
            'closes' => $closes,
            'auditLogs' => $logs,
        ]);
    }

    public function storeExpense(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'store_type' => ['required', Rule::in(['main', 'cards'])],
            'category' => 'required|string|max:80',
            'amount' => 'required|numeric|gt:0',
            'description' => 'required|string|max:255',
            'expense_date' => 'required|date',
        ]);

        $expense = Expense::create([
            ...$validated,
            'user_id' => auth()->id(),
        ]);

        AuditLog::record('expense.create', $expense, $validated);

        return back()->with('success', 'Expense recorded.');
    }

    public function destroyExpense(Expense $expense): RedirectResponse
    {
        AuditLog::record('expense.delete', $expense, [
            'description' => $expense->description,
            'amount' => (float) $expense->amount,
        ]);
        $expense->delete();

        return back()->with('success', 'Expense removed.');
    }

    public function closeDay(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'close_date' => 'required|date',
            'opening_float' => 'required|numeric|min:0',
            'counted_cash' => 'required|numeric|min:0',
            'notes' => 'nullable|string|max:500',
        ]);

        $day = Carbon::parse($validated['close_date'])->toDateString();

        $mainCashSales = round((float) DB::table('sales')
            ->where(fn ($q) => $q->whereNull('status')->orWhere('status', '!=', 'voided'))
            ->whereDate('created_at', $day)
            ->sum('amount_paid'), 2);
        $cardCashSales = round((float) CardSale::query()
            ->where(fn ($q) => $q->whereNull('status')->orWhere('status', '!=', 'voided'))
            ->whereDate('created_at', $day)
            ->sum('amount_paid'), 2);
        $debtCollected = round((float) DB::table('debt_payments')
            ->whereDate('payment_date', $day)
            ->sum('amount'), 2);
        $totalExpenses = round((float) Expense::whereDate('expense_date', $day)->sum('amount'), 2);

        $opening = round((float) $validated['opening_float'], 2);
        $counted = round((float) $validated['counted_cash'], 2);
        $expected = round($opening + $mainCashSales + $cardCashSales + $debtCollected - $totalExpenses, 2);
        $variance = round($counted - $expected, 2);

        $close = CashClose::create([
            'closed_by' => auth()->id(),
            'close_date' => $day,
            'opening_float' => $opening,
            'main_cash_sales' => $mainCashSales,
            'card_cash_sales' => $cardCashSales,
            'debt_payments_collected' => $debtCollected,
            'total_expenses' => $totalExpenses,
            'expected_cash' => $expected,
            'counted_cash' => $counted,
            'variance' => $variance,
            'notes' => $validated['notes'] ?? null,
        ]);

        AuditLog::record('cash_close.create', $close, [
            'close_date' => $day,
            'expected_cash' => $expected,
            'counted_cash' => $counted,
            'variance' => $variance,
        ]);

        return back()->with('success', "Day {$day} closed (variance: " . number_format($variance) . " IQD).");
    }
}
