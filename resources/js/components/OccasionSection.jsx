import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { formatVND } from '../utils/format';

gsap.registerPlugin(ScrollTrigger);

export default function OccasionSection({ occasions = [], onOrder, stRef, onJump, onThemeChange }) {
  const safeOccasions = Array.isArray(occasions) ? occasions : [];
  const sectionRef = useRef(null);
  const [occIdx, setOccIdx] = useState(0);
  const [setIdx, setSetIdx] = useState(0);
  const [ringPulse, setRingPulse] = useState(false);

  const count = safeOccasions.length;

  useLayoutEffect(() => {
    if (!count || !sectionRef.current) return undefined;
    const isDesktop = window.innerWidth > 1040;
    if (!isDesktop) return undefined;

    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top top',
      end: () => `+=${count * 520}`,
      pin: true,
      scrub: 0.5,
      onUpdate: (self) => {
        const nextIdx = Math.min(count - 1, Math.floor(self.progress * count));
        setOccIdx((prev) => {
          if (prev !== nextIdx) {
            setSetIdx(0);
            setRingPulse((p) => !p);
            return nextIdx;
          }
          return prev;
        });
      },
    });
    if (stRef) stRef.current = st;

    return () => {
      if (stRef && stRef.current === st) stRef.current = null;
      st.kill();
    };
  }, [count, stRef]);

  const occ = safeOccasions[occIdx] || safeOccasions[0];
  useEffect(() => {
    if (occ && onThemeChange) {
      onThemeChange(occ);
    }
  }, [occ, onThemeChange]);

  if (!occ) return null;
  const activeSet = occ.sets?.[setIdx] || occ.sets?.[0];

  const selectOccasion = (i) => {
    if (stRef?.current && onJump && window.innerWidth > 1040) {
      const st = stRef.current;
      const y = st.start + ((i + 0.45) / count) * (st.end - st.start);
      onJump(y);
    } else {
      setOccIdx(i);
      setSetIdx(0);
    }
  };

  return (
    <div className="pin-host">
      <section className="occ" id="occasion" ref={sectionRef}>
        <div
          className="occ__stage"
          style={{
            backgroundColor: occ.bg,
            color: occ.ink,
          }}
        >
          <svg className="occ__ring" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <circle cx="500" cy="500" r={ringPulse ? 290 : 255} />
            <circle cx="500" cy="500" r={ringPulse ? 430 : 395} />
          </svg>

          <h2 className="occ__word" aria-hidden="true">
            {occ.name}
          </h2>

          <div className="occ__copy">
            <p className="eyebrow" style={{ color: occ.accent }}>
              Chọn trang sức theo dịp
            </p>
            {occ.tag && <span className="occ__tag">{occ.tag}</span>}
            <h3 className="occ__title">{occ.name}</h3>
            <p className="occ__line">{occ.line}</p>

            {activeSet && (
              <>
                <p className="occ__meta">
                  {activeSet.category} · {activeSet.name}
                </p>
                <p className="occ__flowers">{activeSet.material}</p>
                <div className="occ__buy">
                  <span className="occ__price">{formatVND(activeSet.price)}</span>
                  <button
                    type="button"
                    className="btn btn--line"
                    style={{ borderColor: occ.accent }}
                    onClick={() => onOrder(activeSet)}
                  >
                    Đặt mẫu này
                  </button>
                </div>
              </>
            )}
          </div>

          <div
            className="occ__bouquet"
            data-cursor="view"
            onClick={() => activeSet && onOrder(activeSet)}
          >
            {activeSet && (
              <div className="occ__cameo">
                <img key={activeSet.slug} src={activeSet.image_url} alt={activeSet.name} />
              </div>
            )}
          </div>

          <div className="occ__sets">
            <p className="occ__setslbl">
              {occ.sets?.length || 0} tuyệt tác gợi ý cho dịp {occ.name}
            </p>
            <ul>
              {(occ.sets || []).map((b, idx) => (
                <li key={b.slug}>
                  <button
                    type="button"
                    className={`occ__setbtn ${idx === setIdx ? 'is-active' : ''}`}
                    onClick={() => setSetIdx(idx)}
                  >
                    <img src={b.image_url} alt={b.name} loading="lazy" />
                    <span>{b.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <ul className="occ__tabs" role="tablist" aria-label="Các dịp tặng trang sức">
            {safeOccasions.map((item, i) => (
              <li key={item.slug}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={i === occIdx}
                  className={`occ__tab ${i === occIdx ? 'is-active' : ''}`}
                  style={i === occIdx ? { backgroundColor: occ.ink, color: occ.bg } : undefined}
                  onClick={() => selectOccasion(i)}
                >
                  <span>{item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

