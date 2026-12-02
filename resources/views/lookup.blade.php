<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Tra cứu đơn hàng · {{ config('atelier.shop.name', 'Lụa Atelier') }}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500&display=swap" rel="stylesheet">
    @vite(['resources/css/app.css'])
</head>
<body class="lookup-page">
    <header class="nav is-scrolled">
        <a href="{{ route('store') }}" class="nav__brand">
            {{ config('atelier.shop.name', 'Lụa Atelier') }}
            <small>{{ config('atelier.shop.tagline', 'Trang sức đương đại') }}</small>
        </a>
        <div class="nav__right">
            <a href="{{ route('store') }}#collection" class="nav__pill">← Quay về cửa hàng</a>
        </div>
    </header>

    <main class="lookup-main">
        <section class="lookup-box">
            <p class="eyebrow">Đơn đặt trang sức của bạn</p>
            <h1>Tra cứu đơn hàng</h1>
            <p style="margin: 0; font-size: 0.88rem; color: var(--cream-muted);">
                Nhập mã đơn và số điện thoại đã dùng khi đặt trang sức tại Lụa Atelier.
            </p>

            <form method="post" class="lookup-form" action="{{ route('orders.lookup') }}">
                @csrf
                <label>
                    <span>Mã đơn hàng</span>
                    <input
                        name="code"
                        required
                        maxlength="30"
                        value="{{ old('code', request('code')) }}"
                        placeholder="LUA-…"
                        autocapitalize="characters"
                    >
                </label>
                <label>
                    <span>Số điện thoại người nhận</span>
                    <input
                        name="phone"
                        required
                        type="tel"
                        autocomplete="tel"
                        maxlength="24"
                        value="{{ old('phone') }}"
                        placeholder="VD: 0904686289"
                    >
                </label>
                <button type="submit" class="btn btn--gold" style="width: 100%;">
                    Tra cứu trạng thái
                </button>
            </form>

            @if($errors->any())
                <p class="order__err" role="alert" style="margin-top: 1rem;">
                    Vui lòng kiểm tra mã đơn và số điện thoại.
                </p>
            @endif

            @if(isset($searched))
                @if($order)
                    <div class="lookup-receipt">
                        <div class="lookup-receipt__top">
                            <strong>{{ $order->code }}</strong>
                            <span class="lookup-status">
                                {{ config('order_statuses.'.$order->status, 'Đã tiếp nhận') }}
                            </span>
                        </div>
                        <p style="margin: 0 0 0.75rem; font-size: 0.8rem; color: var(--cream-muted);">
                            Ngày tạo: {{ date('d/m/Y H:i', strtotime($order->created_at)) }}
                            @if(!empty($order->delivery_date))
                                · Giao dự kiến: {{ date('d/m/Y', strtotime($order->delivery_date)) }} ({{ $order->delivery_slot }})
                            @endif
                        </p>

                        @foreach(json_decode($order->items) ?: [] as $line)
                            <p style="margin: 0.35rem 0; font-size: 0.9rem;">
                                {{ $line->quantity }} × <b>{{ $line->name }}</b> · {{ $line->variant }}
                            </p>
                        @endforeach

                        @if(!empty($order->addons))
                            @foreach(json_decode($order->addons) ?: [] as $addon)
                                <p style="margin: 0.25rem 0; font-size: 0.82rem; color: var(--gold-300);">
                                    + Quà kèm: {{ $addon->name }}
                                </p>
                            @endforeach
                        @endif

                        @if(!empty($order->gift_note))
                            <p style="margin: 0.75rem 0 0; font-style: italic; font-size: 0.86rem; color: var(--cream-muted);">
                                Thiệp tay: “{{ $order->gift_note }}”
                            </p>
                        @endif

                        <div style="margin-top: 1rem; padding-top: 0.8rem; border-top: 1px solid var(--line-dark); display: flex; justify-content: space-between; align-items: baseline;">
                            <span style="font-size: 0.8rem; color: var(--cream-muted);">Tổng cộng</span>
                            <b style="font-family: var(--font-serif); font-size: 1.65rem; color: var(--gold-300);">
                                {{ number_format($order->total, 0, ',', '.') }} ₫
                            </b>
                        </div>
                    </div>
                @else
                    <p style="margin-top: 1.4rem; color: var(--cream-muted); text-align: center;" role="status">
                        Chưa tìm thấy đơn khớp với hai thông tin này.
                    </p>
                @endif
            @endif
        </section>
    </main>
</body>
</html>
