import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { buildDeliveryDays, formatVND } from '../utils/format';

const OrderDrawer = forwardRef(function OrderDrawer(
  {
    open,
    draft,
    bag = [],
    onUpdateBagQty,
    onRemoveBagItem,
    onClearBag,
    addons = [],
    shop = {},
    onClose,
    onToast,
    onPetalBurst,
    onOrderCompleted,
  },
  ref
) {
  const safeAddons = useMemo(() => (Array.isArray(addons) ? addons : []), [addons]);
  const days = useMemo(() => buildDeliveryDays(shop.same_day_cutoff ?? 18), [shop.same_day_cutoff]);
  const slots = shop.slots || [
    '9:30 – 11:30',
    '11:30 – 13:30',
    '14:00 – 16:00',
    '16:00 – 18:00',
    '18:30 – 20:30',
  ];

  const [variant, setVariant] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [dayIdx, setDayIdx] = useState(0);
  const [slotIdx, setSlotIdx] = useState(1);
  const [cardMsg, setCardMsg] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);

  const mode = draft?.type === 'bag' ? 'bag' : draft?.type === 'custom' ? 'custom' : 'jewelry';

  useEffect(() => {
    if (open) {
      if (draft && mode === 'jewelry') {
        const preferred = draft.preferredVariant;
        const firstAvail =
          (preferred && (draft.stock?.[preferred] ?? 1) > 0 && preferred) ||
          (draft.variants || []).find((v) => (draft.stock?.[v] ?? 0) > 0) ||
          draft.variants?.[0] ||
          '';
        setVariant(firstAvail);
      }
      setQty(1);
      setSelectedAddons([]);
      setErrorMsg('');
      setCreatedOrder(null);
    }
  }, [open, draft, mode]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && open) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useImperativeHandle(ref, () => ({
    setVariantIndex: (i) => {
      if (draft?.variants?.[i]) setVariant(draft.variants[i]);
    },
    toggleAddonIndex: (i) => {
      const item = safeAddons[i];
      if (!item) return;
      setSelectedAddons((prev) =>
        prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
      );
    },
    setDayIndex: (i) => setDayIdx(i),
    setSlotIndex: (i) => setSlotIdx(i),
    setCardMessage: (txt) => setCardMsg(txt),
  }));

  const itemsSubtotal = useMemo(() => {
    if (!draft) return 0;
    if (mode === 'bag') {
      return bag.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
    }
    if (mode === 'custom') {
      return draft.price || 0;
    }
    return (draft.price || 0) * qty;
  }, [draft, mode, bag, qty]);

  const addonsTotal = useMemo(
    () =>
      safeAddons
        .filter((a) => selectedAddons.includes(a.id))
        .reduce((sum, a) => sum + a.price, 0),
    [safeAddons, selectedAddons]
  );

  const grandTotal = itemsSubtotal + addonsTotal;

  const toggleAddon = (id) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!draft || submitting) return;
    if (mode === 'bag' && bag.length === 0) {
      setErrorMsg('Giỏ trang sức đang trống.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    try {
      const selectedDay = days[dayIdx] || days[0];
      const payload = {
        type: mode,
        addon_ids: selectedAddons,
        delivery_day: selectedDay.offset,
        delivery_slot: slots[slotIdx] || slots[0],
        card_message: cardMsg.trim() || null,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        address: address.trim(),
      };

      if (mode === 'jewelry') {
        payload.product_slug = draft.slug;
        payload.variant = variant;
        payload.quantity = qty;
      } else if (mode === 'custom') {
        payload.base_id = draft.base?.id;
        payload.engraving = draft.engraving || null;
        payload.charms = (draft.charms || []).map((c) => ({ id: c.id, qty: c.qty }));
      } else {
        payload.bag_items = bag.map((item) =>
          item.kind === 'custom'
            ? {
                kind: 'custom',
                quantity: item.quantity || 1,
                base_id: item.base?.id,
                engraving: item.engraving || null,
                charms: (item.charms || []).map((c) => ({ id: c.id, qty: c.qty })),
              }
            : {
                kind: 'jewelry',
                product_slug: item.slug,
                variant: item.variant,
                quantity: item.quantity || 1,
              }
        );
      }

      const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
      const res = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const firstErr =
          data?.errors && Object.values(data.errors)[0]?.[0]
            ? Object.values(data.errors)[0][0]
            : data?.message || 'Không thể gửi đơn lúc này, vui lòng kiểm tra lại thông tin.';
        setErrorMsg(firstErr);
        setSubmitting(false);
        return;
      }

      setCreatedOrder(data);
      if (mode === 'bag') {
        onClearBag?.();
      }
      onOrderCompleted?.();
      onPetalBurst?.(24);
      onToast?.(`Đã tạo đơn ${data.code} thành công!`);
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const copySummary = async () => {
    if (!createdOrder?.summary) return;
    try {
      await navigator.clipboard.writeText(createdOrder.summary);
      onToast?.('Đã sao chép mã đơn & chi tiết vào bộ nhớ tạm!');
    } catch {
      onToast?.(`Mã đơn của bạn: ${createdOrder.code}`);
    }
  };

  const maxStockForVariant =
    mode === 'jewelry' && draft?.stock && variant ? draft.stock[variant] ?? 10 : 10;

  return (
    <aside
      className={`order ${open ? 'is-open' : ''}`}
      id="order"
      aria-hidden={!open}
      data-lenis-prevent
    >
      <div className="order__scrim" onClick={onClose} />

      <div className="order__card" aria-hidden="true">
        <span className="order__mono">
          L<i>&amp;</i>A
        </span>
        <p className={cardMsg ? '' : 'is-empty'}>
          {cardMsg || 'Viết đôi dòng thương mến đính kèm hộp nhung…'}
        </p>
        <i className="order__sign">— {shop.name || 'Lụa Atelier'} trân trọng gửi trao</i>
      </div>

      <form
        className="order__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="odName"
        onSubmit={handleSubmit}
      >
        <header className="order__head">
          <p className="eyebrow">Đặt trang sức · {shop.name || 'Lụa Atelier'}</p>
          <button
            className="order__x"
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn đặt trang sức"
          >
            ×
          </button>
        </header>

        {draft && mode !== 'bag' && (
          <div className="order__item">
            <span className="order__thumb">
              {(draft.image_url || draft.image) && (
                <img
                  src={draft.image_url || `/images/${draft.image}`}
                  alt={draft.name || draft.title}
                />
              )}
            </span>
            <div>
              <h3 id="odName">{draft.name || draft.title}</h3>
              <p>{draft.material}</p>
            </div>
          </div>
        )}

        {mode === 'bag' && !createdOrder && (
          <div className="order__grp">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="order__lbl" id="odName" style={{ margin: 0 }}>
                Giỏ trang sức của bạn ({bag.reduce((s, x) => s + x.quantity, 0)})
              </span>
              {bag.length > 0 && (
                <button
                  type="button"
                  style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', textDecoration: 'underline' }}
                  onClick={onClearBag}
                >
                  Xóa hết
                </button>
              )}
            </div>

            {bag.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', margin: '0.5rem 0' }}>
                Giỏ trang sức đang trống. Hãy chọn tuyệt tác trên kệ hoặc tự phối tại Xưởng chế tác.
              </p>
            ) : (
              <ul className="order__baglist">
                {bag.map((item) => (
                  <li key={item.key} className="order__bagrow">
                    <img src={item.image_url} alt={item.name} />
                    <div className="order__baginfo">
                      <strong>{item.name}</strong>
                      <small>{item.variantLabel}</small>
                      <span>{formatVND(item.price * item.quantity)}</span>
                    </div>
                    <div className="order__bagqty">
                      <button type="button" onClick={() => onUpdateBagQty?.(item.key, -1)}>
                        −
                      </button>
                      <b>{item.quantity}</b>
                      <button type="button" onClick={() => onUpdateBagQty?.(item.key, 1)}>
                        +
                      </button>
                      <button
                        type="button"
                        className="order__bagdel"
                        aria-label="Xóa"
                        onClick={() => onRemoveBagItem?.(item.key)}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {createdOrder ? (
          <div className="order__success">
            <h4>Đặt thành công · Mã {createdOrder.code}</h4>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#274e29' }}>
              Đơn trang sức đã được ghi nhận tại Lụa Atelier. Nghệ nhân sẽ kiểm tra kích cỡ, đóng hộp nhung và liên hệ xác nhận trước khi giao.
            </p>
            <pre>{createdOrder.summary}</pre>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn--gold" onClick={copySummary}>
                Sao chép mã đơn
              </button>
              <a
                href={createdOrder.lookup_url || `/tra-cuu?code=${createdOrder.code}`}
                className="btn btn--line"
                style={{ borderColor: 'rgba(44,22,32,0.32)', color: 'var(--ink-dark)' }}
              >
                Tra cứu trạng thái
              </a>
              <a
                href={createdOrder.zalo}
                target="_blank"
                rel="noreferrer"
                className="btn btn--line"
                style={{ borderColor: 'rgba(44,22,32,0.32)', color: 'var(--ink-dark)' }}
              >
                Nhắn Zalo tiệm
              </a>
            </div>
          </div>
        ) : (
          <>
            {mode === 'jewelry' && draft?.variants?.length > 0 && (
              <div className="order__grp">
                <span className="order__lbl">Chọn kích cỡ / chiều dài</span>
                <div className="chips">
                  {draft.variants.map((v) => {
                    const stockLeft = draft.stock?.[v] ?? 12;
                    return (
                      <button
                        key={v}
                        type="button"
                        disabled={stockLeft <= 0}
                        className={`chip ${variant === v ? 'is-active' : ''}`}
                        onClick={() => setVariant(v)}
                      >
                        {v} {stockLeft <= 0 ? '(Hết)' : `(còn ${stockLeft})`}
                      </button>
                    );
                  })}
                </div>
                <div className="order__qtyline">
                  <span>Số lượng</span>
                  <div className="order__bagqty">
                    <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                      −
                    </button>
                    <b>{qty}</b>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(10, maxStockForVariant, q + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="order__grp">
              <span className="order__lbl">Đóng gói &amp; Quà tặng kèm</span>
              <div className="chips">
                {safeAddons.map((ad) => {
                  const active = selectedAddons.includes(ad.id);
                  return (
                    <button
                      key={ad.id}
                      type="button"
                      className={`chip ${active ? 'is-active' : ''}`}
                      onClick={() => toggleAddon(ad.id)}
                    >
                      + {ad.name} ({formatVND(ad.price)})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="order__grp">
              <span className="order__lbl">Ngày &amp; khung giờ giao</span>
              <div className="seg seg--days">
                {days.map((d, i) => (
                  <button
                    key={d.offset}
                    type="button"
                    className={`seg__btn ${i === dayIdx ? 'is-active' : ''}`}
                    onClick={() => setDayIdx(i)}
                  >
                    <b>{d.label}</b>
                    <small>{d.sub}</small>
                  </button>
                ))}
              </div>
              <div className="chips" style={{ marginTop: '0.35rem' }}>
                {slots.map((sl, i) => (
                  <button
                    key={sl}
                    type="button"
                    className={`chip ${i === slotIdx ? 'is-active' : ''}`}
                    onClick={() => setSlotIdx(i)}
                  >
                    {sl}
                  </button>
                ))}
              </div>
              <p className="order__note">
                Đặt trước {shop.same_day_cutoff ?? 18}:00 để giao hỏa tốc 2 giờ · Nội thành {shop.city || 'Hà Nội'} &amp; chuyển phát bảo hiểm toàn quốc
              </p>
            </div>

            <div className="order__grp">
              <label className="order__lbl" htmlFor="odMsg">
                Lời nhắn viết tay trên thiệp
              </label>
              <textarea
                id="odMsg"
                className="order__textarea"
                maxLength={200}
                rows={2}
                value={cardMsg}
                onChange={(e) => setCardMsg(e.target.value)}
                placeholder="Viết đôi dòng thương mến đính kèm hộp nhung…"
              />
            </div>

            <div className="order__grp">
              <span className="order__lbl">Thông tin người nhận</span>
              <div className="order__fields">
                <input
                  type="text"
                  className="order__input"
                  placeholder="Họ tên người nhận *"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
                <input
                  type="tel"
                  className="order__input"
                  placeholder="Số điện thoại (VD: 0904686289) *"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
                <input
                  type="text"
                  className="order__input order__input--full"
                  placeholder="Địa chỉ nhận trang sức chi tiết *"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            {errorMsg && <p className="order__err">{errorMsg}</p>}

            <footer className="order__foot">
              <div>
                <small>Tổng thanh toán</small>
                <b id="odTotal">{formatVND(grandTotal)}</b>
              </div>
              <button
                className="btn btn--gold"
                id="odSend"
                type="submit"
                disabled={submitting || (mode === 'bag' && bag.length === 0)}
              >
                {submitting ? 'Đang tạo đơn…' : 'Xác nhận đặt trang sức'}
              </button>
            </footer>
          </>
        )}
      </form>
    </aside>
  );
});

export default OrderDrawer;

