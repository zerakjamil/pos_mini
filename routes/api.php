<?php

use App\Http\Controllers\SafeTransactionController;
use App\Http\Controllers\SalesController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/sales/{transactionNumber}', [SalesController::class, 'getByTransactionNumber'])
    ->middleware('auth');

Route::middleware('auth')->group(function () {
    Route::post('/safe-transactions', [SafeTransactionController::class, 'store']);
    Route::get('/safe-transactions/{id}', [SafeTransactionController::class, 'show']);
});
