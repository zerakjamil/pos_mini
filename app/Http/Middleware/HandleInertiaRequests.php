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

        $storeName = config('app.name', 'POS Mini');
        if (Schema::hasTable('store_settings')) {
            $storeName = (string) StoreSetting::getValue('store_name', $storeName);
        }

        return [
            ...parent::share($request),
            'name' => $storeName,
            'storeInfo' => [
                'name' => $storeName,
                'phone' => Schema::hasTable('store_settings') ? (string) StoreSetting::getValue('store_phone', '') : '',
                'address' => Schema::hasTable('store_settings') ? (string) StoreSetting::getValue('store_address', '') : '',
                'receiptMinAmount' => Schema::hasTable('store_settings') ? (float) StoreSetting::getValue('receipt_min_amount', 5000) : 5000.0,
                'receiptPaperWidth' => Schema::hasTable('store_settings') ? (string) StoreSetting::getValue('receipt_paper_width', '80mm') : '80mm',
            ],
            'auth' => [
                'user' => $request->user(),
            ],
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
                'transaction_number' => $request->session()->get('transaction_number'),
                'sale_id' => $request->session()->get('sale_id'),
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
