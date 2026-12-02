<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\JsonResponse;

class AtelierCatalogController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json(Product::atelierPayload());
    }
}
