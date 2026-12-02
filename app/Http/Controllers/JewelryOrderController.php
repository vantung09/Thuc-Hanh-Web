<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class JewelryOrderController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'request_id' => ['required', 'uuid'],
            'customer' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'regex:/^(?:0|\+84)[35789][0-9]{8}$/'],
            'address' => ['required', 'string', 'min:5', 'max:400'],
            'gift_note' => ['nullable', 'string', 'max:240'],
            'items' => ['required', 'array', 'list', 'min:1', 'max:30'],
            'items.*.product' => ['required', 'string', 'max:100'],
            'items.*.variant' => ['required', 'string', 'max:100'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10'],
        ], [
            'phone.regex' => 'Vui lòng nhập số di động Việt Nam hợp lệ.',
            'address.min' => 'Vui lòng ghi đầy đủ địa chỉ giao hàng.',
            'required' => 'Vui lòng điền đủ thông tin đặt hàng.',
        ]);

        $lines = [];
        foreach ($data['items'] as $line) {
            $key = $line['product'].'|'.$line['variant'];
            if (isset($lines[$key])) {
                throw ValidationException::withMessages(['items' => 'Giỏ hàng có lựa chọn bị trùng.']);
            }
            $lines[$key] = [
                'product' => $line['product'],
                'variant' => $line['variant'],
                'quantity' => (int) $line['quantity'],
            ];
        }
        ksort($lines);
        $signature = hash('sha256', json_encode([
            $request->session()->getId(),
            $data['customer'],
            $data['phone'],
            $data['address'],
            $data['gift_note'] ?? '',
            $lines,
        ], JSON_THROW_ON_ERROR));

        return DB::transaction(function () use ($data, $lines, $signature): JsonResponse {
            $code = 'LUA-'.Str::upper(Str::random(10));
            $created = DB::table('jewelry_orders')->insertOrIgnore([
                'request_id' => $data['request_id'],
                'signature' => $signature,
                'code' => $code,
                'customer' => $data['customer'],
                'phone' => $data['phone'],
                'address' => $data['address'],
                'gift_note' => $data['gift_note'] ?? null,
                'items' => '[]',
                'total' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if (! $created) {
                $order = DB::table('jewelry_orders')->where('request_id', $data['request_id'])->firstOrFail();
                abort_unless(hash_equals($order->signature, $signature), 409, 'Thông tin đơn đã thay đổi.');

                return response()->json(['code' => $order->code, 'total' => (int) $order->total]);
            }

            $total = 0;
            $items = [];
            foreach ($lines as $line) {
                $product = DB::table('products')->where('slug', $line['product'])->lockForUpdate()->first();
                $updated = $product && DB::table('product_variants')
                    ->where('product_slug', $line['product'])
                    ->where('label', $line['variant'])
                    ->where('stock', '>=', $line['quantity'])
                    ->decrement('stock', $line['quantity']);

                if (! $updated) {
                    $name = $product->name ?? $line['product'];
                    throw ValidationException::withMessages([
                        'items' => "Không đủ hàng cho {$name} ({$line['variant']}). Vui lòng cập nhật giỏ hàng.",
                    ]);
                }

                $items[] = [...$line, 'name' => $product->name, 'price' => (int) $product->price];
                $total += $product->price * $line['quantity'];
            }

            DB::table('jewelry_orders')
                ->where('request_id', $data['request_id'])
                ->update([
                    'items' => json_encode($items, JSON_THROW_ON_ERROR),
                    'total' => $total,
                ]);

            return response()->json(['code' => $code, 'total' => $total], 201);
        }, 3);
    }

    public function quickOrder(Request $request): JsonResponse
    {
        $cleanPhone = preg_replace('/[\s.()-]/', '', (string) $request->input('customer_phone', ''));
        $request->merge(['customer_phone' => $cleanPhone]);

        $data = $request->validate([
            'type' => ['required', 'string', 'in:jewelry,custom,bag'],
            'request_id' => ['nullable', 'uuid'],
            'customer_name' => ['required', 'string', 'max:100'],
            'customer_phone' => ['required', 'string', 'regex:/^(?:0|\+84)[35789][0-9]{8}$/'],
            'address' => ['required', 'string', 'min:5', 'max:400'],
            'card_message' => ['nullable', 'string', 'max:240'],
            'delivery_day' => ['nullable', 'integer', 'min:0', 'max:14'],
            'delivery_slot' => ['nullable', 'string', 'max:40'],
            'addon_ids' => ['nullable', 'array', 'max:10'],
            'addon_ids.*' => ['string', 'max:60'],

            'product_slug' => ['required_if:type,jewelry', 'nullable', 'string', 'max:100'],
            'variant' => ['required_if:type,jewelry', 'nullable', 'string', 'max:100'],
            'quantity' => ['nullable', 'integer', 'min:1', 'max:10'],

            'base_id' => ['required_if:type,custom', 'nullable', 'string', 'max:60'],
            'engraving' => ['nullable', 'string', 'max:24'],
            'charms' => ['required_if:type,custom', 'nullable', 'array', 'min:1', 'max:20'],
            'charms.*.id' => ['required_with:charms', 'string', 'max:60'],
            'charms.*.qty' => ['required_with:charms', 'integer', 'min:1', 'max:15'],

            'bag_items' => ['required_if:type,bag', 'nullable', 'array', 'min:1', 'max:30'],
            'bag_items.*.kind' => ['required_with:bag_items', 'string', 'in:jewelry,custom'],
            'bag_items.*.product_slug' => ['nullable', 'string', 'max:100'],
            'bag_items.*.variant' => ['nullable', 'string', 'max:100'],
            'bag_items.*.quantity' => ['nullable', 'integer', 'min:1', 'max:10'],
            'bag_items.*.base_id' => ['nullable', 'string', 'max:60'],
            'bag_items.*.engraving' => ['nullable', 'string', 'max:24'],
            'bag_items.*.charms' => ['nullable', 'array', 'min:1', 'max:20'],
            'bag_items.*.charms.*.id' => ['required_with:bag_items.*.charms', 'string', 'max:60'],
            'bag_items.*.charms.*.qty' => ['required_with:bag_items.*.charms', 'integer', 'min:1', 'max:15'],
        ], [
            'customer_name.required' => 'Vui lòng nhập họ tên người nhận.',
            'customer_phone.required' => 'Vui lòng nhập số điện thoại liên hệ.',
            'customer_phone.regex' => 'Vui lòng nhập số di động Việt Nam hợp lệ.',
            'address.required' => 'Vui lòng ghi đầy đủ địa chỉ giao hàng.',
            'address.min' => 'Vui lòng ghi đầy đủ địa chỉ giao hàng.',
        ]);

        $addonCatalog = collect(config('atelier.addons', []))->keyBy('id');
        $selectedAddons = [];
        $addonsTotal = 0;
        foreach (array_unique($data['addon_ids'] ?? []) as $addonId) {
            $addon = $addonCatalog->get($addonId);
            if (! $addon) {
                throw ValidationException::withMessages(['addon_ids' => 'Phụ kiện quà tặng không hợp lệ.']);
            }
            $selectedAddons[] = [
                'id' => (string) $addon['id'],
                'name' => (string) $addon['name'],
                'price' => (int) $addon['price'],
            ];
            $addonsTotal += (int) $addon['price'];
        }

        $deliveryDay = (int) ($data['delivery_day'] ?? 0);
        $deliveryDate = Carbon::today(config('app.timezone'))->addDays($deliveryDay);
        $slots = config('atelier.shop.slots', ['9:30 – 11:30']);
        $deliverySlot = $data['delivery_slot'] ?? $slots[0];

        return DB::transaction(function () use (
            $data,
            $selectedAddons,
            $addonsTotal,
            $deliveryDate,
            $deliverySlot
        ): JsonResponse {
            $items = [];
            $itemsSubtotal = 0;
            $customSpec = null;

            if ($data['type'] === 'jewelry') {
                $qty = (int) ($data['quantity'] ?? 1);
                $line = $this->reserveCatalogLine(
                    (string) $data['product_slug'],
                    (string) $data['variant'],
                    $qty
                );
                $items[] = $line;
                $itemsSubtotal += $line['price'] * $line['quantity'];
            } elseif ($data['type'] === 'custom') {
                $built = $this->buildCustomLine(
                    (string) $data['base_id'],
                    $data['charms'] ?? [],
                    $data['engraving'] ?? null,
                    1
                );
                $items[] = $built['line'];
                $customSpec = $built['spec'];
                $itemsSubtotal += $built['line']['price'];
            } else {
                $mergedCatalog = [];
                foreach ($data['bag_items'] ?? [] as $entry) {
                    $qty = (int) ($entry['quantity'] ?? 1);
                    if ($entry['kind'] === 'jewelry') {
                        $slug = (string) ($entry['product_slug'] ?? '');
                        $variant = (string) ($entry['variant'] ?? '');
                        if ($slug === '' || $variant === '') {
                            throw ValidationException::withMessages(['bag_items' => 'Sản phẩm trong giỏ thiếu phiên bản.']);
                        }
                        $key = $slug.'|'.$variant;
                        $mergedCatalog[$key] = [
                            'slug' => $slug,
                            'variant' => $variant,
                            'quantity' => ($mergedCatalog[$key]['quantity'] ?? 0) + $qty,
                        ];
                    } else {
                        $built = $this->buildCustomLine(
                            (string) ($entry['base_id'] ?? ''),
                            $entry['charms'] ?? [],
                            $entry['engraving'] ?? null,
                            $qty
                        );
                        $items[] = $built['line'];
                        $itemsSubtotal += $built['line']['price'] * $built['line']['quantity'];
                    }
                }

                foreach ($mergedCatalog as $catLine) {
                    if ($catLine['quantity'] > 10) {
                        throw ValidationException::withMessages(['bag_items' => 'Mỗi lựa chọn tối đa 10 sản phẩm.']);
                    }
                    $reserved = $this->reserveCatalogLine($catLine['slug'], $catLine['variant'], $catLine['quantity']);
                    array_unshift($items, $reserved);
                    $itemsSubtotal += $reserved['price'] * $reserved['quantity'];
                }
            }

            $grandTotal = $itemsSubtotal + $addonsTotal;
            $code = 'LUA-'.Str::upper(Str::random(10));
            $requestId = $data['request_id'] ?? (string) Str::uuid();
            $signature = hash('sha256', json_encode([$requestId, $code, $items], JSON_THROW_ON_ERROR));

            DB::table('jewelry_orders')->insert([
                'request_id' => $requestId,
                'signature' => $signature,
                'code' => $code,
                'order_type' => $data['type'],
                'customer' => $data['customer_name'],
                'phone' => $data['customer_phone'],
                'address' => $data['address'],
                'gift_note' => $data['card_message'] ?? null,
                'delivery_date' => $deliveryDate->toDateString(),
                'delivery_slot' => $deliverySlot,
                'items' => json_encode($items, JSON_THROW_ON_ERROR),
                'addons' => $selectedAddons !== [] ? json_encode($selectedAddons, JSON_THROW_ON_ERROR) : null,
                'custom_spec' => $customSpec !== null ? json_encode($customSpec, JSON_THROW_ON_ERROR) : null,
                'total' => $grandTotal,
                'status' => 'received',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $summary = $this->formatSummary(
                $code,
                $items,
                $selectedAddons,
                $grandTotal,
                $deliveryDate->format('d/m/Y'),
                $deliverySlot,
                $data['customer_name'],
                $data['customer_phone'],
                $data['address'],
                $data['card_message'] ?? null
            );

            return response()->json([
                'code' => $code,
                'total' => $grandTotal,
                'status' => 'received',
                'status_label' => config('order_statuses.received', 'Đã tiếp nhận'),
                'delivery_date' => $deliveryDate->format('d/m/Y'),
                'delivery_slot' => $deliverySlot,
                'zalo' => 'https://zalo.me/'.config('atelier.shop.zalo', '0904686289'),
                'lookup_url' => route('orders.lookup', ['code' => $code]),
                'summary' => $summary,
            ], 201);
        }, 3);
    }

    public function lookup(Request $request): View
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:30'],
            'phone' => ['required', 'string', 'max:24'],
        ]);

        $phone = preg_replace('/[\s.()-]/', '', $data['phone']);
        $localPhone = preg_replace('/^\+84/', '0', (string) $phone);
        $order = DB::table('jewelry_orders')
            ->where('code', Str::upper(trim($data['code'])))
            ->whereIn('phone', [$localPhone, '+84'.substr($localPhone, 1)])
            ->when(! preg_match('/^0[35789][0-9]{8}$/', $localPhone), fn ($query) => $query->whereRaw('1 = 0'))
            ->first([
                'code',
                'items',
                'addons',
                'gift_note',
                'delivery_date',
                'delivery_slot',
                'total',
                'status',
                'created_at',
            ]);

        return view('lookup', ['order' => $order, 'searched' => true]);
    }

    /**
     * Lock a catalog product and decrement variant stock atomically.
     *
     * @return array{product: string, name: string, variant: string, quantity: int, price: int}
     */
    private function reserveCatalogLine(string $slug, string $variant, int $quantity): array
    {
        $product = DB::table('products')->where('slug', $slug)->lockForUpdate()->first();
        $updated = $product && DB::table('product_variants')
            ->where('product_slug', $slug)
            ->where('label', $variant)
            ->where('stock', '>=', $quantity)
            ->decrement('stock', $quantity);

        if (! $updated) {
            $name = $product->name ?? $slug;
            throw ValidationException::withMessages([
                'items' => "Không đủ hàng cho {$name} ({$variant}). Vui lòng chọn phiên bản khác.",
            ]);
        }

        return [
            'product' => $slug,
            'name' => (string) $product->name,
            'variant' => $variant,
            'quantity' => $quantity,
            'price' => (int) $product->price,
        ];
    }

    /**
     * Validate and compute a custom-designed jewelry piece from server config prices.
     *
     * @param  list<array{id: string, qty: int}>  $rawCharms
     * @return array{
     *     line: array{product: string, name: string, variant: string, quantity: int, price: int},
     *     spec: array<string, mixed>
     * }
     */
    private function buildCustomLine(string $baseId, array $rawCharms, ?string $engraving, int $quantity): array
    {
        $base = collect(config('atelier.bases', []))->firstWhere('id', $baseId);
        if (! $base) {
            throw ValidationException::withMessages(['base_id' => 'Nền chế tác không hợp lệ.']);
        }

        $charmCatalog = collect(config('atelier.charms', []))->keyBy('id');
        $resolvedCharms = [];
        $charmsSubtotal = 0;
        $totalCharmCount = 0;

        foreach ($rawCharms as $row) {
            $charm = $charmCatalog->get($row['id'] ?? '');
            if (! $charm) {
                throw ValidationException::withMessages(['charms' => 'Một hạt charm trong thiết kế không tồn tại.']);
            }
            $qty = (int) $row['qty'];
            $totalCharmCount += $qty;
            $charmsSubtotal += (int) $charm['price'] * $qty;
            $resolvedCharms[] = [
                'id' => (string) $charm['id'],
                'name' => (string) $charm['name'],
                'qty' => $qty,
                'price' => (int) $charm['price'],
            ];
        }

        if ($resolvedCharms === [] || $totalCharmCount > 24) {
            throw ValidationException::withMessages(['charms' => 'Thiết kế riêng cần từ 1 đến 24 charm/ngọc trai.']);
        }

        $cleanEngraving = trim((string) $engraving);
        $unitPrice = (int) $base['price'] + $charmsSubtotal;
        $charmSummary = implode(' + ', array_map(
            static fn (array $c): string => "{$c['qty']}× {$c['name']}",
            $resolvedCharms
        ));
        if ($cleanEngraving !== '') {
            $charmSummary .= " · Khắc “{$cleanEngraving}”";
        }

        return [
            'line' => [
                'product' => 'thiet-ke-rieng',
                'name' => 'Chế tác riêng · '.$base['name'],
                'variant' => Str::limit($charmSummary, 180),
                'quantity' => $quantity,
                'price' => $unitPrice,
            ],
            'spec' => [
                'base' => [
                    'id' => $base['id'],
                    'name' => $base['name'],
                    'price' => (int) $base['price'],
                ],
                'charms' => $resolvedCharms,
                'engraving' => $cleanEngraving !== '' ? $cleanEngraving : null,
            ],
        ];
    }

    /**
     * Format a clean Vietnamese receipt summary for copying or sharing over Zalo.
     *
     * @param  list<array{product: string, name: string, variant: string, quantity: int, price: int}>  $items
     * @param  list<array{id: string, name: string, price: int}>  $addons
     */
    private function formatSummary(
        string $code,
        array $items,
        array $addons,
        int $total,
        string $deliveryDate,
        string $deliverySlot,
        string $customerName,
        string $customerPhone,
        string $address,
        ?string $cardMessage
    ): string {
        $lines = [
            "LỤA ATELIER · ĐƠN ĐẶT TRANG SỨC #{$code}",
            '────────────────────────',
        ];

        foreach ($items as $item) {
            $linePrice = number_format($item['price'] * $item['quantity'], 0, ',', '.').'₫';
            $lines[] = "• {$item['quantity']}× {$item['name']} ({$item['variant']}) — {$linePrice}";
        }

        foreach ($addons as $addon) {
            $addonPrice = number_format($addon['price'], 0, ',', '.').'₫';
            $lines[] = "+ Quà kèm: {$addon['name']} ({$addonPrice})";
        }

        $lines[] = 'Tổng thanh toán: '.number_format($total, 0, ',', '.').'₫';
        $lines[] = "Giao hàng: {$deliveryDate} ({$deliverySlot})";
        $lines[] = "Người nhận: {$customerName} · {$customerPhone}";
        $lines[] = "Địa chỉ: {$address}";
        if ($cardMessage !== null && trim($cardMessage) !== '') {
            $lines[] = "Thiệp viết tay: “{$cardMessage}”";
        }

        return implode("\n", $lines);
    }
}
