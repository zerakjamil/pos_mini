<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CardSaleItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'card_sale_id',
        'card_id',
        'provider',
        'card_name',
        'quantity',
        'cost_price',
        'sell_price',
        'subtotal',
        'profit',
        'serial_or_pin',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'cost_price' => 'float',
        'sell_price' => 'float',
        'subtotal' => 'float',
        'profit' => 'float',
    ];

    public function cardSale(): BelongsTo
    {
        return $this->belongsTo(CardSale::class);
    }

    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }
}
