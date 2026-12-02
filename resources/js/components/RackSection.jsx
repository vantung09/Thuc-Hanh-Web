import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { formatVND } from '../utils/format';

gsap.registerPlugin(ScrollTrigger);

export default function RackSection({ rack = [], onOrder, onAddToBag, stRef, onJump }) {
  const safeRack = Array.isArray(rack) ? rack : [];
  const sectionRef = useRef(null);
  const itemElsRef = useRef([]);
  const bodyElsRef = useRef([]);
  const cordElsRef = useRef([]);

  const progressRef = useRef(0);
  const targetRef = useRef(0);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const selectedRef = useRef(0);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardVisible, setCardVisible] = useState(true);

  const physRef = useRef([]);
  const count = safeRack.length;

  useEffect(() => {
    physRef.current = safeRack.map((_, i) => ({
      angle: 0,
      vel: 0,
      stepLerp: i === 0 ? 1 : 0,
    }));
  }, [safeRack]);

  useEffect(() => {
    selectedRef.current = selectedIdx;
    if (selectedIdx !== null) {
      setCardVisible(false);
      const t = setTimeout(() => {
        setCardIdx(selectedIdx);
        setCardVisible(true);
      }, 160);
      return () => clearTimeout(t);
    }
    setCardVisible(false);
    return undefined;
  }, [selectedIdx]);

  useLayoutEffect(() => {
    if (!count || !sectionRef.current) return undefined;

    let lastRounded = 0;
    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top top',
      end: () => `+=${Math.max(2400, count * 380)}`,
      pin: true,
      scrub: 0.65,
      onUpdate: (self) => {
        const idxFloat = self.progress * Math.max(0, count - 1);
        targetRef.current = idxFloat;
        const rounded = Math.round(idxFloat);
        if (rounded !== lastRounded && Math.abs(self.getVelocity()) > 40) {
          lastRounded = rounded;
          setSelectedIdx(rounded);
        }
      },
    });
    if (stRef) stRef.current = st;

    return () => {
      if (stRef && stRef.current === st) stRef.current = null;
      st.kill();
    };
  }, [count, stRef]);

  useEffect(() => {
    if (!count) return undefined;

    let lastMouseX = null;
    let lastMouseTime = performance.now();

    const onPointerMove = (e) => {
      const now = performance.now();
      const dt = Math.max(8, now - lastMouseTime);
      if (lastMouseX !== null) {
        const vx = (e.clientX - lastMouseX) / dt;
        if (Math.abs(vx) > 0.04) {
          itemElsRef.current.forEach((el, i) => {
            if (!el || selectedRef.current === i) return;
            const rect = el.getBoundingClientRect();
            if (
              e.clientX >= rect.left - 36 &&
              e.clientX <= rect.right + 36 &&
              e.clientY >= rect.top - 20 &&
              e.clientY <= rect.bottom + 20
            ) {
              const phys = physRef.current[i];
              if (phys) {
                const impulse = Math.max(-4.6, Math.min(4.6, -vx * 2.25));
                phys.vel = Math.max(-8.5, Math.min(8.5, phys.vel + impulse));
              }
            }
          });
        }
      }
      lastMouseX = e.clientX;
      lastMouseTime = now;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    const startT = performance.now();

    const tick = (now) => {
      const t = (now - startT) * 0.001;
      progressRef.current += (targetRef.current - progressRef.current) * 0.095;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const slotW = Math.max(178, Math.min(262, vw * 0.175));
      const activeSel = selectedRef.current;
      const anySelected = activeSel !== null;

      for (let i = 0; i < count; i += 1) {
        const el = itemElsRef.current[i];
        const bodyEl = bodyElsRef.current[i];
        const cordEl = cordElsRef.current[i];
        const phys = physRef.current[i];
        if (!el || !bodyEl || !phys) continue;

        const isSel = activeSel === i;
        const targetStep = isSel ? 1 : 0;
        phys.stepLerp += (targetStep - phys.stepLerp) * 0.095;
        const rawS = Math.max(0, Math.min(1, phys.stepLerp));
        const s = rawS * rawS * (3 - 2 * rawS);

        const ambientSway = Math.sin(t * 1.25 + i * 1.1) * 0.85;
        const springForce = -0.046 * (phys.angle - ambientSway);
        phys.vel = (phys.vel + springForce) * 0.942;
        phys.angle += phys.vel;

        const swingDeg = phys.angle * (1 - s * 0.92);
        const delta = i - progressRef.current;
        const rackX = delta * slotW;
        const rackY = Math.min(16, Math.abs(delta) * 3.0);

        const x = rackX * (1 - s);
        const y = rackY * (1 - s) + s * Math.min(44, vh * 0.048);
        const scale = (1 - Math.min(0.12, Math.abs(delta) * 0.025)) * (1 - s) + s * 1.32;
        const rotY = (1 - s) * Math.max(-14, Math.min(14, delta * -4.2));

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${swingDeg.toFixed(2)}deg)`;
        el.style.zIndex = isSel || rawS > 0.25 ? 35 : Math.max(1, 20 - Math.round(Math.abs(delta) * 3));

        bodyEl.style.transform = `perspective(900px) scale(${scale.toFixed(3)}) rotateY(${rotY.toFixed(2)}deg)`;

        if (anySelected && !isSel) {
          const blurPx = (3.4 * (1 - s)).toFixed(1);
          const distFade = Math.max(0.2, 0.65 - Math.abs(delta) * 0.08);
          bodyEl.style.filter = `blur(${blurPx}px) brightness(0.64)`;
          bodyEl.style.opacity = `${distFade.toFixed(2)}`;
        } else {
          const rackOpacity = Math.max(0.24, 1 - Math.abs(delta) * 0.14);
          bodyEl.style.filter =
            s > 0.35
              ? 'drop-shadow(0 30px 46px rgba(0, 0, 0, 0.72))'
              : 'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.48))';
          bodyEl.style.opacity = `${(rackOpacity * (1 - s) + s).toFixed(2)}`;
        }

        if (cordEl) {
          cordEl.style.opacity = `${Math.max(0.18, 1 - s * 0.85).toFixed(2)}`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [count]);

  if (!count) return null;

  const centerScrollOn = (idx) => {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    targetRef.current = clamped;
    if (stRef?.current && onJump) {
      const st = stRef.current;
      const y = st.start + (clamped / Math.max(1, count - 1)) * (st.end - st.start);
      onJump(y);
    }
  };

  const handlePieceClick = (e, idx) => {
    e.stopPropagation();
    if (selectedIdx === idx) {
      const phys = physRef.current[idx];
      if (phys) {
        const dir = idx % 2 === 0 ? -1 : 1;
        phys.vel += dir * 4.2;
      }
      setSelectedIdx(null);
    } else {
      if (selectedIdx !== null && physRef.current[selectedIdx]) {
        const dir = idx > selectedIdx ? -1 : 1;
        physRef.current[selectedIdx].vel += dir * 3.2;
      }
      setSelectedIdx(idx);
      centerScrollOn(idx);
    }
  };

  const handleStageClick = () => {
    if (selectedIdx !== null) {
      const phys = physRef.current[selectedIdx];
      if (phys) phys.vel -= 3.6;
      setSelectedIdx(null);
    }
  };

  const stepRelative = (dir) => {
    const base = selectedIdx !== null ? selectedIdx : Math.round(targetRef.current);
    const next = Math.max(0, Math.min(count - 1, base + dir));
    setSelectedIdx(next);
    centerScrollOn(next);
  };

  const displayed = safeRack[cardIdx] || safeRack[0];

  return (
    <div className="pin-host">
      <section className="rack" id="rack" ref={sectionRef}>
        <div className="rack__stage" onClick={handleStageClick}>
          <div className="rack__wall" />
          <div className="rack__rail" aria-hidden="true" />

          <div className="rack__hangers">
            {safeRack.map((item, i) => (
              <div
                key={item.slug}
                className={`rack__hanger ${selectedIdx === i ? 'is-selected' : ''}`}
                ref={(el) => {
                  itemElsRef.current[i] = el;
                }}
                data-cursor="view"
                onClick={(e) => handlePieceClick(e, i)}
                role="button"
                tabIndex={0}
                aria-label={`Xem tuyệt tác ${item.name}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePieceClick(e, i);
                  }
                }}
              >
                <span
                  className="rack__cord"
                  ref={(el) => {
                    cordElsRef.current[i] = el;
                  }}
                  aria-hidden="true"
                >
                  <i className="rack__clip" />
                </span>

                <div
                  className="rack__plaque"
                  ref={(el) => {
                    bodyElsRef.current[i] = el;
                  }}
                >
                  <span className="rack__bail" aria-hidden="true" />
                  <div className="rack__plaque-frame">
                    <img src={item.image_url} alt={`${item.category} ${item.name}`} draggable={false} />
                    <span className="rack__plaque-cat">{item.category}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rack__head">
            <p className="eyebrow">Bộ sưu tập Ánh Lụa · Giá treo đồng</p>
            <h2 className="h2">
              Chạm ánh ngọc,
              <br />
              <em>trang sức bước ra.</em>
            </h2>
            <p className="rack__hint">
              <span className="rack__hintline" />
              Rê chuột để dây đung đưa · Cuộn để ngắm mẫu kế tiếp
            </p>
          </div>

          <article
            className={`rack__card ${cardVisible && selectedIdx !== null ? 'is-visible' : 'is-hidden'}`}
            id="rackCard"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="rack__idx">
              <b>{String(cardIdx + 1).padStart(2, '0')}</b> /{' '}
              <span>{String(count).padStart(2, '0')}</span>
              <em className="rack__catpill">{displayed.category}</em>
            </p>
            <h3 className="rack__name">{displayed.name}</h3>
            <p className="rack__flowers">{displayed.material}</p>
            <p className="rack__price">
              <small>Giá niêm yết</small> {formatVND(displayed.price)}
            </p>
            <div className="rack__nav">
              <button
                className="btn btn--gold rack__orderbtn"
                type="button"
                onClick={() => onOrder(displayed)}
              >
                Đặt nhanh
              </button>
              {onAddToBag && (
                <button
                  className="btn btn--line rack__bagbtn"
                  type="button"
                  onClick={() => onAddToBag(displayed)}
                >
                  + Giỏ
                </button>
              )}
              <button
                className="rack__arrow"
                type="button"
                aria-label="Mẫu trước"
                onClick={() => stepRelative(-1)}
              >
                ←
              </button>
              <button
                className="rack__arrow"
                type="button"
                aria-label="Mẫu tiếp theo"
                onClick={() => stepRelative(1)}
              >
                →
              </button>
            </div>
          </article>

          <div
            className="rack__dots"
            role="tablist"
            aria-label="Danh sách trang sức trên giá treo"
            onClick={(e) => e.stopPropagation()}
          >
            {safeRack.map((b, i) => (
              <button
                key={b.slug}
                type="button"
                role="tab"
                aria-selected={i === selectedIdx}
                aria-label={b.name}
                className={`rack__dot ${i === (selectedIdx ?? Math.round(targetRef.current)) ? 'is-active' : ''}`}
                onClick={() => {
                  setSelectedIdx(i);
                  centerScrollOn(i);
                }}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

