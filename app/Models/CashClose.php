<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CashClose extends Model
{
    protected $fillable = [
        'closed_by',
        'close_date',
        'opening_float',
        'main_cash_sales',
        'card_cash_sales',
        'debt_payments_collected',
        'total_expenses',
        'expected_cash',
        'counted_cash',
        'variance',
        'notes',
    ];

    protected $casts = [
        'close_date' => 'date:Y-m-d',
        'opening_float' => 'float',
        'main_cash_sales' => 'float',
        'card_cash_sales' => 'float',
        'debt_payments_collected' => 'float',
        'total_expenses' => 'float',
        'expected_cash' => 'float',
        'counted_cash' => 'float',
        'variance' => 'float',
    ];

    public function closer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }
}
