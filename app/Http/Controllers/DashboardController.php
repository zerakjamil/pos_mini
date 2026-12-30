<?php

namespace App\Http\Controllers;

use App\Models\{Card, CardSale, Debt, Product, Sale, User};
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as Controller;
use Illuminate\Support\Facades\DB;
use Inertia\{Inertia, Response};

class DashboardController extends Controller
{
    public function __construct()
    {
        $this->middleware('auth');
    }

    public function index(Request $request): Response
    {
        $user = $request->user();
        $isSupervisor = $user->role === 'supervisor';

        $todayMainSalesQuery = Sale::whereDate('created_at', Carbon::today());
        if (!$isSupervisor) {
            $todayMainSalesQuery->where('user_id', $user->id);
        }
        $todayMainSales = (float) $todayMainSalesQuery->sum('total_amount');

        $todayMainProfit = 0.0;
        if ($isSupervisor) {
            $mainItems = DB::table('sale_items')
                ->join('sales', 'sales.id', '=', 'sale_items.sale_id')
                ->leftJoin('products', 'sale_items.product_id', '=', 'products.id')
                ->whereDate('sales.created_at', Carbon::today())
                ->select(
                    'sale_items.subtotal',
                    'sale_items.quantity',
                    'sale_items.unit_cost',
                    'products.batch_price',
                    'products.units_per_batch'
                )
                ->get();

            foreach ($mainItems as $item) {
                $unitCost = $item->unit_cost !== null
                    ? (float) $item->unit_cost
                    : (($item->batch_price !== null && $item->units_per_batch && (float) $item->units_per_batch > 0)
                        ? (float) $item->batch_price / (float) $item->units_per_batch
                        : 0.0);
                $todayMainProfit += ((float) $item->subtotal) - ($unitCost * (float) $item->quantity);
            }
        }

        $todayCardStats = CardSale::whereDate('created_at', Carbon::today())
            ->selectRaw('COUNT(*) as sales_count, COALESCE(SUM(total_amount), 0) as revenue, COALESCE(SUM(total_profit), 0) as profit')
            ->first();

        $stats = [
            'todaySales' => round($todayMainSales, 2),
            'todayMainProfit' => round($todayMainProfit, 2),
            'mainDebtBalance' => round((float) Debt::mainStore()->sum('balance'), 2),
            'productsCount' => Product::count(),
            'transactionsCount' => Sale::count(),
            'todayCardSales' => round((float) ($todayCardStats->revenue ?? 0), 2),
            'todayCardProfit' => round((float) ($todayCardStats->profit ?? 0), 2),
            'cardDebtBalance' => round((float) Debt::cardStore()->sum('balance'), 2),
            'cardTypesCount' => Card::where('is_active', true)->count(),
            'lowStockCardsCount' => Card::where('is_active', true)->whereColumn('stock', '<=', 'reorder_level')->count(),
        ];

        if ($isSupervisor) {
            $stats['usersCount'] = User::count();
        }

        return Inertia::render('dashboard', [
            'stats' => $stats,
            'recentSales' => $this->getRecentSales($user, $isSupervisor),
            'recentCardSales' => CardSale::with('debtor:id,name')->latest()->take(5)->get(),
            'lowStockProducts' => $isSupervisor ? $this->getLowStockProducts() : [],
            'expiringProducts' => $isSupervisor ? $this->getExpiringProducts() : [],
        ]);
    }

    private function getRecentSales(User $user, bool $isSupervisor): array
    {
        $query = Sale::with('user')->latest();
        if (!$isSupervisor) {
            $query->where('user_id', $user->id);
        }

        return $query->take(5)->get()->map(function ($sale) {
            return [
                'id' => $sale->id,
                'transaction_number' => $sale->transaction_number,
                'total_amount' => (float) $sale->total_amount,
                'payment_status' => $sale->payment_status,
                'created_at' => $sale->created_at,
                'cashier_name' => $sale->user ? $sale->user->name : 'Unknown',
            ];
        })->toArray();
    }

    private function getLowStockProducts(): array
    {
        return Product::where(function ($query) {
            $query->where(function ($sub) {
                $sub->whereNotNull('reorder_level')
                    ->whereColumn('stock', '<=', 'reorder_level');
            })->orWhere('stock', '<=', 0);
        })
            ->take(5)
            ->get()
            ->map(function ($product) {
                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'stock' => $product->stock,
                    'reorder_level' => $product->reorder_level ?? 0,
                ];
            })
            ->toArray();
    }

    private function getExpiringProducts(): array
    {
        $today = Carbon::today();
        $thirtyDaysFromNow = Carbon::today()->addDays(30);

        return Product::whereNotNull('expiration_date')
            ->where(function ($query) use ($today, $thirtyDaysFromNow) {
                $query->whereBetween('expiration_date', [$today, $thirtyDaysFromNow])
                    ->orWhere('expiration_date', '<', $today);
            })
            ->take(5)
            ->get()
            ->map(function ($product) use ($today) {
                $expirationDate = Carbon::parse($product->expiration_date);
                $daysUntilExpiration = $today->diffInDays($expirationDate, false);

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'expiration_date' => $product->expiration_date,
                    'days_until_expiration' => $daysUntilExpiration,
                    'expired' => $daysUntilExpiration < 0,
                ];
            })
            ->toArray();
    }
}
