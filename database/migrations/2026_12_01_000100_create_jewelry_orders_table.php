<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jewelry_orders', function (Blueprint $table) {
            $table->id();
            $table->uuid('request_id')->unique();
            $table->string('signature', 64);
            $table->string('code')->unique();
            $table->string('customer');
            $table->string('phone', 24);
            $table->text('address');
            $table->text('gift_note')->nullable();
            $table->json('items');
            $table->unsignedBigInteger('total');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jewelry_orders');
    }
};
