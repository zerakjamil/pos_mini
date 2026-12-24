<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSaleRequest;
use App\Models\Debt;
use App\Models\Debtor;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Routing\Controller as Controller;
use Illuminate\Support\Facades\{DB, Log};
use Illuminate\Support\Str;
use Inertia\{Inertia, Response};

class SalesController extends Controller
{
    public function store(StoreSaleRequest $request)
    {
        $validated = $request->validated();

        try {
            $result = DB::transaction(function () use ($validated) {
                $transactionNumber = 'TRX-' . strtoupper(Str::random(10));
                $paymentType = $validated['payment_type'];
                $totalAmount = 0.0;
                $preparedItems = [];

                foreach ($validated['items'] as $item) {
                    $product = Product::query()->lockForUpdate()->findOrFail($item['id']);
                    $qty = (int) $item['quantity'];

                    if ($product->stock < $qty) {
                        throw new \RuntimeException("Insufficient stock for {$product->name} ({$product->stock} remaining).");
                    }

                    $unitPrice = (float) $item['price'];
                    $unitCost = 0.0;
                    if ($product->batch_price !== null && $product->units_per_batch && (float) $product->units_per_batch > 0) {
                        $unitCost = round((float) $product->batch_price / (float) $product->units_per_batch, 2);
                    }

                    $subtotal = round($unitPrice * $qty, 2);
                    $totalAmount += $subtotal;

                    $preparedItems[] = [
                        'product' => $product,
                        'quantity' => $qty,
                        'unit_price' => $unitPrice,
                        'unit_cost' => $unitCost,
                        'subtotal' => $subtotal,
                    ];
                }

                $totalAmount = round($totalAmount, 2);
                $rawPaid = (float) ($validated['amount_paid'] ?? 0);

                if ($paymentType === 'cash') {
                    if ($rawPaid < $totalAmount) {
                        throw new \RuntimeException('Amount paid must be at least equal to the total.');
                    }
                    $recordedPaid = $totalAmount;
                    $changeAmount = round($rawPaid - $totalAmount, 2);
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
                    'amount_paid' => $recordedPaid,
                    'change_amount' => $changeAmount,
                    'payment_method' => $validated['payment_method'],
                    'payment_status' => $paymentStatus,
                    'cashier_name' => auth()->user()->name,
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
                        'quantity' => $item['quantity'],
                        'unit_price' => $item['unit_price'],
                        'unit_cost' => $item['unit_cost'],
                        'subtotal' => $item['subtotal'],
                    ]);

                    $product->stock -= $item['quantity'];
                    $product->save();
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

                return compact('sale', 'debt', 'transactionNumber');
            });

            return redirect()->route('cashier')->with([
                'success' => 'Transaction completed successfully!',
                'transaction_number' => $result['transactionNumber'],
                'sale_id' => $result['sale']->id,
                'debt_id' => $result['debt']?->id,
            ]);
        } catch (\Throwable $e) {
            Log::error('Transaction failed: ' . $e->getMessage());

            return redirect()->route('cashier')->with('error', 'Transaction failed: ' . $e->getMessage());
        }
    }

    public function index(): Response
    {
        $query = Sale::with(['items', 'user', 'debtor'])->latest();
        if (!auth()->user()->isSupervisor()) {
            $query->where('user_id', auth()->id());
        }

        $sales = $query->get()->map(function ($sale) {
            return [
                'id' => $sale->id,
                'transaction_number' => $sale->transaction_number,
                'total_amount' => $sale->total_amount,
                'amount_paid' => $sale->amount_paid,
                'change_amount' => $sale->change_amount,
                'payment_method' => $sale->payment_method,
                'payment_status' => $sale->payment_status,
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
        ]);
    }

    public function show(Sale $sale): Response
    {
        if (!auth()->user()->isSupervisor() && $sale->user_id !== auth()->id()) {
            abort(403, 'Unauthorized action.');
        }

        $sale->load(['items.product', 'user', 'debtor', 'debt']);

        return Inertia::render('Sales/Show', [
            'sale' => $sale,
            'userRole' => auth()->user()->role,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Sales/Create');
    }

    public function getByTransactionNumber($transactionNumber)
    {
        $sale = Sale::with(['items', 'debtor', 'debt'])
            ->where('transaction_number', $transactionNumber)
            ->first();

        if (!$sale) {
            return response()->json(['error' => 'Sale not found'], 404);
        }

        if (!auth()->user()->isSupervisor() && $sale->user_id !== auth()->id()) {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        return response()->json($sale);
    }
}
