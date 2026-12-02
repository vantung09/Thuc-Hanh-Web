import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function parseTimeMinutes(str) {
  const [h, m] = str.split(':').map(Number);
  return h * 60 + (m || 0);
}

function formatMinutes(total) {
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}

export default function AtelierSection({ steps = [] }) {
  const safeSteps = Array.isArray(steps) ? steps : [];
  const sectionRef = useRef(null);
  const bodyRef = useRef(null);
  const svgRef = useRef(null);
  const pathRef = useRef(null);
  const glowRef = useRef(null);
  const pearlRef = useRef(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const svg = svgRef.current;
    const path = pathRef.current;
    const glow = glowRef.current;
    const pearl = pearlRef.current;
    if (!body || !svg || !path || !glow || !pearl || !safeSteps.length) return undefined;

    let totalLen = 1;
    const buildThread = () => {
      const h = body.offsetHeight;
      svg.setAttribute('viewBox', `0 0 120 ${h}`);
      const q1 = h * 0.25;
      const q2 = h * 0.5;
      const q3 = h * 0.75;
      const d = `M 60 0 C 110 ${q1 * 0.5}, 10 ${q1}, 60 ${q2} C 110 ${q3}, 15 ${h * 0.88}, 60 ${h}`;
      path.setAttribute('d', d);
      glow.setAttribute('d', d);
      totalLen = path.getTotalLength() || 1;
      path.style.strokeDasharray = `${totalLen}`;
      glow.style.strokeDasharray = `${totalLen}`;
    };

    buildThread();
    window.addEventListener('resize', buildThread);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: body,
        start: 'top 72%',
        end: 'bottom 65%',
        scrub: 0.45,
        onUpdate: (self) => {
          const drawLen = totalLen * self.progress;
          path.style.strokeDashoffset = `${totalLen - drawLen}`;
          glow.style.strokeDashoffset = `${totalLen - drawLen}`;
          const pt = path.getPointAtLength(drawLen);
          pearl.style.transform = `translate3d(${pt.x - 60}px, ${pt.y}px, 0)`;
        },
      });

      const stepNodes = body.querySelectorAll('.step');
      stepNodes.forEach((node) => {
        gsap.from(node, {
          opacity: 0,
          y: 36,
          duration: 1.05,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: node,
            start: 'top 82%',
          },
        });

        const timeEl = node.querySelector('.step__time');
        if (timeEl) {
          const targetStr = timeEl.getAttribute('data-time') || '8:30';
          const targetMins = parseTimeMinutes(targetStr);
          const state = { mins: Math.max(0, targetMins - 150) };
          gsap.to(state, {
            mins: targetMins,
            duration: 1.3,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: node,
              start: 'top 82%',
            },
            onUpdate: () => {
              timeEl.textContent = formatMinutes(state.mins);
            },
          });
        }
      });
    }, sectionRef);

    return () => {
      window.removeEventListener('resize', buildThread);
      ctx.revert();
    };
  }, [safeSteps]);

  if (!safeSteps.length) return null;

  return (
    <section className="atelier" id="atelier" ref={sectionRef}>
      <div className="atelier__head">
        <p className="eyebrow">Xưởng kim hoàn Lụa Atelier</p>
        <h2 className="h2">
          Một món trang sức
          <br />
          <em>thành hình thế nào.</em>
        </h2>
      </div>

      <div className="atelier__body" ref={bodyRef}>
        <svg className="thread" id="thread" ref={svgRef} preserveAspectRatio="none" aria-hidden="true">
          <path id="threadGlow" ref={glowRef} />
          <path id="threadPath" ref={pathRef} />
        </svg>
        <div className="thread__pearl" id="pearl" ref={pearlRef} aria-hidden="true" />

        <ol className="steps">
          {safeSteps.map((st) => (
            <li className="step" key={st.time}>
              <div className="step__media">
                <img src={st.image} alt={st.title} loading="lazy" />
              </div>
              <div className="step__txt">
                <span className="step__time" data-time={st.time}>
                  {st.time}
                </span>
                <h3>{st.title}</h3>
                <p>{st.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

