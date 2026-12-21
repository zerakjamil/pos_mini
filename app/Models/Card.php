<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Card extends Model
{
    use HasFactory;

    public const DEFAULT_PROVIDERS = [
        'Korek Telecom',
        'Zain',
        'Asiacell',
        'SSL',
        'FTTH',
    ];

    protected $fillable = [
        'provider',
        'name',
        'denomination',
        'cost_price',
        'sell_price',
        'stock',
        'reorder_level',
        'is_active',
        'notes',
    ];

    protected $casts = [
        'denomination' => 'integer',
        'cost_price' => 'float',
        'sell_price' => 'float',
        'stock' => 'integer',
        'reorder_level' => 'integer',
        'is_active' => 'boolean',
    ];

    protected $appends = ['unit_profit'];

    public function getUnitProfitAttribute(): float
    {
        return round((float) $this->sell_price - (float) $this->cost_price, 2);
    }

    public function saleItems(): HasMany
    {
        return $this->hasMany(CardSaleItem::class);
    }

    public function stockLogs(): HasMany
    {
        return $this->hasMany(CardStockLog::class);
    }

    public function isLowStock(): bool
    {
        return $this->stock <= max(0, (int) $this->reorder_level);
    }
}
