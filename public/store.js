'use strict';

const catalog = window.jewelry;
const products = Object.keys(catalog);
const $ = (selector) => document.querySelector(selector);
const money = (amount) => new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';
const normalize = (value) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

function readList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return Array.isArray(value) ? value : [];
    } catch { return []; }
}
function persist(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep this visit usable without local storage. */ }
}
let cart = readList('lua-cart-v1').filter(line => line && Object.hasOwn(catalog, line.product)
    && catalog[line.product].variants.includes(line.variant) && Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 10);
const favoriteIds = new Set(readList('lua-favorites-v1').filter(id => products.includes(id)));
const cards = new Map(Array.from(document.querySelectorAll('.card'), card => [card.dataset.id, card]));
const panel = $('#panel');
let category = 'Tất cả';
let onlyFavorites = false;
let slide = 0;
let isSubmitting = false;
let checkoutDraft = {};
let lastAttempt = null;

function updateCart() {
    persist('lua-cart-v1', cart);
    $('#count').textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
}
function motion(element, frames, duration, delay = 0) {
    if (element.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        element.getAnimations().forEach(animation => animation.cancel());
        element.animate(frames, {duration, delay, easing:'ease-out', fill:'backwards'});
    }
}
function refreshCatalog() {
    const query = normalize($('#query').value);
    const matching = products.filter(id => {
        const p = catalog[id];
        return (category === 'Tất cả' || p.category === category) && (!onlyFavorites || favoriteIds.has(id))
            && normalize([p.name, p.category, p.material].join(' ')).includes(query);
    });
    const order = $('#sort').value;
    if (order !== 'featured') matching.sort((a,b) => (catalog[a].price - catalog[b].price) * (order === 'low' ? 1 : -1));
    for (const [id, card] of cards) {
        card.hidden = !matching.includes(id);
        card.querySelector('.fav').setAttribute('aria-pressed', String(favoriteIds.has(id)));
    }
    matching.forEach((id, index) => {
        const card = cards.get(id);
        $('#grid').append(card);
        motion(card, [{opacity:.45, transform:'translateY(9px)'}, {opacity:1, transform:'translateY(0)'}], 250, Math.min(index, 5) * 35);
    });
    $('#results').textContent = matching.length + ' sản phẩm';
    $('#empty-list').hidden = matching.length > 0;
    $('#favorite-row').hidden = !onlyFavorites;
    $('#favorites').setAttribute('aria-pressed', String(onlyFavorites));
    document.querySelectorAll('.chip').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.category === category)));
}
function resetFilters() {
    onlyFavorites = false;
    category = 'Tất cả';
    $('#query').value = '';
    refreshCatalog();
}
document.querySelector('.filters').addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (button) { category = button.dataset.category; refreshCatalog(); }
});
$('#grid').addEventListener('click', event => {
    const detail = event.target.closest('[data-detail]');
    if (detail) return showProduct(detail.dataset.detail);
    const save = event.target.closest('[data-save]');
    if (!save) return;
    const id = save.dataset.save;
    if (favoriteIds.has(id)) favoriteIds.delete(id); else favoriteIds.add(id);
    persist('lua-favorites-v1', [...favoriteIds]);
    refreshCatalog();
});
$('#sort').onchange = refreshCatalog;
$('#query').oninput = refreshCatalog;
$('#reset').onclick = resetFilters;
$('#clear-favorites').onclick = resetFilters;
$('#favorites').onclick = () => {
    const enabled = !onlyFavorites;
    resetFilters();
    onlyFavorites = enabled;
    refreshCatalog();
    $('#collection').scrollIntoView();
};
$('#find').onclick = () => {
    resetFilters();
    $('#search-row').hidden = false;
    $('#collection').scrollIntoView();
    $('#query').focus({preventScroll:true});
};
$('#clear-search').onclick = () => {
    $('#query').value = '';
    $('#search-row').hidden = true;
    refreshCatalog();
    $('#find').focus();
};
function changeSlide(direction) {
    slide = (slide + direction + products.length) % products.length;
    const p = catalog[products[slide]];
    $('#hero-image').src = '/images/' + p.image;
    $('#hero-image').alt = p.category + ' ' + p.name;
    motion($('#hero-image'), [{opacity:.3, transform:'scale(1.035)'}, {opacity:1, transform:'scale(1)'}], 420);
    $('#hero-name').textContent = p.name;
    $('#hero-kind').textContent = p.category.toLocaleUpperCase('vi');
    $('#slide-count').textContent = String(slide + 1).padStart(2, '0') + ' / ' + String(products.length).padStart(2, '0');
}
if (products.length) {
    $('#prev').onclick = () => changeSlide(-1);
    $('#next').onclick = () => changeSlide(1);
    $('#hero-product').onclick = () => showProduct(products[slide]);
}

function showPanel(title, html) {
    $('#panel-title').textContent = title;
    $('#panel-body').innerHTML = html;
    if (!panel.open) panel.showModal();
    document.body.style.overflow = 'hidden';
    panel.scrollTop = 0;
    $('#close-panel').focus({preventScroll:true});
}
$('#close-panel').onclick = () => { if (!isSubmitting) panel.close(); };
panel.addEventListener('cancel', event => { if (isSubmitting) event.preventDefault(); });
panel.addEventListener('close', () => { document.body.style.overflow = ''; });
panel.addEventListener('click', event => {
    if (event.target === panel && event.clientX < panel.getBoundingClientRect().left && !isSubmitting) panel.close();
});
function showProduct(id) {
    const p = catalog[id];
    const firstAvailable = p.variants.find(v => p.stock[v] > 0);
    const choices = p.variants.map(v => '<label><input type="radio" name="variant" value="' + escapeHtml(v) + '"' + (p.stock[v] === 0 ? ' disabled' : v === firstAvailable ? ' checked' : '') + '><span>' + escapeHtml(v) + (p.stock[v] === 0 ? ' · Hết hàng' : '') + '</span></label>').join('');
    showPanel(p.name, '<img class="detail-img" src="/images/' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.name) + '"><p class="meta">' + escapeHtml(p.category) + '</p><p class="detail-price">' + money(p.price) + '</p><p>' + escapeHtml(p.description) + '</p><p class="muted">' + escapeHtml(p.material) + '</p><form id="add-form"><strong>' + (p.category === 'Nhẫn' ? 'Chọn ni nhẫn' : 'Lựa chọn') + '</strong><div class="options">' + choices + '</div><p id="available" class="stock" aria-live="polite"></p><p id="add-error" class="error" role="alert"></p><button class="primary wide">Thêm vào giỏ hàng</button></form>');
    const form = $('#add-form');
    const showStock = () => {
        const variant = new FormData(form).get('variant');
        $('#available').textContent = variant ? 'Còn ' + p.stock[variant] + ' sản phẩm với lựa chọn này' : 'Mẫu này hiện đã hết hàng';
        form.querySelector('button').disabled = !variant;
    };
    form.onchange = showStock;
    showStock();
    form.onsubmit = event => {
        event.preventDefault();
        const variant = new FormData(event.target).get('variant');
        const existing = cart.find(item => item.product === id && item.variant === variant);
        if ((existing?.quantity || 0) >= Math.min(10, p.stock[variant] || 0)) { $('#add-error').textContent = 'Giỏ hàng đã đạt số lượng tối đa cho lựa chọn này.'; return; }
        if (existing) existing.quantity++; else cart.push({product:id, variant, quantity:1});
        updateCart();
        showCart();
    };
}
function cartTotal() { return cart.reduce((sum, item) => sum + catalog[item.product].price * item.quantity, 0); }
function showCart() {
    if (!cart.length) {
        showPanel('Giỏ hàng', '<p>Giỏ hàng của bạn đang trống.</p><button class="primary" id="browse">Khám phá bộ sưu tập</button>');
        $('#browse').onclick = () => { panel.close(); $('#collection').scrollIntoView(); };
        return;
    }
    const lines = cart.map((item, index) => {
        const p = catalog[item.product];
        return '<div class="line"><img src="/images/' + escapeHtml(p.image) + '" alt=""><div><strong>' + escapeHtml(p.name) + '</strong><small>' + escapeHtml(item.variant) + ' · ' + money(p.price) + '</small><div class="qty"><button aria-label="Giảm số lượng ' + escapeHtml(p.name) + '" data-index="' + index + '" data-delta="-1"' + (item.quantity <= 1 ? ' disabled' : '') + '>−</button><span>' + item.quantity + '</span><button aria-label="Tăng số lượng ' + escapeHtml(p.name) + '" data-index="' + index + '" data-delta="1"' + (item.quantity >= Math.min(10, p.stock[item.variant]) ? ' disabled' : '') + '>+</button></div></div><button class="textbtn remove" data-index="' + index + '" data-remove>Xóa</button></div>';
    }).join('');
    showPanel('Giỏ hàng', '<div id="cart-lines">' + lines + '</div><div class="total"><span>Tổng cộng</span><strong>' + money(cartTotal()) + '</strong></div><button id="checkout" class="primary wide">Tiến hành đặt hàng</button>');
    $('#cart-lines').onclick = event => {
        const button = event.target.closest('button[data-index]');
        if (!button) return;
        const index = Number(button.dataset.index);
        if (button.hasAttribute('data-remove')) cart.splice(index, 1);
        else cart[index].quantity = Math.max(1, Math.min(10, cart[index].quantity + Number(button.dataset.delta)));
        updateCart();
        showCart();
    };
    $('#checkout').onclick = showCheckout;
}
$('#open-cart').onclick = showCart;
function showCheckout() {
    showPanel('Thông tin nhận hàng', '<button id="back-cart" class="textbtn">Quay lại giỏ hàng</button><form id="order" class="form"><label>Người nhận<input name="customer" autocomplete="name" required maxlength="100"></label><label>Số điện thoại<input name="phone" type="tel" autocomplete="tel" placeholder="09xxxxxxxx" required maxlength="24"></label><label>Địa chỉ giao hàng<textarea name="address" autocomplete="street-address" rows="2" minlength="5" maxlength="400" required></textarea></label><label>Lời nhắn tặng quà (tùy chọn)<textarea name="gift_note" rows="2" maxlength="240"></textarea></label><p class="muted">Thanh toán khi nhận hàng · Miễn phí giao hàng</p><div class="total"><span>Tổng cộng</span><strong>' + money(cartTotal()) + '</strong></div><p id="order-error" class="error" role="alert"></p><button id="submit-order" class="primary wide">Xác nhận đặt hàng</button></form>');
    const form = $('#order');
    for (const [name, value] of Object.entries(checkoutDraft)) form.elements[name].value = value;
    form.oninput = () => { checkoutDraft = Object.fromEntries(new FormData(form)); };
    $('#back-cart').onclick = () => { if (!isSubmitting) showCart(); };
    form.onsubmit = async event => {
        event.preventDefault();
        if (isSubmitting) return;
        const data = Object.fromEntries(new FormData(form));
        data.phone = data.phone.replace(/[\s.()-]/g, '');
        data.items = cart.map(({product,variant,quantity}) => ({product,variant,quantity}));
        const snapshot = JSON.stringify(data);
        if (!lastAttempt || lastAttempt.snapshot !== snapshot) lastAttempt = {snapshot, id:crypto.randomUUID()};
        data.request_id = lastAttempt.id;
        const button = $('#submit-order');
        isSubmitting = true;
        form.inert = true;
        $('#close-panel').disabled = true;
        button.textContent = 'Đang lưu đơn…';
        $('#order-error').textContent = '';
        try {
            const response = await fetch('/dat-hang', {
                method:'POST', headers:{'Accept':'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]').content}, body:JSON.stringify(data)
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                const firstError = Object.values(result.errors || {}).flat()[0];
                if (response.status === 409) lastAttempt = null;
                throw new Error(firstError || (response.status === 419 ? 'Phiên đặt hàng đã hết hạn. Hãy tải lại trang rồi mở giỏ hàng.' : 'Chưa thể lưu đơn hàng. Vui lòng thử lại.'));
            }
            for (const line of cart) {
                const stock = catalog[line.product].stock;
                stock[line.variant] = Math.max(0, stock[line.variant] - line.quantity);
            }
            cart = [];
            checkoutDraft = {};
            lastAttempt = null;
            updateCart();
            showPanel('Đã nhận đơn hàng', '<div class="receipt"><p>Mã đơn hàng của bạn</p><strong>' + escapeHtml(result.code) + '</strong><p>Thanh toán khi nhận hàng: ' + money(result.total) + '</p></div><p>Hãy lưu mã này để đối chiếu khi nhận trang sức.</p><a class="primary wide" href="/tra-cuu?code=' + encodeURIComponent(result.code) + '">Tra cứu đơn hàng</a><button class="textbtn receipt-continue" id="finish">Tiếp tục khám phá</button>');
            $('#finish').onclick = () => { panel.close(); $('#collection').scrollIntoView(); };
        } catch (error) {
            $('#order-error').textContent = error instanceof TypeError ? 'Mất kết nối. Bạn có thể gửi lại đơn khi mạng ổn định.' : error.message;
        } finally {
            isSubmitting = false;
            form.inert = false;
            $('#close-panel').disabled = false;
            button.textContent = 'Xác nhận đặt hàng';
        }
    };
}
$('#care').onclick = () => showPanel('Chăm sóc trang sức', '<p><strong>Sau khi đeo</strong></p><p>Lau nhẹ bằng khăn mềm, sạch và khô. Với ngọc trai, tránh chà bề mặt bằng vật liệu nhám.</p><p><strong>Khi cất giữ</strong></p><p>Đặt từng món vào túi vải riêng. Khép khóa dây chuyền trước khi cất để hạn chế dây bị rối.</p><p><strong>Khi sử dụng</strong></p><p>Đeo trang sức sau khi nước hoa và mỹ phẩm đã khô. Tháo ra trước khi tắm, bơi hoặc vận động mạnh.</p>');
refreshCatalog();
updateCart();
