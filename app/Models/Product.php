<?php

namespace App\Models;

use Illuminate\Support\Facades\DB;

class Product
{
    /**
     * Load all catalog products keyed by slug with variant stock maps.
     *
     * @return array<string, array{
     *     slug: string,
     *     name: string,
     *     category: string,
     *     material: string,
     *     description: string,
     *     price: int,
     *     image: string,
     *     position: int,
     *     variants: list<string>,
     *     stock: array<string, int>
     * }>
     */
    public static function catalog(): array
    {
        $variants = DB::table('product_variants')->orderBy('id')->get()->groupBy('product_slug');

        return DB::table('products')->orderBy('position')->orderBy('slug')->get()
            ->mapWithKeys(function (object $product) use ($variants): array {
                $options = $variants->get($product->slug, collect());
                $stockMap = $options
                    ->mapWithKeys(fn (object $row): array => [(string) $row->label => (int) $row->stock])
                    ->all();

                return [$product->slug => [
                    'slug' => (string) $product->slug,
                    'name' => (string) $product->name,
                    'category' => (string) $product->category,
                    'material' => (string) $product->material,
                    'description' => (string) $product->description,
                    'price' => (int) $product->price,
                    'image' => (string) $product->image,
                    'position' => (int) $product->position,
                    'variants' => array_keys($stockMap),
                    'stock' => $stockMap,
                ]];
            })->all();
    }

    /**
     * Build the full interactive storefront payload for SSR hydration and `/api/catalog`.
     *
     * @return array<string, mixed>
     */
    public static function atelierPayload(): array
    {
        $catalog = self::catalog();
        $atelier = config('atelier', []);

        $formatItem = static function (array $item): array {
            return [
                ...$item,
                'image_url' => '/images/'.ltrim($item['image'], '/'),
                'total_stock' => array_sum($item['stock']),
            ];
        };

        $rack = array_values(array_map($formatItem, $catalog));

        $occasions = [];
        foreach ($atelier['occasions'] ?? [] as $occasion) {
            $sets = [];
            foreach ($occasion['products'] ?? [] as $slug) {
                if (isset($catalog[$slug])) {
                    $sets[] = $formatItem($catalog[$slug]);
                }
            }
            if ($sets === [] && $rack !== []) {
                $sets = array_slice($rack, 0, 4);
            }
            $occasions[] = [
                'slug' => $occasion['slug'],
                'name' => $occasion['name'],
                'tag' => $occasion['tag'],
                'line' => $occasion['line'],
                'bg' => $occasion['bg'],
                'ink' => $occasion['ink'],
                'accent' => $occasion['accent'],
                'dark' => (bool) $occasion['dark'],
                'sets' => $sets,
            ];
        }

        $seasons = [];
        foreach ($atelier['seasons'] ?? [] as $season) {
            $slug = $season['product_slug'] ?? '';
            $seasons[] = [
                'months' => $season['months'],
                'name' => trim((string) $season['name']),
                'note' => $season['note'],
                'now' => (bool) ($season['now'] ?? false),
                'image' => $season['image'],
                'product' => isset($catalog[$slug]) ? $formatItem($catalog[$slug]) : ($rack[0] ?? null),
            ];
        }

        return [
            'shop' => $atelier['shop'] ?? [],
            'hero' => $atelier['hero'] ?? '/images/hero-atelier.jpg',
            'products' => $catalog,
            'rack' => $rack,
            'occasions' => $occasions,
            'bases' => array_values($atelier['bases'] ?? []),
            'charms' => array_values($atelier['charms'] ?? []),
            'addons' => array_values($atelier['addons'] ?? []),
            'seasons' => $seasons,
            'atelier' => array_values($atelier['atelier'] ?? []),
            'voices' => array_values($atelier['voices'] ?? []),
        ];
    }
}
