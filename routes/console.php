<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

Artisan::command('don:trang-thai {ma} {trangthai}', function (): int {
    $status = $this->argument('trangthai');
    if (! array_key_exists($status, config('order_statuses'))) {
        $this->error('Chọn một trạng thái: '.implode(', ', array_keys(config('order_statuses'))));

        return 1;
    }
    $query = DB::table('jewelry_orders')->where('code', strtoupper($this->argument('ma')));
    if (! $query->exists()) {
        $this->error('Không tìm thấy đơn hàng.');

        return 1;
    }
    $query->update(['status' => $status, 'updated_at' => now()]);
    $this->info(config('order_statuses.'.$status));

    return 0;
})->purpose('Cập nhật trạng thái để khách tra cứu đơn hàng');
