<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSaleRequest;
use App\Models\AuditLog;
use App\Models\Debt;
use App\Models\Debtor;
use App\Models\Product;
use App\Models\ProductStockLog;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\StoreSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as Controller;
use Illuminate\Support\Facades\{DB, Log};
use Illuminate\Support\Str;
use Inertia\{Inertia, Response};

class SalesController extends Controller
{
    public function store(StoreSaleRequest $request)
    {
        $validated = $request->validated();
        $idempotencyKey = !empty($validated['idempotency_key']) ? (string) $validated['idempotency_key'] : null;

        // Idempotent replay guard: prevents duplicate sales/debts from double-clicks or network retries
        if ($idempotencyKey) {
            $existing = Sale::with(['items', 'debtor'])->where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return redirect()->route('cashier')->with([
                    'success' => 'Transaction already recorded.',
                    'transaction_number' => $existing->transaction_number,
                    'sale_id' => $existing->id,
                    'receipt' => $this->buildReceiptFlash($existing),
                ]);
            }
        }

        try {
            $result = DB::transaction(function () use ($validated, $idempotencyKey) {
                $transactionNumber = 'TRX-' . strtoupper(Str::random(10));
                $paymentType = $validated['payment_type'];
                $totalAmount = 0.0;
                $preparedItems = [];

                // Aggregate duplicate product IDs so stock checks cannot be bypassed by repeating a line
                $qtyByProduct = [];
                foreach ($validated['items'] as $item) {
                    $pid = (int) $item['id'];
                    $qtyByProduct[$pid] = round(($qtyByProduct[$pid] ?? 0.0) + (float) $item['quantity'], 3);
                }

                foreach ($qtyByProduct as $pid => $qty) {
                    $product = Product::query()->lockForUpdate()->findOrFail($pid);

                    if (!$product->isWeighted()) {
                        if ($qty < 1 || abs($qty - round($qty)) >= 0.0001) {
                            throw new \RuntimeException("Quantity for {$product->name} must be a whole number.");
                        }
                        $qty = (float) round($qty);
                    }

                    if ((float) $product->stock + 0.0001 < $qty) {
                        $avail = rtrim(rtrim(number_format((float) $product->stock, 3, '.', ''), '0'), '.');
                        $unitSuffix = $product->isWeighted() ? ' kg' : '';
                        throw new \RuntimeException("Insufficient stock for {$product->name} ({$avail}{$unitSuffix} remaining).");
                    }

                    // Authoritative server-side price (never trust client-submitted price)
                    $unitPrice = (float) $product->price;
                    $unitCost = 0.0;
                    if ($product->batch_price !== null && $product->units_per_batch && (float) $product->units_per_batch > 0) {
                        $unitCost = round((float) $product->batch_price / (float) $product->units_per_batch, 4);
                    }

                    $subtotal = round($unitPrice * $qty, 2);
                    $totalAmount += $subtotal;

                    $preparedItems[] = [
                        'product' => $product,
                        'quantity' => $qty,
                        'unit_price' => $unitPrice,
                        'unit_cost' => round($unitCost, 2),
                        'subtotal' => $subtotal,
                    ];
                }

                $discountAmount = round((float) ($validated['discount_amount'] ?? 0), 2);
                if ($discountAmount > $totalAmount) {
                    throw new \RuntimeException('Discount cannot exceed the subtotal.');
                }
                if ($discountAmount > 0 && !auth()->user()->isSupervisor()) {
                    $maxCashierDiscount = (float) StoreSetting::getValue('cashier_max_discount', 1000);
                    if ($discountAmount > $maxCashierDiscount) {
                        throw new \RuntimeException("Cashier discount cannot exceed {$maxCashierDiscount} IQD.");
                    }
                }

                $totalAmount = round(max(0.0, $totalAmount - $discountAmount), 2);
                $rawPaid = (float) ($validated['amount_paid'] ?? 0);

                if ($paymentType === 'cash') {
                    if ($rawPaid + 0.001 < $totalAmount) {
                        throw new \RuntimeException('Amount paid must be at least equal to the total.');
                    }
                    $recordedPaid = $totalAmount;
                    $changeAmount = round(max(0.0, $rawPaid - $totalAmount), 2);
                    $paymentStatus = 'paid';
                    $debtAmount = 0.0;
                } elseif ($paymentType === 'partial') {
                    if ($rawPaid <= 0 || $rawPaid >= $totalAmount) {
                        throw new \RuntimeException('Partial payment must be greater than 0 and less than the total.');
                    }
                    $recordedPaid = round($rawPaid, 2);
                    $changeAmount = 0.0;
                    $paymentStatus = 'partial';
                    $debtAmount = round($totalAmount - $recordedPaid, 2);
                } else {
                    $recordedPaid = 0.0;
                    $changeAmount = 0.0;
                    $paymentStatus = 'debt';
                    $debtAmount = $totalAmount;
                }

                $saleData = [
                    'user_id' => auth()->id(),
                    'transaction_number' => $transactionNumber,
                    'total_amount' => $totalAmount,
                    'discount_amount' => $discountAmount,
                    'amount_paid' => $recordedPaid,
                    'change_amount' => $changeAmount,
                    'payment_method' => $validated['payment_method'],
                    'payment_status' => $paymentStatus,
                    'cashier_name' => auth()->user()->name,
                    'idempotency_key' => $idempotencyKey,
                    'status' => 'completed',
                ];

                $debtor = null;
                if (in_array($paymentType, ['debt', 'partial'], true) && !empty($validated['debtor_id'])) {
                    $debtor = Debtor::findOrFail($validated['debtor_id']);
                    $saleData['debtor_id'] = $debtor->id;
                    $saleData['customer_name'] = $debtor->name;
                    $saleData['customer_phone'] = $debtor->phone;
                }

                $sale = Sale::create($saleData);

                foreach ($preparedItems as $item) {
                    /** @var Product $product */
                    $product = $item['product'];
                    SaleItem::create([
                        'sale_id' => $sale->id,
                        'product_id' => $product->id,
                        'product_name' => $product->name,
                        'unit_type' => $product->unit_type ?? 'piece',
                        'quantity' => $item['quantity'],
                        'unit_price' => $item['unit_price'],
                        'unit_cost' => $item['unit_cost'],
                        'subtotal' => $item['subtotal'],
                    ]);

                    $stockAfter = max(0, round((float) $product->stock - $item['quantity'], 3));
                    $product->stock = $stockAfter;
                    $product->save();

                    ProductStockLog::create([
                        'product_id' => $product->id,
                        'user_id' => auth()->id(),
                        'quantity_change' => -$item['quantity'],
                        'stock_after' => $stockAfter,
                        'unit_cost' => $item['unit_cost'],
                        'reason' => 'sale',
                        'notes' => "Sale #{$transactionNumber}",
                    ]);
                }

                $debt = null;
                if ($debtAmount > 0 && $debtor) {
                    $itemCount = count($preparedItems);
                    $description = $paymentType === 'partial'
                        ? "Main store sale #{$transactionNumber} (partial payment, {$itemCount} items)"
                        : "Main store sale #{$transactionNumber} ({$itemCount} items)";

                    $debt = Debt::create([
                        'debtor_id' => $debtor->id,
                        'store_type' => 'main',
                        'sale_id' => $sale->id,
                        'amount' => $debtAmount,
                        'balance' => $debtAmount,
                        'description' => $description,
                        'due_date' => $validated['due_date'] ?? now()->addDays(30)->toDateString(),
                        'status' => 'pending',
                    ]);
                }

                if ($discountAmount > 0) {
                    AuditLog::record('sale.discount', $sale, [
                        'transaction_number' => $transactionNumber,
                        'discount_amount' => $discountAmount,
                        'total_amount' => $totalAmount,
                    ]);
                }

                return compact('sale', 'debt', 'transactionNumber');
            });

            return redirect()->route('cashier')->with([
                'success' => 'Transaction completed successfully!',
                'transaction_number' => $result['transactionNumber'],
                'sale_id' => $result['sale']->id,
                'receipt' => $this->buildReceiptFlash($result['sale']),
                'debt_id' => $result['debt']?->id,
            ]);
        } catch (\Throwable $e) {
            Log::error('Transaction failed: ' . $e->getMessage());

            return redirect()->route('cashier')->with('error', 'Transaction failed: ' . $e->getMessage());
        }
    }

    public function void(Request $request, Sale $sale): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:255',
            'restock' => 'nullable|boolean',
        ]);

        $restock = $validated['restock'] ?? true;

        try {
            DB::transaction(function () use ($sale, $validated, $restock) {
                $locked = Sale::with(['items', 'debt'])->lockForUpdate()->findOrFail($sale->id);
                if ($locked->status === 'voided') {
                    throw new \RuntimeException('This sale has already been voided.');
                }

                if ($restock) {
                    foreach ($locked->items as $item) {
                        $product = Product::query()->lockForUpdate()->find($item->product_id);
                        if (!$product) {
                            continue;
                        }
                        $stockAfter = round((float) $product->stock + (float) $item->quantity, 3);
                        $product->stock = $stockAfter;
                        $product->save();

                        ProductStockLog::create([
                            'product_id' => $product->id,
                            'user_id' => auth()->id(),
                            'quantity_change' => (float) $item->quantity,
                            'stock_after' => $stockAfter,
                            'unit_cost' => (float) $item->unit_cost,
                            'reason' => 'void',
                            'notes' => "Void #{$locked->transaction_number}: {$validated['reason']}",
                        ]);
                    }
                }

                foreach ($locked->debt as $debt) {
                    $debt->balance = 0;
                    $debt->status = 'paid';
                    $debt->description = trim($debt->description . " [VOIDED: {$validated['reason']}]");
                    $debt->save();
                }

                $locked->update([
                    'status' => 'voided',
                    'voided_at' => now(),
                    'voided_by' => auth()->id(),
                    'void_reason' => $validated['reason'],
                ]);

                AuditLog::record('sale.void', $locked, [
                    'transaction_number' => $locked->transaction_number,
                    'total_amount' => (float) $locked->total_amount,
                    'restocked' => (bool) $restock,
                    'reason' => $validated['reason'],
                ]);
            });

            return back()->with('success', "Sale {$sale->transaction_number} voided.");
        } catch (\Throwable $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    public function index(Request $request): Response
    {
        $isSupervisor = auth()->user()->isSupervisor();
        $query = Sale::with(['items', 'user', 'debtor'])->latest();
        if (!$isSupervisor) {
            $query->where('user_id', auth()->id());
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('transaction_number', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('cashier_name', 'like', "%{$search}%");
            });
        }
        if ($status = $request->input('payment_status')) {
            if (in_array($status, ['paid', 'partial', 'debt'], true)) {
                $query->where('payment_status', $status);
            }
        }
        if ($date = $request->input('date')) {
            $query->whereDate('created_at', $date);
        }

        $sales = $query->take(500)->get()->map(function ($sale) {
            return [
                'id' => $sale->id,
                'transaction_number' => $sale->transaction_number,
                'total_amount' => (float) $sale->total_amount,
                'discount_amount' => (float) ($sale->discount_amount ?? 0),
                'amount_paid' => (float) $sale->amount_paid,
                'change_amount' => (float) $sale->change_amount,
                'payment_method' => $sale->payment_method,
                'payment_status' => $sale->payment_status,
                'status' => $sale->status ?? 'completed',
                'void_reason' => $sale->void_reason,
                'cashier_name' => $sale->cashier_name,
                'customer_name' => $sale->customer_name,
                'created_at' => $sale->created_at,
                'items_count' => $sale->items->count(),
                'user' => $sale->user ? [
                    'id' => $sale->user->id,
                    'name' => $sale->user->name,
                ] : null,
                'debtor' => $sale->debtor ? [
                    'id' => $sale->debtor->id,
                    'name' => $sale->debtor->name,
                ] : null,
            ];
        });

        return Inertia::render('Sales/Index', [
            'sales' => $sales,
            'userRole' => auth()->user()->role,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'payment_status' => (string) $request->input('payment_status', ''),
                'date' => (string) $request->input('date', ''),
            ],
        ]);
    }

    public function show(Sale $sale): Response
    {
        $isSupervisor = auth()->user()->isSupervisor();
        if (!$isSupervisor && $sale->user_id !== auth()->id()) {
            abort(403, 'Unauthorized action.');
        }

        $sale->load(['items', 'user', 'debtor', 'debt']);

        // Never leak unit_cost / batch_price to non-supervisors
        if (!$isSupervisor) {
            $sale->items->each(fn ($item) => $item->makeHidden(['unit_cost']));
        }

        return Inertia::render('Sales/Show', [
            'sale' => $sale,
            'userRole' => auth()->user()->role,
            'canVoid' => $isSupervisor,
        ]);
    }

    public function getByTransactionNumber($transactionNumber)
    {
        $sale = Sale::with(['items', 'debtor', 'debt'])
            ->where('transaction_number', $transactionNumber)
            ->first();

        if (!$sale) {
            return response()->json(['error' => 'Sale not found'], 404);
        }

        $isSupervisor = auth()->user()->isSupervisor();
        if (!$isSupervisor && $sale->user_id !== auth()->id()) {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        if (!$isSupervisor) {
            $sale->items->each(fn ($item) => $item->makeHidden(['unit_cost']));
        }

        return response()->json($sale);
    }

    private function buildReceiptFlash(Sale $sale): array
    {
        $total = (float) $sale->total_amount;
        $paid = (float) $sale->amount_paid;
        $debtDue = $sale->payment_status === 'paid' ? 0.0 : max(0.0, $total - $paid);
        $customerTotalDebt = 0.0;
        if ($sale->debtor_id) {
            $customerTotalDebt = (float) Debt::where('debtor_id', $sale->debtor_id)->sum('balance');
        }

        return [
            'transaction_number' => $sale->transaction_number,
            'created_at' => $sale->created_at?->toIso8601String(),
            'cashier_name' => $sale->cashier_name,
            'customer_name' => $sale->customer_name,
            'payment_status' => $sale->payment_status,
            'total_amount' => $total,
            'discount_amount' => (float) ($sale->discount_amount ?? 0),
            'amount_paid' => $paid,
            'change_amount' => (float) $sale->change_amount,
            'debt_due' => $debtDue,
            'customer_total_debt' => round($customerTotalDebt, 2),
            'items' => $sale->items()->get(['product_name', 'unit_type', 'quantity', 'unit_price', 'subtotal'])->map(fn ($i) => [
                'product_name' => $i->product_name,
                'unit_type' => $i->unit_type ?? 'piece',
                'quantity' => (float) $i->quantity,
                'unit_price' => (float) $i->unit_price,
                'subtotal' => (float) $i->subtotal,
            ])->values()->all(),
        ];
    }
}
