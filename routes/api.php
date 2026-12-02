<?php

use App\Http\Controllers\AtelierCatalogController;
use App\Http\Controllers\JewelryOrderController;
use Illuminate\Support\Facades\Route;

Route::get('/catalog', AtelierCatalogController::class)->name('api.catalog');
Route::post('/orders', [JewelryOrderController::class, 'quickOrder'])
    ->middleware('throttle:20,1')
    ->name('api.orders.store');
