import { memo, useMemo, useRef, useState } from 'react';
import ProductImg from './ProductImg.jsx';
import Icon from './Icon.jsx';
import { CardCart } from './ui.jsx';
import { trackGlow } from './StudioCard.jsx';
import { fmt } from '../lib/format.js';
import { useOpenNow } from '../lib/hours.js';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

const SLIDES = 5;
const SWIPE_PX = 40;

/** Har kategoriyaning eng qimmat uskunasi; yetmasa — qolganlarning eng qimmatlari */
function pickFeatured(products) {
  const sorted = products.filter((p) => p.inStock && p.images.length && p.description).sort((a, b) => b.price - a.price);
  const seen = new Set();
  const best = sorted.filter((p) => !seen.has(p.categoryId) && seen.add(p.categoryId));
  return [...best, ...sorted.filter((p) => !best.includes(p))].slice(0, SLIDES);
}

/** 5-dizayn: bosh sahifa vitrinasi. visible=false bo'lsa silliq yig'iladi (qidiruv yoki kategoriya tanlanganda) */
function StudioHero({ visible, onCategory }) {
  const { products, categories, shop, lang, openSheet } = useShop();
  const biggest = useMemo(() => [...categories].sort((a, b) => b.count - a.count)[0], [categories]);

  return (
    <div className={`s-hero ${visible ? '' : 'is-hidden'}`} inert={!visible}>
      <div className="s-hero__clip">
        <div className="s-bento">
          <Spotlight products={products} categories={categories} visible={visible} />
          {shop && <Status hours={shop.hours || []} lang={lang} onCall={() => openSheet('call')} />}
          <section className="s-tile s-tile--catalog" onPointerMove={trackGlow}>
            <div className="s-tile__num">
              <strong>{products.length}</strong>
              <span>
                {t('catalogCount', products.length)}
                <small>{t('nCategories', categories.length)}</small>
              </span>
            </div>
            <p className="s-trust"><Icon name="shield" /> {t('certified')}</p>
            {biggest && (
              <button
                type="button"
                className="s-tile__btn"
                onClick={() => {
                  haptic('select');
                  onCategory(biggest.id);
                }}
              >
                <span>{biggest.name}</span> <Icon name="arrow" />
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Status({ hours, lang, onCall }) {
  const open = useOpenNow(hours);
  return (
    <section className="s-tile s-tile--status" onPointerMove={trackGlow}>
      {hours.length > 0 && (
        <>
          <div className={`s-live ${open ? 'is-open' : ''}`}>
            <i aria-hidden="true" /> {t(open ? 'openNow' : 'closedNow')}
          </div>
          <div className="s-hours" role="group" aria-label={t('hours')}>
            {hours.map((x) => (
              <span key={x.from}>
                <b>{x.days[lang]}</b> {x.open}–{x.close}
              </span>
            ))}
          </div>
        </>
      )}
      <button
        type="button"
        className="s-tile__btn"
        onClick={() => {
          haptic('light');
          onCall();
        }}
      >
        <span>{t('call.button')}</span> <Icon name="phone" />
      </button>
    </section>
  );
}

function Spotlight({ products, categories, visible }) {
  const { open, detailId, sheet } = useShop();
  const items = useMemo(() => pickFeatured(products), [products]);
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false); // sichqoncha ustida, barmoq bosilgan yoki klaviatura ichkarida
  const swipe = useRef(null);
  const swiped = useRef(false);
  if (!items.length) return null;

  const n = items.length;
  const current = index % n;
  const paused = held || !visible || !!detailId || !!sheet;
  const go = (i) => setIndex((i + n) % n);

  return (
    <section
      className={`s-spot ${paused ? 'is-paused' : ''}`}
      aria-roledescription="carousel"
      aria-label={t('featured')}
      onPointerMove={trackGlow}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHeld(false)}
      onPointerDown={(e) => {
        swiped.current = false;
        if (e.pointerType === 'mouse') return;
        swipe.current = e.clientX;
        setHeld(true);
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse') return;
        const dx = e.clientX - (swipe.current ?? e.clientX);
        if (Math.abs(dx) > SWIPE_PX && n > 1) {
          swiped.current = true;
          haptic('select');
          go(current + (dx < 0 ? 1 : -1));
        }
        setHeld(false);
      }}
      onPointerCancel={(e) => e.pointerType !== 'mouse' && setHeld(false)}
      onClickCapture={(e) => {
        // surib bo'lgandan keyingi "bosish" mahsulotni ochib yubormasin
        if (!swiped.current) return;
        swiped.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
      onFocus={(e) => e.target.matches(':focus-visible') && setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      <div className="s-spot__slides">
        {items.map((p, i) => (
          <article className={`s-slide ${i === current ? 'is-on' : ''}`} key={p.id} inert={i !== current}>
            <button type="button" className="s-slide__media" tabIndex={-1} aria-hidden="true" onClick={() => open(p.id)}>
              <ProductImg src={p.images[0]} alt="" />
            </button>
            <div className="s-slide__text">
              <span className="s-slide__cat">{categories.find((c) => c.id === p.categoryId)?.name}</span>
              <h2>{p.name}</h2>
              <div className="s-price">
                {fmt(p.price)} <small>{t('currency')}</small>
              </div>
              <div className="s-slide__actions">
                <button
                  type="button"
                  className="btn btn--soft"
                  onClick={() => {
                    haptic('light');
                    open(p.id);
                  }}
                >
                  {t('view')}
                </button>
                <CardCart id={p.id} />
              </div>
            </div>
          </article>
        ))}
      </div>
      {n > 1 && (
        <div className="s-progress">
          {items.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={i < current ? 'is-done' : i === current ? 'is-on' : ''}
              aria-label={p.name}
              aria-current={i === current || undefined}
              onClick={() => {
                haptic('select');
                go(i);
              }}
            >
              {/* chiziq to'lib bo'lgach keyingi slayd ochiladi; harakat o'chirilgan qurilmada o'zi almashmaydi */}
              <i><b onAnimationEnd={() => i === current && go(current + 1)} /></i>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default memo(StudioHero);
