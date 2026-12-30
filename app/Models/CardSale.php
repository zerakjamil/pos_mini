<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class CardSale extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'debtor_id',
        'transaction_number',
        'total_amount',
        'total_cost',
        'total_profit',
        'amount_paid',
        'change_amount',
        'payment_status',
        'customer_name',
        'customer_phone',
        'notes',
        'idempotency_key',
        'status',
        'voided_at',
        'voided_by',
        'void_reason',
    ];

    protected $casts = [
        'total_amount' => 'float',
        'total_cost' => 'float',
        'total_profit' => 'float',
        'amount_paid' => 'float',
        'change_amount' => 'float',
        'voided_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function debtor(): BelongsTo
    {
        return $this->belongsTo(Debtor::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(CardSaleItem::class);
    }

    public function debt(): HasOne
    {
        return $this->hasOne(Debt::class);
    }
}
