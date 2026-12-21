<?php

namespace App\Http\Controllers;

use App\Models\CardSale;
use App\Models\CardSaleItem;
use App\Models\Debt;
use App\Models\StoreSetting;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ReportsController extends Controller
{
    public function index(Request $request): Response
    {
        $startDate = $request->input('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->input('end_date', now()->endOfMonth()->toDateString());

        $start = Carbon::parse($startDate)->startOfDay();
        $end = Carbon::parse($endDate)->endOfDay();

        $mainRows = $this->getMainSaleRows($start, $end);
        $mainDaily = $this->groupProfitRows($mainRows, fn (object $row) => Carbon::parse($row->created_at)->toDateString());
        $mainWeekly = $this->groupWeeklyRows($mainRows);
        $mainMonthly = $this->groupProfitRows(
            $this->getMainSaleRows(now()->subMonths(12)->startOfMonth(), now()->endOfDay()),
            fn (object $row) => Carbon::parse($row->created_at)->format('Y-m'),
            fn (string $key) => Carbon::createFromFormat('Y-m', $key)->format('M Y')
        );

        $mainTotalProfit = round((float) $mainRows->sum('profit'), 2);
        $mainSummary = [
            'sales_count' => $mainRows->pluck('sale_id')->unique()->count(),
            'total_revenue' => round((float) $mainRows->sum('revenue'), 2),
            'cost_of_goods' => round((float) $mainRows->sum('cost'), 2),
            'gross_profit' => $mainTotalProfit,
            'profit_margin' => $this->margin($mainTotalProfit, (float) $mainRows->sum('revenue')),
            'outstanding_debt' => round((float) Debt::mainStore()->sum('balance'), 2),
            'cash_collected' => round((float) DB::table('sales')->whereBetween('created_at', [$start, $end])->sum('amount_paid'), 2),
        ];

        $partners = collect(StoreSetting::getPartners())->map(function (array $partner) use ($mainTotalProfit) {
            $pct = (float) ($partner['percent'] ?? 0);
            return [
                'name' => $partner['name'] ?? 'Partner',
                'percent' => $pct,
                'share_amount' => round($mainTotalProfit * ($pct / 100), 2),
            ];
        })->values()->all();

        $cardRows = $this->getCardSaleRows($start, $end);
        $cardDaily = $this->groupProfitRows($cardRows, fn (object $row) => Carbon::parse($row->created_at)->toDateString());
        $cardWeekly = $this->groupWeeklyRows($cardRows);
        $cardMonthly = $this->groupProfitRows(
            $this->getCardSaleRows(now()->subMonths(12)->startOfMonth(), now()->endOfDay()),
            fn (object $row) => Carbon::parse($row->created_at)->format('Y-m'),
            fn (string $key) => Carbon::createFromFormat('Y-m', $key)->format('M Y')
        );

        $cardRevenue = round((float) $cardRows->sum('revenue'), 2);
        $cardCost = round((float) $cardRows->sum('cost'), 2);
        $cardProfit = round((float) $cardRows->sum('profit'), 2);
        $cardSummary = [
            'sales_count' => $cardRows->pluck('sale_id')->unique()->count(),
            'total_revenue' => $cardRevenue,
            'cost_of_goods' => $cardCost,
            'gross_profit' => $cardProfit,
            'profit_margin' => $this->margin($cardProfit, $cardRevenue),
            'outstanding_debt' => round((float) Debt::cardStore()->sum('balance'), 2),
            'cash_collected' => round((float) CardSale::whereBetween('created_at', [$start, $end])->sum('amount_paid'), 2),
        ];

        $byProvider = CardSaleItem::query()
            ->join('card_sales', 'card_sales.id', '=', 'card_sale_items.card_sale_id')
            ->whereBetween('card_sales.created_at', [$start, $end])
            ->select(
                'card_sale_items.provider',
                DB::raw('SUM(card_sale_items.quantity) as quantity_sold'),
                DB::raw('SUM(card_sale_items.subtotal) as total_revenue'),
                DB::raw('SUM(card_sale_items.cost_price * card_sale_items.quantity) as total_cost'),
                DB::raw('SUM(card_sale_items.profit) as total_profit')
            )
            ->groupBy('card_sale_items.provider')
            ->orderByDesc('total_profit')
            ->get()
            ->map(fn ($row) => [
                'provider' => $row->provider,
                'quantity_sold' => (int) $row->quantity_sold,
                'total_revenue' => round((float) $row->total_revenue, 2),
                'total_cost' => round((float) $row->total_cost, 2),
                'total_profit' => round((float) $row->total_profit, 2),
            ])
            ->values()
            ->all();

        return Inertia::render('Reports/Index', [
            'filters' => [
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
            ],
            // Keep top-level props for existing components/compat
            'dailyProfits' => $mainDaily,
            'weeklyProfits' => $mainWeekly,
            'monthlyProfits' => $mainMonthly,
            'mainStore' => [
                'summary' => $mainSummary,
                'daily' => $mainDaily,
                'weekly' => $mainWeekly,
                'monthly' => $mainMonthly,
                'partners' => $partners,
            ],
            'cardStore' => [
                'summary' => $cardSummary,
                'daily' => $cardDaily,
                'weekly' => $cardWeekly,
                'monthly' => $cardMonthly,
                'byProvider' => $byProvider,
            ],
        ]);
    }

    /**
     * Fetch sale line items with exact revenue (never double-counted across items)
     * and snapshotted unit cost (with safe fallback for legacy rows).
     */
    private function getMainSaleRows(Carbon $start, Carbon $end): Collection
    {
        return DB::table('sale_items')
            ->join('sales', 'sales.id', '=', 'sale_items.sale_id')
            ->leftJoin('products', 'sale_items.product_id', '=', 'products.id')
            ->whereBetween('sales.created_at', [$start, $end])
            ->select(
                'sales.id as sale_id',
                'sales.created_at',
                'sale_items.quantity',
                'sale_items.subtotal',
                'sale_items.unit_cost',
                'products.batch_price',
                'products.units_per_batch'
            )
            ->get()
            ->map(function ($row) {
                $qty = (int) $row->quantity;
                $revenue = (float) $row->subtotal;

                if ($row->unit_cost !== null) {
                    $unitCost = (float) $row->unit_cost;
                } elseif ($row->batch_price !== null && $row->units_per_batch && (float) $row->units_per_batch > 0) {
                    $unitCost = (float) $row->batch_price / (float) $row->units_per_batch;
                } else {
                    $unitCost = 0.0;
                }

                $cost = round($unitCost * $qty, 2);
                $profit = round($revenue - $cost, 2);

                return (object) [
                    'sale_id' => $row->sale_id,
                    'created_at' => $row->created_at,
                    'revenue' => $revenue,
                    'cost' => $cost,
                    'profit' => $profit,
                ];
            });
    }

    private function getCardSaleRows(Carbon $start, Carbon $end): Collection
    {
        return DB::table('card_sale_items')
            ->join('card_sales', 'card_sales.id', '=', 'card_sale_items.card_sale_id')
            ->whereBetween('card_sales.created_at', [$start, $end])
            ->select(
                'card_sales.id as sale_id',
                'card_sales.created_at',
                'card_sale_items.subtotal as revenue',
                DB::raw('(card_sale_items.cost_price * card_sale_items.quantity) as cost'),
                'card_sale_items.profit'
            )
            ->get()
            ->map(fn ($row) => (object) [
                'sale_id' => $row->sale_id,
                'created_at' => $row->created_at,
                'revenue' => (float) $row->revenue,
                'cost' => (float) $row->cost,
                'profit' => (float) $row->profit,
            ]);
    }

    private function groupProfitRows(Collection $rows, callable $keyFn, ?callable $labelFn = null): array
    {
        return $rows
            ->groupBy($keyFn)
            ->sortKeysDesc()
            ->map(function (Collection $group, string $key) use ($labelFn) {
                $revenue = round((float) $group->sum('revenue'), 2);
                $cost = round((float) $group->sum('cost'), 2);
                $profit = round((float) $group->sum('profit'), 2);

                return [
                    'date' => $labelFn ? $labelFn($key) : $key,
                    'sales_count' => $group->pluck('sale_id')->unique()->count(),
                    'total_revenue' => $revenue,
                    'cost_of_goods' => $cost,
                    'gross_profit' => $profit,
                    'profit_margin' => $this->margin($profit, $revenue),
                ];
            })
            ->values()
            ->all();
    }

    private function groupWeeklyRows(Collection $rows): array
    {
        return $rows
            ->groupBy(fn (object $row) => Carbon::parse($row->created_at)->format('o-\WW'))
            ->sortKeysDesc()
            ->map(function (Collection $group, string $key) {
                $dates = $group->map(fn (object $row) => Carbon::parse($row->created_at))->sort();
                $startStr = $dates->first()->toDateString();
                $endStr = $dates->last()->toDateString();
                $revenue = round((float) $group->sum('revenue'), 2);
                $cost = round((float) $group->sum('cost'), 2);
                $profit = round((float) $group->sum('profit'), 2);

                return [
                    'date' => "{$key} ({$startStr} - {$endStr})",
                    'sales_count' => $group->pluck('sale_id')->unique()->count(),
                    'total_revenue' => $revenue,
                    'cost_of_goods' => $cost,
                    'gross_profit' => $profit,
                    'profit_margin' => $this->margin($profit, $revenue),
                ];
            })
            ->values()
            ->all();
    }

    private function margin(float $profit, float $revenue): float
    {
        if ($revenue <= 0) {
            return 0.0;
        }
        return round($profit / $revenue, 4);
    }
}
