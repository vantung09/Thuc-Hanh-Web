import React, { forwardRef, useImperativeHandle, useMemo, useState } from 'react';
import { formatVND } from '../utils/format';

const CHAIN_SLOTS_T = [
  0.5,
  0.39,
  0.61,
  0.285,
  0.715,
  0.19,
  0.81,
  0.445,
  0.555,
  0.335,
  0.665,
  0.235,
  0.765,
  0.145,
  0.855,
  0.472,
  0.528,
  0.362,
  0.638,
  0.26,
];

function evalQuadBezier(t, p0, p1, p2) {
  const mt = 1 - t;
  const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
  const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
  const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  const tangentDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, tangentDeg };
}

const PRESETS = [
  {
    label: 'Sương Sớm Hồ Tây',
    baseSlug: 'day-vang-18k',
    engraving: 'Ánh Lụa',
    recipe: [
      ['c01-baroque-drop', 1],
      ['c02-blush-pearl', 2],
      ['c11-sun-bead', 2],
      ['c12-seed-pearl', 2],
    ],
  },
  {
    label: 'Đêm Nhung Ánh Sao',
    baseSlug: 'lac-anh-kim',
    engraving: 'Forever',
    recipe: [
      ['c04-crescent-gold', 1],
      ['c05-north-star', 2],
      ['c06-moonstone', 2],
      ['c11-sun-bead', 2],
    ],
  },
  {
    label: 'Khúc Nhạc Hồng Phấn',
    baseSlug: 'day-vang-18k',
    engraving: 'Thương',
    recipe: [
      ['c08-rose-quartz', 1],
      ['c03-keshi-petal', 2],
      ['c10-silk-bow', 2],
      ['c12-seed-pearl', 2],
    ],
  },
];

const BuilderSection = forwardRef(function BuilderSection(
  { charms = [], bases = [], onOrderCustom, onAddCustomToBag, onPetalBurst },
  ref
) {
  const [picked, setPicked] = useState([]);
  const [baseIdx, setBaseIdx] = useState(0);
  const [engraving, setEngraving] = useState('');
  const [boxed, setBoxed] = useState(false);

  const activeBase = bases[baseIdx] || bases[0];

  const addCharm = (charm) => {
    if (!charm || picked.length >= 20) return;
    setBoxed(false);
    setPicked((prev) => [
      ...prev,
      {
        uid: `${charm.slug}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        charm,
      },
    ]);
    onPetalBurst?.(6);
  };

  const removeOneCharm = (charmId) => {
    setBoxed(false);
    setPicked((prev) => {
      const revIdx = [...prev].reverse().findIndex((p) => p.charm.id === charmId);
      if (revIdx === -1) return prev;
      const realIdx = prev.length - 1 - revIdx;
      return prev.filter((_, i) => i !== realIdx);
    });
  };

  const resetBuilder = () => {
    setPicked([]);
    setEngraving('');
    setBoxed(false);
  };

  const finishInBox = () => {
    if (!picked.length) return;
    setBoxed(true);
    onPetalBurst?.(18);
  };

  const applyPreset = (preset) => {
    const bySlug = new Map(charms.map((c) => [c.slug, c]));
    const next = [];
    preset.recipe.forEach(([slug, count]) => {
      const charm = bySlug.get(slug);
      if (!charm) return;
      for (let k = 0; k < count; k += 1) {
        next.push({
          uid: `${slug}-${Date.now()}-${next.length}-${Math.random().toString(36).slice(2, 5)}`,
          charm,
        });
      }
    });
    if (!next.length) return;
    const bIdx = bases.findIndex((b) => b.slug === preset.baseSlug);
    if (bIdx >= 0) setBaseIdx(bIdx);
    setEngraving(preset.engraving || '');
    setPicked(next);
    setBoxed(true);
    onPetalBurst?.(16);
  };

  useImperativeHandle(ref, () => ({
    reset: resetBuilder,
    addByIndex(i) {
      if (charms[i]) addCharm(charms[i]);
    },
    setBaseIndex(i) {
      if (bases[i]) setBaseIdx(i);
    },
    setEngravingText(txt) {
      setEngraving(txt);
    },
    wrap: finishInBox,
  }));

  const summaryRows = useMemo(() => {
    const map = new Map();
    for (const { charm } of picked) {
      const cur = map.get(charm.id) || { charm, qty: 0 };
      cur.qty += 1;
      map.set(charm.id, cur);
    }
    return Array.from(map.values());
  }, [picked]);

  const countByCharmId = useMemo(() => {
    const obj = {};
    for (const r of summaryRows) {
      obj[r.charm.id] = r.qty;
    }
    return obj;
  }, [summaryRows]);

  const charmsSubtotal = useMemo(
    () => summaryRows.reduce((sum, r) => sum + r.charm.price * r.qty, 0),
    [summaryRows]
  );

  const total = picked.length ? (activeBase?.price || 0) + charmsSubtotal : 0;

  // Arrange centerpiece/big charms near vertex (t=0.5) and spacers outward symmetrically
  const arrangedCharms = useMemo(() => {
    const p0 = { x: 108, y: 104 };
    const p1 = { x: 220, y: 448 };
    const p2 = { x: 332, y: 104 };

    const prioritized = [...picked].sort((a, b) => {
      const score = (c) => (c.big ? 3 : c.filler ? 1 : 2);
      return score(b.charm) - score(a.charm);
    });

    return prioritized.map((entry, idx) => {
      const t = CHAIN_SLOTS_T[idx % CHAIN_SLOTS_T.length];
      const pt = evalQuadBezier(t, p0, p1, p2);
      // Subtle natural drape rotation toward the curve while keeping gravity pull downward
      const rotDeg = -pt.tangentDeg * 0.24;
      const scale = entry.charm.big ? 1.08 : entry.charm.filler ? 0.76 : 0.94;
      const z = entry.charm.big ? 24 : entry.charm.filler ? 14 : 20 - (idx % 4);
      const yOffset = entry.charm.filler ? -16 : -6;
      return {
        ...entry,
        xPct: (pt.x / 440) * 100,
        yPct: ((pt.y + yOffset) / 480) * 100,
        rotDeg,
        scale,
        z,
      };
    });
  }, [picked]);

  const buildCustomSpec = () => ({
    type: 'custom',
    title: `Chế tác riêng · ${activeBase?.name || 'Dây chuyền'}`,
    material: [
      ...summaryRows.map((r) => `${r.qty}× ${r.charm.name}`),
      engraving.trim() ? `Khắc “${engraving.trim()}”` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    image_url: picked[0]?.charm?.image || '/images/giot-suong.jpg',
    price: total,
    base: activeBase,
    engraving: engraving.trim(),
    charms: summaryRows.map((r) => ({
      id: r.charm.id,
      name: r.charm.name,
      price: r.charm.price,
      qty: r.qty,
    })),
  });

  const handleOrderCustom = () => {
    if (!picked.length) return;
    onOrderCustom?.(buildCustomSpec());
  };

  return (
    <section className="build" id="build">
      <div className="build__col build__left">
        <p className="eyebrow">Xưởng thiết kế trang sức</p>
        <h2 className="h2">
          Bạn chọn ngọc,
          <br />
          <em>xưởng chế tác riêng.</em>
        </h2>

        <div className="chips" style={{ marginTop: '1rem' }}>
          {PRESETS.map((pr) => (
            <button
              key={pr.label}
              type="button"
              className="chip"
              onClick={() => applyPreset(pr)}
            >
              ✦ {pr.label}
            </button>
          ))}
        </div>

        <ul className="build__palette" id="bPalette">
          {charms.map((charm) => {
            const qty = countByCharmId[charm.id] || 0;
            return (
              <li key={charm.slug}>
                <button
                  type="button"
                  className="stem-card"
                  onClick={() => addCharm(charm)}
                >
                  <span className="stem-card__thumb">
                    <img src={charm.image} alt={charm.name} loading="lazy" />
                  </span>
                  <span className="stem-card__info">
                    <span className="stem-card__name">{charm.name}</span>
                    <span className="stem-card__price">{formatVND(charm.price)}</span>
                  </span>
                  {qty > 0 && <span className="stem-card__qty">{qty}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="build__stage" id="bStage">
        <div className={`bq ${boxed ? 'is-wrapped' : ''}`} id="bq">
          {activeBase?.box_back && (
            <img className="bq__back" src={activeBase.box_back} alt="" aria-hidden="true" />
          )}

          {/* Sculpted necklace / bracelet chain arc */}
          <svg className="bq__chain" viewBox="0 0 440 480" aria-hidden="true">
            <defs>
              <linearGradient id="chainMetal" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={activeBase?.chain_glow || '#f7e5c2'} />
                <stop offset="50%" stopColor={activeBase?.chain_color || '#d8ae6e'} />
                <stop offset="100%" stopColor="#8d6129" />
              </linearGradient>
            </defs>

            {/* Upper clasp drape */}
            <path
              d="M 108 104 Q 220 56 332 104"
              fill="none"
              stroke="url(#chainMetal)"
              strokeWidth="1.7"
              strokeDasharray="3.5 2.5"
              opacity="0.72"
            />
            <circle cx="220" cy="80" r="5.5" fill="url(#chainMetal)" />

            {/* Lower catenary chain */}
            <path
              d="M 108 104 Q 220 448 332 104"
              fill="none"
              stroke="url(#chainMetal)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M 108 104 Q 220 448 332 104"
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.9"
              strokeDasharray="3 5"
              opacity="0.65"
            />
          </svg>

          {/* Optional live engraved silver/gold tag at top clasp */}
          {engraving.trim() !== '' && (
            <div className="bq__engrave-tag" aria-label={`Thẻ khắc ${engraving}`}>
              <span>{engraving.trim()}</span>
            </div>
          )}

          {/* Symmetrically arranged charms & baroque pearls along the chain */}
          <div className="bq__charms">
            {arrangedCharms.map((entry) => (
              <div
                key={entry.uid}
                className="bq__charm"
                style={{
                  left: `${entry.xPct.toFixed(2)}%`,
                  top: `${entry.yPct.toFixed(2)}%`,
                  zIndex: entry.z,
                  transform: `translate(-50%, -6px) rotate(${entry.rotDeg.toFixed(1)}deg) scale(${entry.scale})`,
                }}
              >
                <img src={entry.charm.image} alt={entry.charm.name} />
              </div>
            ))}
          </div>

          {activeBase?.box_front && (
            <img className="bq__front" src={activeBase.box_front} alt="" aria-hidden="true" />
          )}
        </div>

        <p className="build__empty">
          {picked.length === 0
            ? 'Chạm vào từng viên ngọc hoặc charm bên trái để phối lên dây (tối đa 20 hạt)'
            : boxed
              ? `Đã đặt vào ${activeBase?.sub?.toLowerCase() || 'hộp nhung lụa'} · sẵn sàng gửi tặng`
              : `${picked.length} viên ngọc & charm trên dây · bấm “Đặt vào hộp nhung” để hoàn thiện`}
        </p>
      </div>

      <aside className="build__col build__side">
        <p className="order__lbl">Nền dây &amp; Hộp nhung</p>
        <div className="wrapsw">
          {bases.map((b, idx) => (
            <button
              key={b.slug}
              type="button"
              className={`wrapsw__btn ${idx === baseIdx ? 'is-active' : ''}`}
              onClick={() => {
                setBaseIdx(idx);
                setBoxed(false);
              }}
            >
              <span
                className="wrapsw__dot"
                style={{
                  background: `linear-gradient(135deg, ${b.swatch} 0%, ${b.swatch_dark} 100%)`,
                }}
              />
              <span>{b.name}</span>
              <small style={{ fontSize: '0.66rem', opacity: 0.72 }}>{formatVND(b.price)}</small>
            </button>
          ))}
        </div>

        <div className="build__engrave">
          <label className="order__lbl" htmlFor="bEngrave">
            Khắc chữ lên thẻ kim hoàn (miễn phí)
          </label>
          <input
            id="bEngrave"
            type="text"
            maxLength={18}
            className="order__input"
            value={engraving}
            onChange={(e) => setEngraving(e.target.value)}
            placeholder="VD: Minh Khuê · 20/10"
          />
        </div>

        <p className="order__lbl" style={{ marginTop: '1rem' }}>
          Thiết kế của bạn ·{' '}
          <span id="bCount">
            {picked.length ? `${picked.length} hạt` : 'Chưa chọn charm'}
          </span>
        </p>

        {summaryRows.length === 0 ? (
          <p style={{ fontSize: '0.83rem', color: 'var(--ink-muted)', margin: '0 0 1.2rem' }}>
            Chọn viên ngọc chủ đạo và các hạt vàng đệm bên cột trái để tạo mẫu trang sức độc bản.
          </p>
        ) : (
          <ul className="build__list">
            {summaryRows.map(({ charm, qty }) => (
              <li key={charm.id} className="build__row">
                <span>
                  <b>{qty}×</b> {charm.name}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <small>{formatVND(charm.price * qty)}</small>
                  <button
                    type="button"
                    aria-label={`Bớt 1 ${charm.name}`}
                    onClick={() => removeOneCharm(charm.id)}
                  >
                    −
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="build__total">
          <small>Tạm tính (gồm dây nền &amp; hộp nhung)</small>
          <b id="bTotal">{picked.length ? formatVND(total) : '—'}</b>
        </p>

        <p className="build__note">
          {picked.length > 0 && picked.length < 3
            ? 'Gợi ý: thêm 2–4 hạt vàng gợn nắng hoặc ngọc tấm hai bên để dây cân xứng hơn.'
            : picked.length >= 3
              ? 'Bố cục đối xứng hài hòa — nghệ nhân Lụa Atelier sẽ cân chỉnh từng mắt khóa.'
              : ''}
        </p>

        <div className="build__actions">
          {!boxed ? (
            <button
              className="btn btn--gold"
              type="button"
              id="bWrap"
              disabled={picked.length === 0}
              onClick={finishInBox}
            >
              Đặt vào hộp nhung
            </button>
          ) : (
            <>
              <button
                className="btn btn--gold"
                type="button"
                id="bOrder"
                onClick={handleOrderCustom}
              >
                Đặt nhanh thiết kế này
              </button>
              {onAddCustomToBag && (
                <button
                  className="btn btn--line"
                  type="button"
                  onClick={() => onAddCustomToBag(buildCustomSpec())}
                >
                  + Thêm vào giỏ trang sức
                </button>
              )}
            </>
          )}
          <button
            className="btn btn--line"
            type="button"
            id="bReset"
            onClick={resetBuilder}
          >
            Làm lại từ đầu
          </button>
        </div>
      </aside>
    </section>
  );
});

export default BuilderSection;

