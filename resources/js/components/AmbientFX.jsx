import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';

const SHIMMER_COLORS = [
  { fill: 'rgba(255, 248, 240, 0.92)', glint: 'rgba(255, 255, 255, 0.95)', pearl: true },
  { fill: 'rgba(246, 214, 224, 0.86)', glint: 'rgba(255, 250, 252, 0.9)', pearl: true },
  { fill: 'rgba(235, 208, 163, 0.88)', glint: 'rgba(255, 246, 214, 0.92)', pearl: false },
  { fill: 'rgba(218, 177, 115, 0.82)', glint: 'rgba(255, 238, 198, 0.9)', pearl: false },
];

const AmbientFX = forwardRef(function AmbientFX(_, ref) {
  const cursorRef = useRef(null);
  const glintRef = useRef(null);
  const shimmerRef = useRef(null);
  const particlesRef = useRef([]);

  const spawnParticle = (x, y, vx, vy) => {
    const w = window.innerWidth;
    const palette = SHIMMER_COLORS[Math.floor(Math.random() * SHIMMER_COLORS.length)];
    particlesRef.current.push({
      x: x ?? Math.random() * w,
      y: y ?? -22,
      vx: vx ?? (Math.random() - 0.5) * 1.3,
      vy: vy ?? 1.0 + Math.random() * 1.5,
      r: palette.pearl ? 4.2 + Math.random() * 4.5 : 3.5 + Math.random() * 5.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.05,
      sway: Math.random() * Math.PI * 2,
      palette,
    });
    if (particlesRef.current.length > 85) {
      particlesRef.current.splice(0, particlesRef.current.length - 85);
    }
  };

  useImperativeHandle(ref, () => ({
    burst(count = 14, x = window.innerWidth / 2, y = window.innerHeight / 2) {
      for (let i = 0; i < count; i += 1) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const spd = 2.0 + Math.random() * 4.2;
        spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 2.1);
      }
    },
    rain(count = 2) {
      for (let i = 0; i < count; i += 1) {
        spawnParticle(Math.random() * window.innerWidth, -18);
      }
    },
  }));

  useEffect(() => {
    const cursor = cursorRef.current;
    const gCanvas = glintRef.current;
    const sCanvas = shimmerRef.current;
    if (!gCanvas || !sCanvas) return undefined;

    const gCtx = gCanvas.getContext('2d');
    const sCtx = sCanvas.getContext('2d');
    if (!gCtx || !sCtx) return undefined;

    let rafId = 0;
    let width = (gCanvas.width = sCanvas.width = window.innerWidth);
    let height = (gCanvas.height = sCanvas.height = window.innerHeight);

    const onResize = () => {
      width = gCanvas.width = sCanvas.width = window.innerWidth;
      height = gCanvas.height = sCanvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const motes = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.6,
      vy: -0.14 - Math.random() * 0.28,
      vx: (Math.random() - 0.5) * 0.18,
      phase: Math.random() * Math.PI * 2,
    }));

    let mx = width / 2;
    let my = height / 2;
    let cx = mx;
    let cy = my;

    const onPointerMove = (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (cursor) {
        const interactive = e.target?.closest?.('[data-cursor="view"]');
        cursor.classList.toggle('is-active', Boolean(interactive));
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const tick = () => {
      cx += (mx - cx) * 0.18;
      cy += (my - cy) * 0.18;
      if (cursor) {
        cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      }

      gCtx.clearRect(0, 0, width, height);
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        m.phase += 0.024;
        if (m.y < -10) m.y = height + 10;
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;
        const alpha = 0.12 + 0.24 * (0.5 + 0.5 * Math.sin(m.phase));
        gCtx.fillStyle = `rgba(235, 208, 163, ${alpha.toFixed(3)})`;
        gCtx.beginPath();
        gCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        gCtx.fill();
      }

      sCtx.clearRect(0, 0, width, height);
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.sway += 0.042;
        p.vy = Math.min(3.2, p.vy + 0.042);
        p.vx *= 0.99;
        p.x += p.vx + Math.sin(p.sway) * 0.6;
        p.y += p.vy;
        p.rot += p.vrot;

        if (p.y > height + 30) {
          list.splice(i, 1);
          continue;
        }

        sCtx.save();
        sCtx.translate(p.x, p.y);
        if (p.palette.pearl) {
          sCtx.fillStyle = p.palette.fill;
          sCtx.beginPath();
          sCtx.ellipse(0, 0, p.r * 0.9, p.r * 1.08, p.rot * 0.3, 0, Math.PI * 2);
          sCtx.fill();
          sCtx.fillStyle = p.palette.glint;
          sCtx.beginPath();
          sCtx.arc(-p.r * 0.28, -p.r * 0.3, p.r * 0.28, 0, Math.PI * 2);
          sCtx.fill();
        } else {
          sCtx.rotate(p.rot);
          sCtx.scale(1, 0.65 + 0.32 * Math.sin(p.sway));
          sCtx.fillStyle = p.palette.fill;
          sCtx.beginPath();
          sCtx.moveTo(0, -p.r);
          sCtx.lineTo(p.r * 0.68, 0);
          sCtx.lineTo(0, p.r);
          sCtx.lineTo(-p.r * 0.68, 0);
          sCtx.closePath();
          sCtx.fill();
        }
        sCtx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <>
      <div className="cursor" ref={cursorRef} aria-hidden="true">
        <span className="cursor__label">Xem</span>
      </div>
      <canvas className="glints" ref={glintRef} aria-hidden="true" />
      <canvas className="petalfx" ref={shimmerRef} aria-hidden="true" />
      <div className="letterbox" aria-hidden="true">
        <i />
        <i />
      </div>
    </>
  );
});

export default AmbientFX;

