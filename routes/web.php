<?php

use App\Http\Controllers\JewelryOrderController;
use App\Models\Product;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => view('store', ['atelier' => Product::atelierPayload()]))->name('store');
Route::post('/dat-hang', JewelryOrderController::class)->middleware('throttle:20,1')->name('orders.store');
Route::view('/tra-cuu', 'lookup')->name('orders.lookup');
Route::post('/tra-cuu', [JewelryOrderController::class, 'lookup'])->middleware('throttle:10,1');
