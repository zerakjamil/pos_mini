<?php

namespace App\Http\Controllers;

use App\Models\StoreSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StoreSettingsController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('settings/store', [
            'storeName' => (string) StoreSetting::getValue('store_name', config('app.name', 'POS Mini')),
            'storePhone' => (string) StoreSetting::getValue('store_phone', ''),
            'storeAddress' => (string) StoreSetting::getValue('store_address', ''),
            'receiptMinAmount' => (float) StoreSetting::getValue('receipt_min_amount', 5000),
            'receiptPaperWidth' => (string) StoreSetting::getValue('receipt_paper_width', '80mm'),
            'receiptPrintMode' => (string) StoreSetting::getValue('receipt_print_mode', 'direct'),
            'receiptDitherMode' => (string) StoreSetting::getValue('receipt_dither_mode', 'adaptive'),
            'receiptPrinterName' => (string) StoreSetting::getValue('receipt_printer_name', ''),
            'partners' => StoreSetting::getPartners(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'store_name' => 'required|string|max:120',
            'store_phone' => 'nullable|string|max:40',
            'store_address' => 'nullable|string|max:255',
            'receipt_min_amount' => 'nullable|numeric|min:0|max:100000000',
            'receipt_paper_width' => 'nullable|in:58mm,80mm',
            'receipt_print_mode' => 'nullable|in:direct,browser',
            'receipt_dither_mode' => 'nullable|in:adaptive,solid',
            'receipt_printer_name' => 'nullable|string|max:150',
            'partners' => 'required|array|min:1',
            'partners.*.name' => 'required|string|max:80',
            'partners.*.percent' => 'required|numeric|min:0|max:100',
        ]);

        $totalPercent = round((float) collect($validated['partners'])->sum('percent'), 2);
        if (abs($totalPercent - 100.0) > 0.01) {
            return back()->withErrors([
                'partners' => "Partner percentages must total 100% (currently {$totalPercent}%).",
            ]);
        }

        StoreSetting::setValue('store_name', $validated['store_name']);
        StoreSetting::setValue('store_phone', $validated['store_phone'] ?? '');
        StoreSetting::setValue('store_address', $validated['store_address'] ?? '');
        if (array_key_exists('receipt_min_amount', $validated) && $validated['receipt_min_amount'] !== null) {
            StoreSetting::setValue('receipt_min_amount', (string) $validated['receipt_min_amount']);
        }
        if (!empty($validated['receipt_paper_width'])) {
            StoreSetting::setValue('receipt_paper_width', $validated['receipt_paper_width']);
        }
        if (!empty($validated['receipt_print_mode'])) {
            StoreSetting::setValue('receipt_print_mode', $validated['receipt_print_mode']);
        }
        if (!empty($validated['receipt_dither_mode'])) {
            StoreSetting::setValue('receipt_dither_mode', $validated['receipt_dither_mode']);
        }
        if (array_key_exists('receipt_printer_name', $validated)) {
            StoreSetting::setValue('receipt_printer_name', trim((string) ($validated['receipt_printer_name'] ?? '')));
        }
        StoreSetting::setValue('main_store_partners', array_values($validated['partners']));

        return back()->with('success', 'Store settings saved.');
    }
}
