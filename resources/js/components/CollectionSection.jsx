import React, { useMemo, useState } from 'react';
import { formatVND } from '../utils/format';

export default function CollectionSection({ products = [], onOrder, onAddToBag }) {
  const safeProducts = Array.isArray(products) ? products : [];
  const [category, setCategory] = useState('Tất cả');
  const [sortBy, setSortBy] = useState('featured');
  const [query, setQuery] = useState('');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [favSlugs, setFavSlugs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lua_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [selectedPiece, setSelectedPiece] = useState(null);
  const [pickedVariant, setPickedVariant] = useState('');

  const categories = useMemo(() => {
    const set = new Set(['Tất cả']);
    safeProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [safeProducts]);

  const toggleFav = (slug) => {
    setFavSlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem('lua_favs', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = safeProducts.filter((p) => {
      if (category !== 'Tất cả' && p.category !== category) return false;
      if (onlyFavs && !favSlugs.includes(p.slug)) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.material} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'low') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'high') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [safeProducts, category, onlyFavs, favSlugs, query, sortBy]);

  const openDetail = (piece) => {
    setSelectedPiece(piece);
    const firstAvail =
      (piece.variants || []).find((v) => (piece.stock?.[v] ?? 0) > 0) || piece.variants?.[0] || '';
    setPickedVariant(firstAvail);
  };

  return (
    <section className="ec-section" id="collection">
      <div className="ec-container">
        <div className="ec-head">
          <div>
            <p className="eyebrow">Tủ trang sức trực tuyến</p>
            <h2 className="h2">
              Tuyệt tác <em>Ánh Lụa</em>
            </h2>
          </div>

          <div className="ec-controls">
            <input
              type="search"
              className="ec-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên, ngọc trai, nhẫn…"
              aria-label="Tìm trang sức"
            />
            <button
              type="button"
              className={`ec-fav-filter ${onlyFavs ? 'is-active' : ''}`}
              onClick={() => setOnlyFavs((v) => !v)}
            >
              ♥ Yêu thích {favSlugs.length > 0 ? `(${favSlugs.length})` : ''}
            </button>
            <select
              className="ec-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sắp xếp trang sức"
            >
              <option value="featured">Sắp xếp: Nổi bật</option>
              <option value="low">Giá tăng dần</option>
              <option value="high">Giá giảm dần</option>
            </select>
          </div>
        </div>

        <div className="ec-filterbar">
          <div className="ec-tabs">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`ec-tab ${category === cat ? 'is-active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="ec-count">{filtered.length} tuyệt tác</span>
        </div>

        {filtered.length === 0 ? (
          <div className="ec-empty">
            <p>Chưa tìm thấy mẫu trang sức khớp bộ lọc hiện tại.</p>
            <button
              type="button"
              className="btn btn--line-cream"
              onClick={() => {
                setCategory('Tất cả');
                setQuery('');
                setOnlyFavs(false);
              }}
            >
              Xem toàn bộ bộ sưu tập
            </button>
          </div>
        ) : (
          <div className="ec-prod-grid">
            {filtered.map((item) => {
              const outOfStock = (item.total_stock ?? 0) <= 0;
              const isFav = favSlugs.includes(item.slug);
              return (
                <article key={item.slug} className="ec-prod-card">
                  <div
                    className="ec-prod-media"
                    data-cursor="view"
                    onClick={() => openDetail(item)}
                  >
                    <img src={item.image_url} alt={`${item.category} ${item.name}`} loading="lazy" />
                    <button
                      type="button"
                      className={`ec-heart ${isFav ? 'is-saved' : ''}`}
                      aria-label={`Lưu ${item.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFav(item.slug);
                      }}
                    >
                      ♥
                    </button>
                    {outOfStock && (
                      <div className="ec-badges">
                        <span className="ec-badge ec-badge--out">Tạm hết</span>
                      </div>
                    )}
                  </div>

                  <div className="ec-prod-body">
                    <div className="ec-prod-meta">
                      <span>{item.category}</span>
                      <span>{item.variants?.join(' · ')}</span>
                    </div>

                    <h3 className="ec-prod-title">
                      <button type="button" onClick={() => openDetail(item)}>
                        {item.name}
                      </button>
                    </h3>

                    <p className="ec-prod-flowers">{item.material}</p>

                    <div className="ec-prod-foot">
                      <strong className="ec-price">{formatVND(item.price)}</strong>
                      <div className="ec-prod-btns">
                        <button
                          type="button"
                          className="ec-btn-ghost"
                          disabled={outOfStock}
                          onClick={() => onAddToBag(item)}
                        >
                          + Giỏ
                        </button>
                        <button
                          type="button"
                          className="ec-btn-cart"
                          disabled={outOfStock}
                          onClick={() => onOrder(item)}
                        >
                          {outOfStock ? 'Hết hàng' : 'Đặt nhanh'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {selectedPiece && (
        <div
          className="ec-modal-scrim"
          onClick={() => setSelectedPiece(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pieceModalTitle"
        >
          <div className="ec-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ec-modal__close"
              onClick={() => setSelectedPiece(null)}
              aria-label="Đóng chi tiết"
            >
              ×
            </button>
            <div className="ec-modal__media">
              <img src={selectedPiece.image_url} alt={selectedPiece.name} />
            </div>
            <div className="ec-modal__body">
              <p className="eyebrow">{selectedPiece.category}</p>
              <h3 id="pieceModalTitle" className="ec-modal__title">
                {selectedPiece.name}
              </h3>
              <p className="ec-modal__mat">{selectedPiece.material}</p>
              <p className="ec-modal__desc">{selectedPiece.description}</p>
              <p className="ec-modal__price">{formatVND(selectedPiece.price)}</p>

              {selectedPiece.variants?.length > 0 && (
                <div className="ec-modal__variants">
                  <span className="ec-modal__lbl">Chọn kích cỡ / phiên bản</span>
                  <div className="chips">
                    {selectedPiece.variants.map((v) => {
                      const left = selectedPiece.stock?.[v] ?? 0;
                      return (
                        <button
                          key={v}
                          type="button"
                          disabled={left <= 0}
                          className={`chip ${pickedVariant === v ? 'is-active' : ''}`}
                          onClick={() => setPickedVariant(v)}
                        >
                          {v} ({left > 0 ? `còn ${left}` : 'hết'})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="ec-modal__actions">
                <button
                  type="button"
                  className="btn btn--gold"
                  disabled={!pickedVariant || (selectedPiece.stock?.[pickedVariant] ?? 0) <= 0}
                  onClick={() => {
                    const itemWithVariant = { ...selectedPiece, preferredVariant: pickedVariant };
                    setSelectedPiece(null);
                    onOrder(itemWithVariant);
                  }}
                >
                  Đặt nhanh mẫu này
                </button>
                <button
                  type="button"
                  className="btn btn--line-cream"
                  disabled={!pickedVariant || (selectedPiece.stock?.[pickedVariant] ?? 0) <= 0}
                  onClick={() => {
                    onAddToBag(selectedPiece, pickedVariant);
                    setSelectedPiece(null);
                  }}
                >
                  + Thêm vào giỏ trang sức
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

