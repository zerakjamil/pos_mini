<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Debt extends Model
{
    use HasFactory;

    protected $fillable = [
        'debtor_id',
        'store_type',
        'sale_id',
        'card_sale_id',
        'amount',
        'balance',
        'description',
        'due_date',
        'status',
    ];

    protected $casts = [
        'amount' => 'float',
        'balance' => 'float',
        'due_date' => 'date',
    ];

    public function debtor(): BelongsTo
    {
        return $this->belongsTo(Debtor::class);
    }

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function cardSale(): BelongsTo
    {
        return $this->belongsTo(CardSale::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(DebtPayment::class);
    }

    public function scopeMainStore($query)
    {
        return $query->where('store_type', 'main');
    }

    public function scopeCardStore($query)
    {
        return $query->where('store_type', 'cards');
    }

    // Helper method to update status based on balance
    public function updateStatus(): void
    {
        if ($this->balance <= 0) {
            $this->balance = 0;
            $this->status = 'paid';
        } elseif ($this->due_date && $this->due_date->copy()->endOfDay()->isPast()) {
            $this->status = 'overdue';
        } elseif ($this->balance < $this->amount) {
            $this->status = 'partial';
        } else {
            $this->status = 'pending';
        }

        $this->save();
    }
}
