<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Debtor extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'address',
        'notes',
    ];

    public function debts(): HasMany
    {
        return $this->hasMany(Debt::class);
    }

    public function mainDebts(): HasMany
    {
        return $this->hasMany(Debt::class)->where('store_type', 'main');
    }

    public function cardDebts(): HasMany
    {
        return $this->hasMany(Debt::class)->where('store_type', 'cards');
    }
}
