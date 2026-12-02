<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ data_get($atelier, 'shop.name', 'Lụa Atelier') }} — {{ data_get($atelier, 'shop.tagline', 'Trang sức đương đại') }}</title>
    <meta name="description" content="Khám phá trang sức ngọc trai baroque & bạc 925 mạ vàng 18K tại Lụa Atelier. Trải nghiệm giá trưng bày 3D, tự thiết kế trang sức riêng và giao nhanh 2 giờ.">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500&family=Dancing+Script:wght@500;600&display=swap" rel="stylesheet">
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
</head>
<body>
    <div id="root">
        <div class="ssr-only">
            <h1>{{ data_get($atelier, 'shop.name', 'Lụa Atelier') }}</h1>
            @foreach (data_get($atelier, 'rack', []) as $piece)
                <article>
                    <h2>{{ $piece['name'] }}</h2>
                    <p>{{ $piece['category'] }} · {{ $piece['material'] }} · {{ number_format($piece['price'], 0, ',', '.') }}₫</p>
                </article>
            @endforeach
        </div>
    </div>
    <script>window.__LUA_CATALOG__ = {{ Illuminate\Support\Js::from($atelier) }};</script>
</body>
</html>
