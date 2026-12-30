<?php

namespace App\Http\Middleware;

use App\Models\StoreSetting;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;
use Tighten\Ziggy\Ziggy;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        $settings = Schema::hasTable('store_settings')
            ? StoreSetting::query()->pluck('value', 'key')->all()
            : [];
        $storeName = (string) ($settings['store_name'] ?? config('app.name', 'POS Mini'));

        return [
            ...parent::share($request),
            'name' => $storeName,
            'storeInfo' => [
                'name' => $storeName,
                'phone' => (string) ($settings['store_phone'] ?? ''),
                'address' => (string) ($settings['store_address'] ?? ''),
                'receiptMinAmount' => (float) ($settings['receipt_min_amount'] ?? 5000),
                'receiptPaperWidth' => (string) ($settings['receipt_paper_width'] ?? '80mm'),
                'receiptPrintMode' => (string) ($settings['receipt_print_mode'] ?? 'direct'),
                'receiptDitherMode' => (string) ($settings['receipt_dither_mode'] ?? 'adaptive'),
                'receiptPrinterName' => (string) ($settings['receipt_printer_name'] ?? ''),
            ],
            'auth' => [
                'user' => $request->user(),
            ],
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
                'transaction_number' => $request->session()->get('transaction_number'),
                'sale_id' => $request->session()->get('sale_id'),
                'receipt' => $request->session()->get('receipt'),
                'debt_id' => $request->session()->get('debt_id'),
                'card_transaction_number' => $request->session()->get('card_transaction_number'),
                'card_sale_id' => $request->session()->get('card_sale_id'),
                'created_debtor' => $request->session()->get('created_debtor'),
            ],
            'ziggy' => fn (): array => [
                ...(new Ziggy)->toArray(),
                'location' => $request->url(),
            ]
        ];
    }
}
