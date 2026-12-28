import { useEffect, useRef, useState } from 'react';
import { useDragClose } from './BottomSheet.jsx';
import Icon from './Icon.jsx';
import { AddToCart, FavButton } from './ui.jsx';
import { fmt } from '../lib/format.js';
import { useShop } from '../store.jsx';
import { haptic, tg } from '../lib/telegram.js';
import { t } from '../i18n/index.js';

/** Mahsulot tafsilotlari — pastdan chiqadigan oyna */
export default function ProductSheet() {
  const { detailId, byId, categories, cart, close, go } = useShop();
  const product = detailId ? byId.get(detailId) : null;
  const [last, setLast] = useState(null); // yopilish animatsiyasi paytida kontent qolsin
  const [slide, setSlide] = useState(0);
  const panelRef = useRef(null);
  const bodyRef = useRef(null);
  const trackRef = useRef(null);

  useEffect(() => {
    if (product) {
      setLast(product);
      setSlide(0);
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      if (trackRef.current) trackRef.current.scrollLeft = 0;
    }
    document.body.style.overflow = product ? 'hidden' : '';
  }, [product]);

  useDragClose(panelRef, close, (e) => bodyRef.current.scrollTop <= 0 && !e.target.closest('.gallery__track'));

  const p = product || last;
  const isOpen = !!product;
  const images = p?.images?.length ? p.images : ['img/icon.svg'];
  const catName = p ? categories.find((c) => c.id === p.categoryId)?.name : '';
  const credit = p?.imageCredits?.find((c) => c.image === images[slide]);

  // Oxirgi rasmdan keyin birinchisiga qaytadi
  const turn = (step) => {
    const track = trackRef.current;
    haptic('light');
    track.scrollTo({ left: ((slide + step + images.length) % images.length) * track.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className={`sheet ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
      <div className="sheet__backdrop" onClick={close} />
      <div className="sheet__panel" role="dialog" aria-modal="true" ref={panelRef}>
        <button type="button" className="sheet__close" onClick={close} aria-label={t('close')}>
          <Icon name="close" />
        </button>
        <div className="sheet__body" ref={bodyRef}>
          {p && (
            <>
              <div className="gallery">
                <div
                  className="gallery__track"
                  ref={trackRef}
                  onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
                >
                  {images.map((src) => (
                    <img key={src} src={src} alt={p.name} decoding="async" />
                  ))}
                </div>
                {images.length > 1 && (
                  <>
                    <button type="button" className="gallery__nav is-prev" aria-label={t('prevImage')} onClick={() => turn(-1)}>
                      <Icon name="chevron" />
                    </button>
                    <button type="button" className="gallery__nav is-next" aria-label={t('nextImage')} onClick={() => turn(1)}>
                      <Icon name="chevron" />
                    </button>
                    <div className="gallery__dots">
                      {images.map((src, i) => (
                        <i key={src} className={i === slide ? 'is-active' : ''} />
                      ))}
                    </div>
                  </>
                )}
              </div>
              {credit && (
                <a
                  className="img-credit"
                  href={credit.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (tg?.openLink) {
                      e.preventDefault();
                      tg.openLink(credit.source);
                    }
                  }}
                >
                  {t('sampleImage')} · {credit.author} · {credit.license} · Wikimedia Commons
                </a>
              )}
              <div className="detail">
                {catName && <div className="detail__cat">{catName}</div>}
                <h2>{p.name}</h2>
                <div className="detail__price">
                  {fmt(p.price)} <small>{t('currency')}</small>
                </div>
                {p.inStock && <div className="detail__stock">{t('inStock')}</div>}
                {p.description && (
                  <div className="detail__desc">
                    <h4>{t('description')}</h4>
                    <p>{p.description}</p>
                  </div>
                )}
              </div>
              <div className="sheet__footer">
                <FavButton id={p.id} className="fav-big" />
                <div>
                  <AddToCart product={p} size="lg" />
                </div>
                {cart[p.id] > 0 && (
                  <button
                    type="button"
                    className="btn btn--primary btn--lg sheet__cart"
                    onClick={() => {
                      haptic('light');
                      go('cart');
                    }}
                  >
                    <Icon name="cart" />
                    <span>{t('openCart')}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
