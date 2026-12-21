<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CardStockLog extends Model
{
    protected $fillable = [
        'card_id',
        'user_id',
        'quantity_change',
        'unit_cost',
        'reason',
        'notes',
    ];

    protected $casts = [
        'quantity_change' => 'integer',
        'unit_cost' => 'float',
    ];

    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
