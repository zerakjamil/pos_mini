<?php

namespace App\Http\Controllers;

use App\Services\ThermalPrinterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrinterController extends Controller
{
    public function status(ThermalPrinterService $printer): JsonResponse
    {
        return response()->json($printer->detect());
    }

    public function printDirect(Request $request, ThermalPrinterService $printer): JsonResponse
    {
        $validated = $request->validate([
            'transaction_number' => 'required|string|max:120',
            'date' => 'nullable|string|max:60',
            'store_name' => 'nullable|string|max:150',
            'store_subtitle' => 'nullable|string|max:255',
            'store_phone' => 'nullable|string|max:40',
            'cashier_name' => 'nullable|string|max:120',
            'customer_name' => 'nullable|string|max:120',
            'payment_status' => 'nullable|string|max:40',
            'paper_width' => 'nullable|in:58mm,80mm',
            'total' => 'required|numeric|min:0',
            'amount_paid' => 'nullable|numeric|min:0',
            'change' => 'nullable|numeric|min:0',
            'debt_due' => 'nullable|numeric|min:0',
            'customer_total_debt' => 'nullable|numeric|min:0',
            'items' => 'required|array|min:1',
            'items.*.name' => 'required|string|max:200',
            'items.*.quantity' => 'required|numeric|min:0',
            'items.*.unit_type' => 'nullable|in:piece,kg',
            'items.*.price' => 'required|numeric|min:0',
            'items.*.subtotal' => 'required|numeric|min:0',
        ]);

        $result = $printer->printReceipt([
            'transaction_number' => $validated['transaction_number'],
            'date' => $validated['date'] ?? now()->format('Y-m-d H:i:s'),
            'store_name' => $validated['store_name'] ?? null,
            'store_subtitle' => $validated['store_subtitle'] ?? null,
            'store_phone' => $validated['store_phone'] ?? null,
            'cashier_name' => $validated['cashier_name'] ?? null,
            'customer_name' => $validated['customer_name'] ?? null,
            'payment_status' => $validated['payment_status'] ?? 'paid',
            'paper_width' => $validated['paper_width'] ?? null,
            'total_amount' => $validated['total'],
            'amount_paid' => $validated['amount_paid'] ?? 0,
            'change_amount' => $validated['change'] ?? 0,
            'debt_due' => $validated['debt_due'] ?? 0,
            'customer_total_debt' => $validated['customer_total_debt'] ?? 0,
            'items' => $validated['items'],
        ]);

        return response()->json($result, ($result['ok'] ?? false) ? 200 : 503);
    }

    public function testPrint(ThermalPrinterService $printer): JsonResponse
    {
        $result = $printer->printReceipt([
            'transaction_number' => 'TEST-' . now()->format('His'),
            'date' => now()->format('Y-m-d H:i:s'),
            'cashier_name' => auth()->user()?->name ?? 'Admin',
            'payment_status' => 'paid',
            'total_amount' => 5000,
            'amount_paid' => 5000,
            'change_amount' => 0,
            'items' => [
                [
                    'name' => 'تێستی چاپکەر (Test Print)',
                    'quantity' => 1,
                    'unit_type' => 'piece',
                    'unit_price' => 5000,
                    'subtotal' => 5000,
                ],
            ],
        ]);

        return response()->json($result);
    }
}
