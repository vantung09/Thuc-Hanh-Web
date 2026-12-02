<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class JewelryStoreTest extends TestCase
{
    use RefreshDatabase;

    private function order(): array
    {
        return [
            'request_id' => (string) Str::uuid(), 'customer' => 'Khách thử',
            'phone' => '0901234567', 'address' => 'Địa chỉ kiểm thử',
            'gift_note' => 'Một món quà nhỏ.',
            'items' => [
                ['product' => 'nep-nang', 'variant' => 'Ni 52', 'quantity' => 2, 'price' => 1],
                ['product' => 'giot-suong', 'variant' => '40 cm', 'quantity' => 1],
            ],
        ];
    }

    public function test_home_shows_the_collection_and_images_exist(): void
    {
        $page = $this->get('/')->assertOk();
        foreach (config('jewelry') as $product) {
            $page->assertSeeText($product['name']);
            $this->assertFileExists(public_path('images/'.$product['image']));
        }
    }

    public function test_checkout_uses_catalog_prices_and_keeps_the_note(): void
    {
        $result = $this->postJson('/dat-hang', $this->order())->assertCreated()->assertJsonPath('total', 2470000);
        $this->assertDatabaseHas('jewelry_orders', ['code' => $result->json('code'), 'gift_note' => 'Một món quà nhỏ.', 'total' => 2470000]);
    }

    public function test_rejects_an_unknown_ring_size(): void
    {
        $data = $this->order();
        $data['items'][0]['variant'] = 'Ni 100';
        $this->postJson('/dat-hang', $data)->assertUnprocessable()->assertJsonValidationErrors('items');
        $this->assertDatabaseCount('jewelry_orders', 0);
    }

    public function test_rejects_invalid_quantities_and_phone_numbers(): void
    {
        $data = $this->order();
        $data['items'][0]['quantity'] = -1;
        $data['phone'] = '123';
        $this->postJson('/dat-hang', $data)->assertUnprocessable()->assertJsonValidationErrors(['items.0.quantity', 'phone']);
    }

    public function test_retried_order_keeps_the_original_reference(): void
    {
        $data = $this->order();
        $this->withSession(['checkout' => true]);
        $cookie = config('session.cookie');
        $this->withCredentials()->withCookie($cookie, session()->getId());
        $first = $this->postJson('/dat-hang', $data)->assertCreated();
        $this->postJson('/dat-hang', $data)->assertOk()->assertJsonPath('code', $first->json('code'));
        $this->assertDatabaseCount('jewelry_orders', 1);
        $this->assertDatabaseHas('product_variants', ['product_slug' => 'nep-nang', 'label' => 'Ni 52', 'stock' => 10]);
        $data['items'][0]['quantity'] = 3;
        $this->postJson('/dat-hang', $data)->assertConflict();
        $this->assertDatabaseCount('jewelry_orders', 1);
    }

    public function test_shortage_rolls_back_every_line_and_the_order(): void
    {
        DB::table('product_variants')->where('product_slug', 'nep-nang')->where('label', 'Ni 52')->update(['stock' => 1]);
        $this->postJson('/dat-hang', $this->order())->assertUnprocessable()->assertJsonValidationErrors('items');
        $this->assertDatabaseCount('jewelry_orders', 0);
        $this->assertDatabaseHas('product_variants', ['product_slug' => 'giot-suong', 'label' => '40 cm', 'stock' => 12]);
    }

    public function test_database_updates_reach_the_store_and_checkout(): void
    {
        DB::table('products')->where('slug', 'nep-nang')->update(['name' => 'Nhẫn ánh sao', 'price' => 500000]);
        $this->get('/')->assertOk()->assertSeeText('Nhẫn ánh sao');
        $this->postJson('/dat-hang', $this->order())->assertCreated()->assertJsonPath('total', 1890000);
    }

    public function test_tracking_requires_matching_phone_and_returns_current_status(): void
    {
        $code = $this->postJson('/dat-hang', $this->order())->json('code');
        $this->artisan('don:trang-thai', ['ma' => $code, 'trangthai' => 'shipping'])->assertExitCode(0);
        $this->post('/tra-cuu', ['code' => $code, 'phone' => '+84901234567'])->assertOk()->assertSeeText('Đang giao hàng')->assertSeeText('Ni 52');
        $this->post('/tra-cuu', ['code' => $code, 'phone' => '0987654321'])->assertOk()->assertSeeText('Chưa tìm thấy')->assertDontSeeText('Ni 52');
    }

    public function test_empty_catalog_still_renders_the_store(): void
    {
        DB::table('products')->delete();
        $this->get('/')->assertOk()->assertDontSee('data-detail=', false);
    }

    public function test_atelier_catalog_api_exposes_rack_occasions_and_custom_builder_assets(): void
    {
        $res = $this->getJson('/api/catalog')->assertOk();
        $res->assertJsonCount(count(config('jewelry')), 'rack')
            ->assertJsonCount(6, 'occasions')
            ->assertJsonCount(3, 'bases')
            ->assertJsonCount(12, 'charms')
            ->assertJsonCount(4, 'addons')
            ->assertJsonCount(6, 'seasons')
            ->assertJsonCount(4, 'atelier');

        foreach (config('atelier.charms') as $charm) {
            $this->assertFileExists(public_path(ltrim($charm['image'], '/')));
        }
        foreach (config('atelier.bases') as $base) {
            $this->assertFileExists(public_path(ltrim($base['box_back'], '/')));
            $this->assertFileExists(public_path(ltrim($base['box_front'], '/')));
        }
    }

    public function test_quick_order_jewelry_deducts_stock_and_supports_lookup(): void
    {
        $res = $this->postJson('/api/orders', [
            'type' => 'jewelry',
            'product_slug' => 'anh-lua',
            'variant' => '42 cm',
            'quantity' => 2,
            'addon_ids' => ['hop-son-mai', 'thiep-sap-ong'],
            'delivery_day' => 1,
            'delivery_slot' => '14:00 – 16:00',
            'card_message' => 'Chúc mừng kỷ niệm của chúng mình.',
            'customer_name' => 'Minh Khuê',
            'customer_phone' => '0904 686 289',
            'address' => '28 Chân Cầm, Hoàn Kiếm, Hà Nội',
        ])->assertCreated();

        // 2 * 1,190,000 + 85,000 + 35,000 = 2,500,000
        $res->assertJsonPath('total', 2500000);
        $code = $res->json('code');

        $this->assertDatabaseHas('product_variants', [
            'product_slug' => 'anh-lua',
            'label' => '42 cm',
            'stock' => 10,
        ]);

        $this->post('/tra-cuu', ['code' => $code, 'phone' => '0904686289'])
            ->assertOk()
            ->assertSeeText('Ánh Lụa')
            ->assertSeeText('42 cm')
            ->assertSeeText('Hộp nhung nơ lụa cao cấp');
    }

    public function test_quick_order_custom_builder_computes_server_authoritative_price(): void
    {
        $res = $this->postJson('/api/orders', [
            'type' => 'custom',
            'base_id' => 'day-vang-18k',
            'engraving' => 'Ánh Lụa',
            'charms' => [
                ['id' => 'c01-baroque-drop', 'qty' => 1, 'price' => 1],
                ['id' => 'c11-sun-bead', 'qty' => 2, 'price' => 1],
            ],
            'addon_ids' => ['khan-lau-bac'],
            'delivery_day' => 0,
            'delivery_slot' => '9:30 – 11:30',
            'card_message' => 'Tặng em món quà độc bản.',
            'customer_name' => 'Hoàng Bách',
            'customer_phone' => '+84912345678',
            'address' => '12 Quảng An, Tây Hồ, Hà Nội',
        ])->assertCreated();

        // base 420,000 + c01 260,000 + 2*c11 190,000 + addon 45,000 = 915,000
        $res->assertJsonPath('total', 915000);
        $code = $res->json('code');

        $this->post('/tra-cuu', ['code' => $code, 'phone' => '0912345678'])
            ->assertOk()
            ->assertSeeText('Chế tác riêng')
            ->assertSeeText('Ánh Lụa');
    }

    public function test_quick_order_bag_handles_mixed_items_and_rolls_back_on_shortage(): void
    {
        $ok = $this->postJson('/api/orders', [
            'type' => 'bag',
            'bag_items' => [
                ['kind' => 'jewelry', 'product_slug' => 'vang-trang', 'variant' => 'Một đôi', 'quantity' => 1],
                [
                    'kind' => 'custom',
                    'quantity' => 1,
                    'base_id' => 'kieng-bac-925',
                    'engraving' => 'LA',
                    'charms' => [['id' => 'c12-seed-pearl', 'qty' => 2]],
                ],
            ],
            'customer_name' => 'Lan Chi',
            'customer_phone' => '0987654321',
            'address' => '45 Phan Đình Phùng, Ba Đình, Hà Nội',
        ])->assertCreated();

        // vang-trang 650,000 + (kieng 360,000 + 2*85,000 = 530,000) = 1,180,000
        $ok->assertJsonPath('total', 1180000);

        DB::table('product_variants')->where('product_slug', 'nep-nang')->where('label', 'Ni 50')->update(['stock' => 1]);
        $this->postJson('/api/orders', [
            'type' => 'bag',
            'bag_items' => [
                ['kind' => 'jewelry', 'product_slug' => 'nep-nang', 'variant' => 'Ni 50', 'quantity' => 2],
            ],
            'customer_name' => 'Lan Chi',
            'customer_phone' => '0987654321',
            'address' => '45 Phan Đình Phùng, Ba Đình, Hà Nội',
        ])->assertUnprocessable()->assertJsonValidationErrors('items');
    }
}
