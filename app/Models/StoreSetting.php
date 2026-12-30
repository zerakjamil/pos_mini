<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StoreSetting extends Model
{
    protected $fillable = ['key', 'value'];

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $row = static::query()->where('key', $key)->first();
        return $row ? $row->value : $default;
    }

    public static function setValue(string $key, mixed $value): void
    {
        static::query()->updateOrCreate(
            ['key' => $key],
            ['value' => is_array($value) ? json_encode($value) : (string) $value]
        );
    }

    public static function getPartners(): array
    {
        $raw = static::getValue('main_store_partners');
        if ($raw) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded) && count($decoded) > 0) {
                return $decoded;
            }
        }

        return [
            ['name' => 'Owner', 'percent' => 100],
        ];
    }

    public static function getTransferServices(): array
    {
        $raw = static::getValue('transfer_services');
        if ($raw) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded) && count($decoded) > 0) {
                return array_values(array_map(fn ($row) => [
                    'name' => (string) ($row['name'] ?? 'Transfer'),
                    'step_amount' => max(1.0, (float) ($row['step_amount'] ?? 25000)),
                    'fee_per_step' => max(0.0, (float) ($row['fee_per_step'] ?? 250)),
                ], $decoded));
            }
        }

        return [
            ['name' => 'FIB', 'step_amount' => 25000, 'fee_per_step' => 250],
            ['name' => 'QiCard', 'step_amount' => 25000, 'fee_per_step' => 250],
            ['name' => 'FastPay', 'step_amount' => 25000, 'fee_per_step' => 250],
            ['name' => 'ZainCash', 'step_amount' => 25000, 'fee_per_step' => 250],
        ];
    }

    public static function calculateTransferFee(float $amount, float $stepAmount, float $feePerStep): float
    {
        if ($amount <= 0 || $stepAmount <= 0 || $feePerStep <= 0) {
            return 0.0;
        }

        return round(ceil($amount / $stepAmount) * $feePerStep, 2);
    }
}
