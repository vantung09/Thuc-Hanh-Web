<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->string('slug')->primary();
            $table->string('name');
            $table->string('category');
            $table->string('material');
            $table->text('description');
            $table->unsignedInteger('price');
            $table->string('image');
            $table->unsignedInteger('position')->default(0);
        });

        Schema::create('product_variants', function (Blueprint $table) {
            $table->id();
            $table->string('product_slug');
            $table->string('label');
            $table->unsignedInteger('stock')->default(0);
            $table->unique(['product_slug', 'label']);
            $table->foreign('product_slug')->references('slug')->on('products')->cascadeOnDelete();
        });

        foreach (array_values(config('jewelry')) as $position => $product) {
            $slug = pathinfo($product['image'], PATHINFO_FILENAME);
            $variants = $product['variants'];
            unset($product['variants']);
            DB::table('products')->insert([...$product, 'slug' => $slug, 'position' => $position]);
            foreach ($variants as $label) {
                DB::table('product_variants')->insert(['product_slug' => $slug, 'label' => $label, 'stock' => 12]);
            }
        }
        Schema::table('jewelry_orders', function (Blueprint $table) {
            $table->string('status')->default('received');
        });
    }

    public function down(): void
    {
        Schema::table('jewelry_orders', fn (Blueprint $table) => $table->dropColumn('status'));
        Schema::dropIfExists('product_variants');
        Schema::dropIfExists('products');
    }
};
