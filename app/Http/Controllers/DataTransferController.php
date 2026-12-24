<?php

namespace App\Http\Controllers;

use App\Models\Card;
use App\Models\CardSale;
use App\Models\CardSaleItem;
use App\Models\CardStockLog;
use App\Models\Category;
use App\Models\Debt;
use App\Models\Debtor;
use App\Models\DebtPayment;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\StoreSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DataTransferController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('DataTransfer/Index', [
            'counts' => [
                'categories' => Category::count(),
                'products' => Product::count(),
                'cards' => Card::count(),
                'debtors' => Debtor::count(),
                'debts' => Debt::count(),
                'payments' => DebtPayment::count(),
                'sales' => Sale::count(),
                'card_sales' => CardSale::count(),
            ],
        ]);
    }

    public function exportJson(Request $request): StreamedResponse
    {
        $scope = $request->query('scope', 'catalog') === 'full' ? 'full' : 'catalog';

        $payload = [
            'format' => 'pos-mini-export',
            'version' => '1.0',
            'scope' => $scope,
            'exported_at' => now()->toIso8601String(),
            'data' => [
                'categories' => Category::orderBy('id')->get()->toArray(),
                'products' => Product::orderBy('id')->get()->toArray(),
                'cards' => Card::orderBy('id')->get()->toArray(),
                'store_settings' => StoreSetting::orderBy('id')->get()->toArray(),
            ],
        ];

        if ($scope === 'full') {
            $payload['data']['debtors'] = Debtor::orderBy('id')->get()->toArray();
            $payload['data']['sales'] = Sale::orderBy('id')->get()->toArray();
            $payload['data']['sale_items'] = SaleItem::orderBy('id')->get()->toArray();
            $payload['data']['card_sales'] = CardSale::orderBy('id')->get()->toArray();
            $payload['data']['card_sale_items'] = CardSaleItem::orderBy('id')->get()->toArray();
            $payload['data']['card_stock_logs'] = CardStockLog::orderBy('id')->get()->toArray();
            $payload['data']['debts'] = Debt::orderBy('id')->get()->toArray();
            $payload['data']['debt_payments'] = DebtPayment::orderBy('id')->get()->toArray();
        }

        $filename = "pos-mini-{$scope}-" . now()->format('Y-m-d-His') . '.json';

        return response()->streamDownload(function () use ($payload) {
            echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        }, $filename, [
            'Content-Type' => 'application/json; charset=UTF-8',
        ]);
    }

    public function exportCsv(string $type): StreamedResponse
    {
        $filename = "pos-mini-{$type}-" . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($type) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM so Excel opens Kurdish/Arabic text cleanly
            fwrite($out, "\xEF\xBB\xBF");

            if ($type === 'products') {
                fputcsv($out, ['ID', 'Name', 'Barcode', 'Brand', 'Category', 'Box Cost', 'Units Per Box', 'Unit Cost', 'Sell Price', 'Unit Profit', 'Stock', 'Reorder Level', 'Expiration Date']);
                Product::with('category')->orderBy('name')->each(function (Product $p) use ($out) {
                    $unitCost = ($p->batch_price !== null && $p->units_per_batch > 0) ? round($p->batch_price / $p->units_per_batch, 2) : 0;
                    fputcsv($out, [
                        $p->id,
                        $p->name,
                        $p->barcode,
                        $p->brand,
                        $p->category?->name ?? '',
                        $p->batch_price,
                        $p->units_per_batch,
                        $unitCost,
                        $p->price,
                        round($p->price - $unitCost, 2),
                        $p->stock,
                        $p->reorder_level,
                        $p->expiration_date?->format('Y-m-d') ?? '',
                    ]);
                });
            } elseif ($type === 'cards') {
                fputcsv($out, ['ID', 'Provider', 'Name', 'Cost Price', 'Sell Price', 'Unit Profit', 'Stock', 'Reorder Level', 'Active']);
                Card::orderBy('provider')->orderBy('name')->each(function (Card $c) use ($out) {
                    fputcsv($out, [
                        $c->id,
                        $c->provider,
                        $c->name,
                        $c->cost_price,
                        $c->sell_price,
                        $c->unit_profit,
                        $c->stock,
                        $c->reorder_level,
                        $c->is_active ? 'yes' : 'no',
                    ]);
                });
            } elseif ($type === 'debtors') {
                fputcsv($out, ['ID', 'Name', 'Main Store Debt', 'Card Store Debt', 'Total Remaining', 'Total Taken', 'Total Repaid']);
                Debtor::with('debts')->orderBy('name')->each(function (Debtor $d) use ($out) {
                    $mainBal = $d->debts->where('store_type', 'main')->sum('balance');
                    $cardBal = $d->debts->where('store_type', 'cards')->sum('balance');
                    $totalTaken = $d->debts->sum('amount');
                    $totalPaid = max(0, $totalTaken - ($mainBal + $cardBal));
                    fputcsv($out, [
                        $d->id,
                        $d->name,
                        round($mainBal, 2),
                        round($cardBal, 2),
                        round($mainBal + $cardBal, 2),
                        round($totalTaken, 2),
                        round($totalPaid, 2),
                    ]);
                });
            } else {
                fputcsv($out, ['Message']);
                fputcsv($out, ['Unknown export type']);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function preview(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|max:51200',
        ]);

        $raw = file_get_contents($request->file('file')->getRealPath());
        $payload = json_decode($raw, true);

        if (!is_array($payload) || ($payload['format'] ?? null) !== 'pos-mini-export' || !isset($payload['data']) || !is_array($payload['data'])) {
            return response()->json(['error' => 'Invalid POS Mini export file.'], 422);
        }

        $data = $payload['data'];

        return response()->json([
            'scope' => $payload['scope'] ?? 'catalog',
            'exported_at' => $payload['exported_at'] ?? null,
            'counts' => [
                'categories' => count($data['categories'] ?? []),
                'products' => count($data['products'] ?? []),
                'cards' => count($data['cards'] ?? []),
                'store_settings' => count($data['store_settings'] ?? []),
                'debtors' => count($data['debtors'] ?? []),
                'debts' => count($data['debts'] ?? []),
                'debt_payments' => count($data['debt_payments'] ?? []),
                'sales' => count($data['sales'] ?? []),
                'card_sales' => count($data['card_sales'] ?? []),
            ],
        ]);
    }

    public function importJson(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => 'required|file|max:51200',
            'mode' => 'required|in:merge,replace',
        ]);

        $raw = file_get_contents($request->file('file')->getRealPath());
        $payload = json_decode($raw, true);

        if (!is_array($payload) || ($payload['format'] ?? null) !== 'pos-mini-export' || !isset($payload['data']) || !is_array($payload['data'])) {
            return back()->withErrors(['file' => 'Invalid POS Mini export file. Please upload a .json file exported from POS Mini.']);
        }

        $data = $payload['data'];
        $scope = ($payload['scope'] ?? 'catalog') === 'full' ? 'full' : 'catalog';
        $mode = $request->input('mode');
        $summary = ['categories' => 0, 'products' => 0, 'cards' => 0, 'debtors' => 0, 'debts' => 0, 'payments' => 0];

        DB::transaction(function () use ($data, $scope, $mode, &$summary) {
            if ($mode === 'replace') {
                if ($scope === 'full') {
                    DebtPayment::query()->delete();
                    Debt::query()->delete();
                    SaleItem::query()->delete();
                    Sale::query()->delete();
                    CardStockLog::query()->delete();
                    CardSaleItem::query()->delete();
                    CardSale::query()->delete();
                    Debtor::query()->delete();
                }
                Product::query()->delete();
                Category::query()->delete();
                Card::query()->delete();
            }

            // 1. Categories (map old ID -> new ID)
            $categoryIdMap = [];
            foreach ($data['categories'] ?? [] as $row) {
                $oldId = $row['id'] ?? null;
                $cat = Category::firstOrCreate(
                    ['name' => $row['name']],
                    [
                        'description' => $row['description'] ?? null,
                        'color' => $row['color'] ?? null,
                        'active' => (bool) ($row['active'] ?? true),
                    ]
                );
                if ($oldId !== null) {
                    $categoryIdMap[$oldId] = $cat->id;
                }
                $summary['categories']++;
            }

            // 2. Products
            foreach ($data['products'] ?? [] as $row) {
                $mappedCatId = isset($row['category_id'], $categoryIdMap[$row['category_id']])
                    ? $categoryIdMap[$row['category_id']]
                    : null;

                $attrs = [
                    'name' => $row['name'],
                    'barcode' => !empty($row['barcode']) ? $row['barcode'] : null,
                    'price' => $row['price'] ?? 0,
                    'batch_price' => $row['batch_price'] ?? 0,
                    'units_per_batch' => max(1, (int) ($row['units_per_batch'] ?? 1)),
                    'category_id' => $mappedCatId,
                    'stock' => (int) ($row['stock'] ?? 0),
                    'reorder_level' => $row['reorder_level'] ?? 5,
                    'brand' => $row['brand'] ?? null,
                    'expiration_date' => !empty($row['expiration_date']) ? substr((string) $row['expiration_date'], 0, 10) : null,
                ];

                if (!empty($attrs['barcode'])) {
                    Product::updateOrCreate(['barcode' => $attrs['barcode']], $attrs);
                } else {
                    Product::updateOrCreate(['name' => $attrs['name']], $attrs);
                }
                $summary['products']++;
            }

            // 3. Card Store catalog
            foreach ($data['cards'] ?? [] as $row) {
                Card::updateOrCreate(
                    ['provider' => $row['provider'], 'name' => $row['name']],
                    [
                        'denomination' => $row['denomination'] ?? null,
                        'cost_price' => $row['cost_price'] ?? 0,
                        'sell_price' => $row['sell_price'] ?? 0,
                        'stock' => (int) ($row['stock'] ?? 0),
                        'reorder_level' => (int) ($row['reorder_level'] ?? 5),
                        'is_active' => (bool) ($row['is_active'] ?? true),
                        'notes' => $row['notes'] ?? null,
                    ]
                );
                $summary['cards']++;
            }

            // 4. Store settings
            foreach ($data['store_settings'] ?? [] as $row) {
                if (!empty($row['key'])) {
                    StoreSetting::updateOrCreate(
                        ['key' => $row['key']],
                        ['value' => $row['value'] ?? null]
                    );
                }
            }

            // 5. Full history (debtors, debts, payments, sales) when present
            if ($scope === 'full') {
                $debtorIdMap = [];
                foreach ($data['debtors'] ?? [] as $row) {
                    $oldId = $row['id'] ?? null;
                    $debtor = Debtor::firstOrCreate(
                        ['name' => $row['name']],
                        [
                            'email' => $row['email'] ?? null,
                            'phone' => $row['phone'] ?? null,
                            'address' => $row['address'] ?? null,
                            'notes' => $row['notes'] ?? null,
                        ]
                    );
                    if ($oldId !== null) {
                        $debtorIdMap[$oldId] = $debtor->id;
                    }
                    $summary['debtors']++;
                }

                $saleIdMap = [];
                $userId = auth()->id();
                foreach ($data['sales'] ?? [] as $row) {
                    $oldId = $row['id'] ?? null;
                    $tx = $row['transaction_number'] ?? null;
                    if (!$tx) continue;
                    $sale = Sale::firstOrCreate(
                        ['transaction_number' => $tx],
                        [
                            'user_id' => $userId,
                            'debtor_id' => isset($row['debtor_id'], $debtorIdMap[$row['debtor_id']]) ? $debtorIdMap[$row['debtor_id']] : null,
                            'total_amount' => $row['total_amount'] ?? 0,
                            'amount_paid' => $row['amount_paid'] ?? 0,
                            'change_amount' => $row['change_amount'] ?? 0,
                            'payment_method' => $row['payment_method'] ?? 'cash',
                            'payment_status' => $row['payment_status'] ?? 'paid',
                            'cashier_name' => $row['cashier_name'] ?? null,
                            'customer_name' => $row['customer_name'] ?? null,
                            'customer_phone' => $row['customer_phone'] ?? null,
                            'created_at' => $row['created_at'] ?? now(),
                            'updated_at' => $row['updated_at'] ?? now(),
                        ]
                    );
                    if ($oldId !== null) {
                        $saleIdMap[$oldId] = $sale->id;
                    }
                }

                if ($mode === 'replace') {
                    foreach ($data['sale_items'] ?? [] as $row) {
                        if (!isset($row['sale_id'], $saleIdMap[$row['sale_id']])) continue;
                        SaleItem::create([
                            'sale_id' => $saleIdMap[$row['sale_id']],
                            'product_id' => (string) ($row['product_id'] ?? ''),
                            'product_name' => $row['product_name'] ?? '',
                            'quantity' => (int) ($row['quantity'] ?? 1),
                            'unit_price' => $row['unit_price'] ?? 0,
                            'unit_cost' => $row['unit_cost'] ?? 0,
                            'subtotal' => $row['subtotal'] ?? 0,
                        ]);
                    }
                }

                $debtIdMap = [];
                foreach ($data['debts'] ?? [] as $row) {
                    $oldId = $row['id'] ?? null;
                    if (!isset($row['debtor_id'], $debtorIdMap[$row['debtor_id']])) continue;
                    $debt = Debt::create([
                        'debtor_id' => $debtorIdMap[$row['debtor_id']],
                        'store_type' => $row['store_type'] ?? 'main',
                        'sale_id' => isset($row['sale_id'], $saleIdMap[$row['sale_id']]) ? $saleIdMap[$row['sale_id']] : null,
                        'amount' => $row['amount'] ?? 0,
                        'balance' => $row['balance'] ?? 0,
                        'description' => $row['description'] ?? 'Imported debt',
                        'due_date' => !empty($row['due_date']) ? substr((string) $row['due_date'], 0, 10) : now()->addDays(30)->toDateString(),
                        'status' => $row['status'] ?? 'pending',
                    ]);
                    if (!empty($row['created_at'])) {
                        $debt->timestamps = false;
                        $debt->created_at = $row['created_at'];
                        $debt->updated_at = $row['updated_at'] ?? $row['created_at'];
                        $debt->save();
                    }
                    if ($oldId !== null) {
                        $debtIdMap[$oldId] = $debt->id;
                    }
                    $summary['debts']++;
                }

                foreach ($data['debt_payments'] ?? [] as $row) {
                    if (!isset($row['debt_id'], $debtIdMap[$row['debt_id']])) continue;
                    $payment = DebtPayment::create([
                        'debt_id' => $debtIdMap[$row['debt_id']],
                        'amount' => $row['amount'] ?? 0,
                        'payment_date' => !empty($row['payment_date']) ? substr((string) $row['payment_date'], 0, 10) : now()->toDateString(),
                        'payment_method' => $row['payment_method'] ?? 'cash',
                        'reference_number' => $row['reference_number'] ?? null,
                        'notes' => $row['notes'] ?? null,
                    ]);
                    if (!empty($row['created_at'])) {
                        $payment->timestamps = false;
                        $payment->created_at = $row['created_at'];
                        $payment->updated_at = $row['updated_at'] ?? $row['created_at'];
                        $payment->save();
                    }
                    $summary['payments']++;
                }
            }
        });

        $msg = "Import complete: {$summary['categories']} categories, {$summary['products']} products, {$summary['cards']} cards";
        if ($scope === 'full') {
            $msg .= ", {$summary['debtors']} debtors, {$summary['debts']} debts, {$summary['payments']} payments";
        }

        return back()->with('success', $msg . '.');
    }
}
