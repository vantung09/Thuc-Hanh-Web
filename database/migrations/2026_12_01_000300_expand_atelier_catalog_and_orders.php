<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('jewelry_orders', function (Blueprint $table): void {
            $table->string('order_type', 24)->default('standard');
            $table->date('delivery_date')->nullable();
            $table->string('delivery_slot', 40)->nullable();
            $table->json('addons')->nullable();
            $table->json('custom_spec')->nullable();
        });

        foreach (array_values(config('jewelry', [])) as $position => $product) {
            $slug = pathinfo($product['image'], PATHINFO_FILENAME);
            $variants = $product['variants'];
            unset($product['variants']);

            DB::table('products')->insertOrIgnore([
                ...$product,
                'slug' => $slug,
                'position' => $position,
            ]);

            foreach ($variants as $label) {
                DB::table('product_variants')->insertOrIgnore([
                    'product_slug' => $slug,
                    'label' => $label,
                    'stock' => 12,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('jewelry_orders', function (Blueprint $table): void {
            $table->dropColumn(['order_type', 'delivery_date', 'delivery_slot', 'addons', 'custom_spec']);
        });
    }
};
