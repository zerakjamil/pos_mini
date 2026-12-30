<?php

namespace App\Services;

use App\Models\StoreSetting;
use Illuminate\Support\Facades\Process;

class ThermalPrinterService
{
    public function detect(): array
    {
        if (PHP_OS_FAMILY === 'Darwin') {
            $script = base_path('printer/send_usb.py');
            if (!is_file($script)) {
                return ['found' => false, 'error' => 'USB sender script missing'];
            }
            $res = Process::timeout(8)->run(['python3', $script, '--detect']);
            $decoded = json_decode(trim($res->output()), true);
            return is_array($decoded) ? $decoded : ['found' => false, 'error' => trim($res->errorOutput()) ?: 'Detection failed'];
        }

        if (PHP_OS_FAMILY === 'Windows') {
            $exe = base_path('POSMiniPrint.exe');
            if (!is_file($exe)) {
                $exe = base_path('windows/POSMiniPrint.exe');
            }
            if (!is_file($exe)) {
                return ['found' => false, 'error' => 'POSMiniPrint.exe not found'];
            }
            $preferred = (string) StoreSetting::getValue('receipt_printer_name', '');
            $cmd = $preferred !== '' ? [$exe, '--detect', $preferred] : [$exe, '--detect'];
            $res = Process::timeout(8)->run($cmd);
            $decoded = json_decode(trim($res->output()), true);
            return is_array($decoded) ? $decoded : ['found' => false, 'error' => trim($res->errorOutput()) ?: 'Detection failed'];
        }

        return ['found' => false, 'error' => 'Direct USB printing is supported on macOS and Windows'];
    }

    public function printReceipt(array $receipt): array
    {
        $paperWidth = (string) ($receipt['paper_width'] ?? StoreSetting::getValue('receipt_paper_width', '80mm'));
        $ditherMode = (string) StoreSetting::getValue('receipt_dither_mode', 'adaptive');
        $printerName = (string) StoreSetting::getValue('receipt_printer_name', '');
        $storeName = (string) ($receipt['store_name'] ?? StoreSetting::getValue('store_name', config('app.name', 'POS Mini')));
        $storeAddress = (string) ($receipt['store_subtitle'] ?? StoreSetting::getValue('store_address', ''));
        $storePhone = (string) ($receipt['store_phone'] ?? StoreSetting::getValue('store_phone', ''));

        $payload = [
            'store_name' => $storeName,
            'store_subtitle' => $storeAddress !== '' ? $storeAddress : null,
            'store_phone' => $storePhone !== '' ? $storePhone : null,
            'transaction_number' => (string) ($receipt['transaction_number'] ?? 'RECEIPT'),
            'date' => (string) ($receipt['date'] ?? now()->format('Y-m-d H:i:s')),
            'cashier_name' => !empty($receipt['cashier_name']) ? (string) $receipt['cashier_name'] : null,
            'customer_name' => !empty($receipt['customer_name']) ? (string) $receipt['customer_name'] : null,
            'payment_label' => $this->paymentLabel((string) ($receipt['payment_status'] ?? 'paid')),
            'items' => collect($receipt['items'] ?? [])->map(fn ($item) => [
                'name' => (string) ($item['product_name'] ?? $item['name'] ?? ''),
                'quantity' => (float) ($item['quantity'] ?? 1),
                'unit_type' => ($item['unit_type'] ?? 'piece') === 'kg' ? 'kg' : 'piece',
                'unit_price' => (float) ($item['unit_price'] ?? $item['price'] ?? 0),
                'subtotal' => (float) ($item['subtotal'] ?? 0),
            ])->values()->all(),
            'total' => (float) ($receipt['total_amount'] ?? $receipt['total'] ?? 0),
            'paid' => (float) ($receipt['amount_paid'] ?? $receipt['paid'] ?? 0),
            'change' => (float) ($receipt['change_amount'] ?? $receipt['change'] ?? 0),
            'debt_due' => (float) ($receipt['debt_due'] ?? 0),
            'customer_total_debt' => (float) ($receipt['customer_total_debt'] ?? 0),
            'paper_width_mm' => $paperWidth === '58mm' ? 58 : 80,
            'adaptive_dither' => $ditherMode !== 'solid',
            'show_logo' => str_contains($storeName, 'شەهیدان') || str_contains(mb_strtolower($storeName), 'shahidan'),
            'footer' => 'سوپاس بۆ سەردانەکەت',
            'printer_name' => $printerName !== '' ? $printerName : null,
        ];

        $tmpDir = storage_path('app/receipts-tmp');
        if (!is_dir($tmpDir)) {
            @mkdir($tmpDir, 0775, true);
        }
        $jsonPath = $tmpDir . '/receipt-' . uniqid('', true) . '.json';
        $binPath = $tmpDir . '/receipt-' . uniqid('', true) . '.bin';
        file_put_contents($jsonPath, json_encode($payload, JSON_UNESCAPED_UNICODE));

        try {
            if (PHP_OS_FAMILY === 'Darwin') {
                $renderer = base_path('printer/bin/escpos_kurdish');
                $sender = base_path('printer/send_usb.py');
                if (!is_file($renderer) || !is_file($sender)) {
                    return ['ok' => false, 'fallback' => true, 'error' => 'macOS thermal printer helper not built'];
                }

                $renderRes = Process::timeout(15)->run([$renderer, $jsonPath, $binPath]);
                if (!$renderRes->successful() || !is_file($binPath)) {
                    return ['ok' => false, 'fallback' => true, 'error' => trim($renderRes->errorOutput()) ?: 'Failed to render receipt'];
                }

                $sendRes = Process::timeout(20)->run(['python3', $sender, $binPath]);
                $decoded = json_decode(trim($sendRes->output()), true);
                if (!is_array($decoded) || empty($decoded['ok'])) {
                    return [
                        'ok' => false,
                        'fallback' => true,
                        'error' => $decoded['error'] ?? (trim($sendRes->errorOutput()) ?: 'USB send failed'),
                    ];
                }
                return ['ok' => true, 'method' => 'usb', 'bytes' => $decoded['bytes'] ?? 0];
            }

            if (PHP_OS_FAMILY === 'Windows') {
                $exe = base_path('POSMiniPrint.exe');
                if (!is_file($exe)) {
                    $exe = base_path('windows/POSMiniPrint.exe');
                }
                if (!is_file($exe)) {
                    return ['ok' => false, 'fallback' => true, 'error' => 'POSMiniPrint.exe missing'];
                }

                $res = Process::timeout(20)->run([$exe, $jsonPath]);
                $decoded = json_decode(trim($res->output()), true);
                if (!is_array($decoded) || empty($decoded['ok'])) {
                    return [
                        'ok' => false,
                        'fallback' => true,
                        'error' => $decoded['error'] ?? (trim($res->errorOutput()) ?: 'Windows printer send failed'),
                    ];
                }
                return ['ok' => true, 'method' => 'winspool', 'printer' => $decoded['printer'] ?? null, 'bytes' => $decoded['bytes'] ?? 0];
            }

            return ['ok' => false, 'fallback' => true, 'error' => 'Unsupported OS for direct thermal printing'];
        } finally {
            @unlink($jsonPath);
            @unlink($binPath);
        }
    }

    private function paymentLabel(string $status): string
    {
        return match ($status) {
            'debt' => 'قەرز',
            'partial' => 'بەشەکی',
            default => 'نەقد',
        };
    }
}
