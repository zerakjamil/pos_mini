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
            'partners' => StoreSetting::getPartners(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'store_name' => 'required|string|max:120',
            'store_phone' => 'nullable|string|max:40',
            'store_address' => 'nullable|string|max:255',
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
        StoreSetting::setValue('main_store_partners', array_values($validated['partners']));

        return back()->with('success', 'Store settings saved.');
    }
}
