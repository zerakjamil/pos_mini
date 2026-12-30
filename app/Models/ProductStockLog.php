<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductStockLog extends Model
{
    protected $fillable = [
        'product_id',
        'user_id',
        'quantity_change',
        'stock_after',
        'unit_cost',
        'reason',
        'notes',
    ];

    protected $casts = [
        'quantity_change' => 'float',
        'stock_after' => 'float',
        'unit_cost' => 'float',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
