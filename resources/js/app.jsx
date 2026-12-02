import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import AmbientFX from './components/AmbientFX';
import RackSection from './components/RackSection';

const PearlSculpture3D = lazy(() => import('./components/PearlSculpture3D'));
import CollectionSection from './components/CollectionSection';
import OccasionSection from './components/OccasionSection';
import BuilderSection from './components/BuilderSection';
import SeasonsSection from './components/SeasonsSection';
import AtelierSection from './components/AtelierSection';
import OrderDrawer from './components/OrderDrawer';

gsap.registerPlugin(ScrollTrigger);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const NAV_ITEMS = [
  { id: 'n1', name: 'Giá treo 3D', href: '#rack' },
  { id: 'n2', name: 'Bộ sưu tập', href: '#collection' },
  { id: 'n3', name: 'Theo dịp', href: '#occasion' },
  { id: 'n4', name: 'Xưởng chế tác', href: '#build' },
  { id: 'n5', name: 'Mùa ánh sáng', href: '#seasons' },
  { id: 'n6', name: 'Câu chuyện Lụa', href: '#atelier' },
];

export default function App() {
  const [catalog, setCatalog] = useState(() => window.__LUA_CATALOG__ || null);
  const [bag, setBag] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lua_bag_v2') || '[]');
    } catch {
      return [];
    }
  });
  const [introDone, setIntroDone] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [navLight, setNavLight] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orderDraft, setOrderDraft] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [touring, setTouring] = useState(false);

  const fxRef = useRef(null);
  const lenisRef = useRef(null);
  const rackSTRef = useRef(null);
  const occSTRef = useRef(null);
  const seasonsSTRef = useRef(null);
  const activeOccRef = useRef(null);
  const builderRef = useRef(null);
  const orderRef = useRef(null);
  const finaleWordRef = useRef(null);
  const finaleLitRef = useRef(null);
  const tourIdRef = useRef(0);
  const toastTimerRef = useRef(null);

  const persistBag = useCallback((updater) => {
    setBag((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem('lua_bag_v2', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3600);
  }, []);

  const refreshCatalog = useCallback(() => {
    fetch('/api/catalog', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setCatalog(data);
      })
      .catch(() => {});
  }, []);

  const stopTour = useCallback(() => {
    tourIdRef.current += 1;
    setTouring(false);
    document.body.classList.remove('is-auto');
  }, []);

  const smoothScrollTo = useCallback((target, duration = 1.1) => {
    if (!lenisRef.current) {
      if (typeof target === 'string') {
        const el = document.querySelector(target);
        el?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: typeof target === 'number' ? target : 0, behavior: 'smooth' });
      }
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      lenisRef.current.scrollTo(target, {
        duration,
        force: true,
        onComplete: resolve,
      });
    });
  }, []);

  const jumpToSection = useCallback(
    (hash) => {
      stopTour();
      const el = document.querySelector(hash);
      if (el) {
        smoothScrollTo(el, 1.1);
      }
    },
    [stopTour, smoothScrollTo]
  );

  const addPieceToBag = useCallback(
    (piece, explicitVariant) => {
      if (!piece) return;
      const chosenVariant =
        explicitVariant ||
        piece.preferredVariant ||
        (piece.variants || []).find((v) => (piece.stock?.[v] ?? 0) > 0) ||
        piece.variants?.[0] ||
        'Tiêu chuẩn';

      const key = `jewelry:${piece.slug}:${chosenVariant}`;
      persistBag((prev) => {
        const idx = prev.findIndex((x) => x.key === key);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: Math.min(10, copy[idx].quantity + 1) };
          return copy;
        }
        return [
          ...prev,
          {
            key,
            kind: 'jewelry',
            slug: piece.slug,
            name: piece.name,
            variant: chosenVariant,
            variantLabel: chosenVariant,
            price: piece.price,
            image_url: piece.image_url || `/images/${piece.image}`,
            quantity: 1,
          },
        ];
      });
      fxRef.current?.burst(10);
      showToast(`Đã thêm ${piece.name} (${chosenVariant}) vào giỏ trang sức.`);
    },
    [persistBag, showToast]
  );

  const addCustomToBag = useCallback(
    (customSpec) => {
      if (!customSpec) return;
      const key = `custom:${Date.now()}`;
      persistBag((prev) => [
        ...prev,
        {
          key,
          kind: 'custom',
          name: customSpec.title,
          variantLabel: customSpec.material,
          price: customSpec.price,
          image_url: customSpec.image_url,
          base: customSpec.base,
          engraving: customSpec.engraving,
          charms: customSpec.charms,
          quantity: 1,
        },
      ]);
      fxRef.current?.burst(16);
      showToast('Đã thêm thiết kế riêng vào giỏ trang sức!');
      setOrderDraft({ type: 'bag' });
      setDrawerOpen(true);
    },
    [persistBag, showToast]
  );

  const updateBagQty = useCallback(
    (key, delta) => {
      persistBag((prev) =>
        prev
          .map((item) =>
            item.key === key ? { ...item, quantity: Math.min(10, item.quantity + delta) } : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    [persistBag]
  );

  const removeBagItem = useCallback(
    (key) => {
      persistBag((prev) => prev.filter((item) => item.key !== key));
    },
    [persistBag]
  );

  const clearBag = useCallback(() => {
    persistBag([]);
  }, [persistBag]);

  const openOrderForPiece = useCallback((piece) => {
    if (!piece) return;
    setOrderDraft({ ...piece, type: 'jewelry' });
    setDrawerOpen(true);
  }, []);

  const openOrderForCustom = useCallback((customSpec) => {
    setOrderDraft(customSpec);
    setDrawerOpen(true);
  }, []);

  const openBagDrawer = useCallback(() => {
    setOrderDraft({ type: 'bag' });
    setDrawerOpen(true);
  }, []);

  useEffect(() => {
    if (!window.__LUA_CATALOG__) {
      refreshCatalog();
    }
    const minTimer = setTimeout(() => {
      setIntroDone(true);
    }, 900);
    return () => clearTimeout(minTimer);
  }, [refreshCatalog]);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.12,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', () => {
      ScrollTrigger.update();
      const y = window.scrollY || 0;
      setNavScrolled(y > 40);

      const buildEl = document.getElementById('build');
      const inBuild =
        buildEl &&
        y >= buildEl.offsetTop - 70 &&
        y < buildEl.offsetTop + buildEl.offsetHeight - 70;

      const seaST = seasonsSTRef.current;
      const inSeasons =
        seaST && y >= seaST.start - 70 && y < seaST.end + window.innerHeight - 70;

      const occST = occSTRef.current;
      const inLightOcc =
        occST &&
        y >= occST.start - 70 &&
        y < occST.end + 60 &&
        activeOccRef.current &&
        !activeOccRef.current.dark;

      setNavLight(Boolean(inBuild || inSeasons || inLightOcc));
    });

    const tickerFn = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (!catalog) return undefined;
    const t = setTimeout(() => {
      ScrollTrigger.refresh();
      if (window.location.hash) {
        const el = document.querySelector(window.location.hash);
        if (el) smoothScrollTo(el, 1.0);
      }
    }, 240);
    return () => clearTimeout(t);
  }, [catalog, smoothScrollTo]);

  useLayoutEffect(() => {
    if (!catalog) return undefined;
    let rainActive = false;

    const onMove = (e) => {
      const word = finaleWordRef.current;
      const lit = finaleLitRef.current;
      if (!word || !lit) return;
      const rect = word.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      lit.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      lit.style.setProperty('--my', `${e.clientY - rect.top}px`);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const st = ScrollTrigger.create({
      trigger: '#contact',
      start: 'top 65%',
      end: 'bottom top',
      onToggle: (self) => {
        rainActive = self.isActive;
      },
    });

    const rainTimer = setInterval(() => {
      if (rainActive) fxRef.current?.rain(1);
    }, 360);

    return () => {
      window.removeEventListener('pointermove', onMove);
      st.kill();
      clearInterval(rainTimer);
    };
  }, [catalog]);

  const startTour = useCallback(async () => {
    if (!catalog) return;
    if (touring) {
      stopTour();
      return;
    }

    const myId = ++tourIdRef.current;
    const alive = () => tourIdRef.current === myId;
    setTouring(true);
    document.body.classList.add('is-auto');

    const abortEvents = ['wheel', 'touchstart', 'keydown'];
    const onUserInterrupt = (e) => {
      if (e.type === 'keydown' && e.key !== 'Escape') return;
      stopTour();
    };
    setTimeout(() => {
      if (alive()) {
        abortEvents.forEach((ev) =>
          window.addEventListener(ev, onUserInterrupt, { once: true, passive: true })
        );
      }
    }, 350);

    try {
      await smoothScrollTo(0, 0.9);
      if (!alive()) return;
      await wait(850);

      if (rackSTRef.current && catalog.rack?.length) {
        const st = rackSTRef.current;
        const pos = (i) =>
          st.start + (i / Math.max(1, catalog.rack.length - 1)) * (st.end - st.start);
        await smoothScrollTo(pos(0), 1.3);
        if (!alive()) return;
        await wait(650);
        await smoothScrollTo(pos(Math.min(4, catalog.rack.length - 1)), 1.5);
        if (!alive()) return;
        await wait(750);

        openOrderForPiece(catalog.rack[4] || catalog.rack[0]);
        await wait(650);
        if (!alive()) return;
        orderRef.current?.toggleAddonIndex(0);
        const sampleMsg = 'Gửi người thương chút ánh ngọc dịu dàng như sương sớm Hà Nội.';
        for (let c = 1; c <= sampleMsg.length; c += 2) {
          if (!alive()) return;
          orderRef.current?.setCardMessage(sampleMsg.slice(0, c));
          await wait(34);
        }
        await wait(900);
        if (!alive()) return;
        setDrawerOpen(false);
        await wait(450);
      }

      if (occSTRef.current && catalog.occasions?.length) {
        const st = occSTRef.current;
        for (const idx of [0, 1, 4]) {
          if (!alive()) return;
          const y = st.start + ((idx + 0.5) / catalog.occasions.length) * (st.end - st.start);
          await smoothScrollTo(y, 1.2);
          await wait(650);
        }
      }

      const buildEl = document.getElementById('build');
      if (buildEl && builderRef.current) {
        builderRef.current.reset();
        await smoothScrollTo(buildEl.offsetTop, 1.3);
        if (!alive()) return;
        await wait(350);
        builderRef.current.setEngravingText('Ánh Lụa');
        for (const cIdx of [0, 1, 1, 10, 10, 11, 11]) {
          if (!alive()) return;
          builderRef.current.addByIndex(cIdx);
          await wait(220);
        }
        await wait(350);
        if (!alive()) return;
        builderRef.current.wrap();
        await wait(1100);
      }

      if (seasonsSTRef.current && alive()) {
        await smoothScrollTo(seasonsSTRef.current.start, 1.2);
        await smoothScrollTo(seasonsSTRef.current.end, 2.5);
      }

      const finEl = document.getElementById('contact');
      if (finEl && alive()) {
        await smoothScrollTo(document.documentElement.scrollHeight - window.innerHeight, 2.2);
      }
    } finally {
      abortEvents.forEach((ev) => window.removeEventListener(ev, onUserInterrupt));
      if (alive()) stopTour();
    }
  }, [catalog, touring, stopTour, smoothScrollTo, openOrderForPiece]);

  const shop = catalog?.shop || {
    name: 'Lụa Atelier',
    tagline: 'Trang sức đương đại',
    city: 'Hà Nội',
    address: 'Số 28 Chân Cầm, Hoàn Kiếm, Hà Nội',
    phone: '0904 686 289',
    hours: '9:00 – 21:00 mỗi ngày',
    same_day_cutoff: 18,
  };

  const voices = Array.isArray(catalog?.voices) ? catalog.voices : [];
  const bagCount = bag.reduce((sum, item) => sum + (item.quantity || 1), 0);

  return (
    <>
      {/* INTRO CURTAIN */}
      <div
        className={`intro ${introDone ? 'is-done' : ''}`}
        id="intro"
        aria-hidden={introDone}
      >
        <div className="intro__wrap">
          <svg className="intro__ring" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="92" />
          </svg>
          <div className="intro__mono">
            <span>L</span>
            <i>&amp;</i>
            <span>A</span>
          </div>
        </div>
        <p className="intro__line">Ngọc trai baroque &amp; Bạc 925 · {shop.city}</p>
      </div>

      {/* CURSOR + AMBIENT SPARKLES + BAROQUE PEARL SHIMMER */}
      <AmbientFX ref={fxRef} />

      {/* ADAPTIVE NAVBAR */}
      <header className={`nav ${navScrolled ? 'is-scrolled' : ''} ${navLight ? 'is-light' : ''}`}>
        <a
          className="nav__brand"
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            jumpToSection('#top');
          }}
        >
          {shop.name}
          <small>{shop.tagline}</small>
        </a>

        <nav className="nav__links" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                jumpToSection(item.href);
              }}
            >
              {item.name}
            </a>
          ))}
          <a href="/tra-cuu">Tra cứu đơn</a>
        </nav>

        <div className="nav__right">
          <a href="/tra-cuu" className="nav__pill nav__lookup-mobile">
            Tra cứu
          </a>
          <button
            type="button"
            className="nav__cta"
            onClick={openBagDrawer}
          >
            Giỏ trang sức {bagCount > 0 ? `(${bagCount})` : ''}
          </button>
        </div>
      </header>

      {/* FLOATING AUTOPLAY TOUR PILL */}
      <button
        className={`autoplay ${touring ? 'is-running' : ''}`}
        id="autoplay"
        type="button"
        onClick={startTour}
      >
        <span className="autoplay__dot" />
        <span>{touring ? 'Đang dạo xưởng · Bấm để dừng' : 'Tự chạy'}</span>
      </button>

      <main>
        {/* 1. CINEMATIC HERO + THREE.JS 3D BAROQUE PEARL SCULPTURE */}
        <section className="hero" id="top">
          <div className="hero__window">
            {catalog?.hero && (
              <img
                className="hero__film"
                src={catalog.hero}
                alt="Bàn kim hoàn Lụa Atelier dưới nắng sớm"
              />
            )}
            <div className="hero__veil" />
            <Suspense fallback={null}>
              <PearlSculpture3D />
            </Suspense>
          </div>

          <div className="hero__copy">
            <p className="eyebrow">
              {shop.tagline} · Chế tác thủ công · {shop.city}
            </p>
            <h1 className="hero__title" aria-label={shop.name}>
              {(shop.name || 'Lụa Atelier').split('').map((ch, idx) => (
                <span key={idx}>{ch === ' ' ? '\u00A0' : ch}</span>
              ))}
            </h1>
            <p className="hero__lead">
              Ngọc trai baroque độc bản, ánh vàng 18K ấm dịu trên nền bạc 925 —
              <br />
              gò tay tại xưởng phố cổ và trao tận nơi chỉ trong hai giờ.
            </p>
            <div className="hero__actions">
              <a
                className="btn btn--gold"
                href="#rack"
                onClick={(e) => {
                  e.preventDefault();
                  jumpToSection('#rack');
                }}
              >
                Dạo giá trưng bày 3D
              </a>
              <a
                className="btn btn--line-cream"
                href="#build"
                onClick={(e) => {
                  e.preventDefault();
                  jumpToSection('#build');
                }}
              >
                Tự thiết kế trang sức
              </a>
              <span className="hero__note">
                Hộp nhung &amp; thiệp viết tay miễn phí · Giao hỏa tốc 2 giờ nội thành {shop.city}
              </span>
            </div>
          </div>

          <div className="hero__scroll">
            <span />
            Cuộn xuống
          </div>
        </section>

        {/* 2. 3D HANGING JEWELRY GALLERY RACK */}
        {catalog?.rack?.length > 0 && (
          <RackSection
            rack={catalog.rack}
            onOrder={openOrderForPiece}
            onAddToBag={addPieceToBag}
            stRef={rackSTRef}
            onJump={(y) => smoothScrollTo(y, 1.1)}
          />
        )}

        {/* 3. CURATED COLLECTION GRID */}
        <CollectionSection
          products={catalog?.rack || []}
          onOrder={openOrderForPiece}
          onAddToBag={addPieceToBag}
        />

        {/* 4. BY OCCASION (GSAP COLOR-MORPHING STAGE) */}
        {catalog?.occasions?.length > 0 && (
          <OccasionSection
            occasions={catalog.occasions}
            onOrder={openOrderForPiece}
            stRef={occSTRef}
            onJump={(y) => smoothScrollTo(y, 1.1)}
            onThemeChange={(occ) => {
              activeOccRef.current = occ;
            }}
          />
        )}

        {/* 5. INTERACTIVE CUSTOM JEWELRY BUILDER */}
        {catalog && (
          <BuilderSection
            ref={builderRef}
            charms={Array.isArray(catalog.charms) ? catalog.charms : []}
            bases={Array.isArray(catalog.bases) ? catalog.bases : []}
            onOrderCustom={openOrderForCustom}
            onAddCustomToBag={addCustomToBag}
            onPetalBurst={(n) => fxRef.current?.burst(n)}
          />
        )}

        {/* 6. SIX SEASONS OF HANOI LIGHT */}
        {catalog?.seasons?.length > 0 && (
          <SeasonsSection
            seasons={catalog.seasons}
            onOrder={openOrderForPiece}
            stRef={seasonsSTRef}
          />
        )}

        {/* 7. ATELIER CRAFTSMANSHIP & GOLDEN THREAD SVG */}
        {catalog?.atelier?.length > 0 && <AtelierSection steps={catalog.atelier} />}

        {/* 8. FINALE & CURSOR SPOTLIGHT WORDMARK */}
        <section className="finale" id="contact">
          {voices.length > 0 && (
            <div className="voices">
              <p className="eyebrow">Lời khách thương</p>
              <ul className="voices__list">
                {voices.map((v) => (
                  <li className="voice" key={v.cite}>
                    <blockquote>{v.quote}</blockquote>
                    <cite>{v.cite}</cite>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="finale__inner">
            <div>
              <p className="eyebrow">Đặt chế tác hôm nay</p>
              <p className="finale__lead">
                Ghé phòng trưng bày hoặc nhắn xưởng —
                <br />
                <em>từng viên ngọc được chọn riêng cho bạn.</em>
              </p>
            </div>
            <div className="finale__cta">
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  className="btn btn--gold"
                  type="button"
                  onClick={() => {
                    if (catalog?.rack?.[0]) {
                      openOrderForPiece(catalog.rack[0]);
                    } else {
                      openBagDrawer();
                    }
                  }}
                >
                  Đặt trang sức nhanh
                </button>
                <a href="/tra-cuu" className="btn btn--line-cream">
                  Tra cứu đơn hàng
                </a>
              </div>
              <span className="finale__info">
                {shop.address} · Mở cửa {shop.hours} · Hotline {shop.phone}
              </span>
            </div>
          </div>

          <h2 className="finale__word" id="finaleWord" ref={finaleWordRef}>
            <span className="finale__base">{shop.name}</span>
            <span className="finale__lit" ref={finaleLitRef} aria-hidden="true">
              {shop.name}
            </span>
          </h2>
        </section>
      </main>

      {/* SITE FOOTER */}
      <footer className="ec-site-footer">
        <div className="ec-container ec-footer-inner">
          <div className="ec-footer-brand">
            <strong>
              {shop.name} · {shop.tagline}
            </strong>
            <p>
              {shop.address} · Hotline: {shop.phone} · Mở cửa {shop.hours}
            </p>
          </div>
          <nav className="ec-footer-links" aria-label="Liên kết chân trang">
            <a
              href="#collection"
              onClick={(e) => {
                e.preventDefault();
                jumpToSection('#collection');
              }}
            >
              Bộ sưu tập Ánh Lụa
            </a>
            <a
              href="#build"
              onClick={(e) => {
                e.preventDefault();
                jumpToSection('#build');
              }}
            >
              Xưởng thiết kế riêng
            </a>
            <a href="/tra-cuu">Tra cứu đơn hàng</a>
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                jumpToSection('#top');
              }}
            >
              Về đầu trang ↑
            </a>
          </nav>
        </div>
      </footer>

      {/* QUICK ORDER & BAG DRAWER */}
      <OrderDrawer
        ref={orderRef}
        open={drawerOpen}
        draft={orderDraft}
        bag={bag}
        onUpdateBagQty={updateBagQty}
        onRemoveBagItem={removeBagItem}
        onClearBag={clearBag}
        addons={catalog?.addons}
        shop={shop}
        onClose={() => setDrawerOpen(false)}
        onToast={showToast}
        onPetalBurst={(n) => fxRef.current?.burst(n)}
        onOrderCompleted={refreshCatalog}
      />

      <div className={`toast ${toastMsg ? 'is-visible' : ''}`} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}

