import { memo, useState } from 'react';
import ProductImg from './ProductImg.jsx';
import Icon from './Icon.jsx';
import { CardCart, FavButton } from './ui.jsx';
import { fmt } from '../lib/format.js';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

const MAX_IMAGES = 5;

/** Kursor o'rnini CSS ga beradi — state o'zgarmaydi, shuning uchun React qayta chizmaydi */
export function trackGlow(e) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - box.left}px`);
  el.style.setProperty('--my', `${e.clientY - box.top}px`);
}

/** Tavsif → { points: ro'yxat bandlari (4 tagacha), text: oddiy matn } */
function parseDescription(description) {
  const lines = (description || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const bullet = /^[•\-–—]\s*/;
  const points = lines.filter((s) => bullet.test(s)).map((s) => s.replace(bullet, ''));
  return { points: points.slice(0, 4), text: lines.join(' ') };
}

/** Bosh sahifa kartochkasi: rasmlarni varaqlash, tezkor xususiyatlar pardasi, kursor yorug'ligi */
function StudioCard({ product, index }) {
  const { open, categories } = useShop();
  const images = product.images.length ? product.images.slice(0, MAX_IMAGES) : [undefined];
  const many = images.length > 1;
  const [shot, setShot] = useState(0);
  const [armed, setArmed] = useState(false); // qolgan rasmlar faqat birinchi tegishda yuklanadi
  const [peek, setPeek] = useState(false);
  const category = categories.find((c) => c.id === product.categoryId)?.name;
  const { points, text } = parseDescription(product.description);
  const current = shot % images.length;

  const show = () => {
    haptic('light');
    open(product.id);
  };
  const turnTo = (i) => {
    haptic('select');
    setArmed(true);
    setShot((i + images.length) % images.length);
  };
  // Sichqoncha: rasm eni teng bo'laklarga bo'linadi, har bo'lak — bitta rasm
  const scrub = (e) => {
    if (!many || peek || e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * images.length);
    setShot(Math.max(0, Math.min(images.length - 1, i)));
  };

  return (
    <article className="s-card" style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }} onPointerMove={trackGlow}>
      <div
        className="s-media"
        onPointerEnter={(e) => e.pointerType === 'mouse' && setArmed(true)}
        onPointerMove={scrub}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setShot(0)}
        onKeyDown={(e) => e.key === 'Escape' && setPeek(false)}
      >
        <button
          type="button"
          className="s-open"
          aria-label={product.name}
          inert={peek}
          onClick={show}
          onKeyDown={(e) => {
            if (!many || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
            e.preventDefault();
            turnTo(current + (e.key === 'ArrowRight' ? 1 : -1));
          }}
        >
          {images.map((src, i) =>
            i === 0 || armed ? (
              <span className={`s-shot ${i === current ? 'is-on' : ''}`} key={src || i}>
                <ProductImg src={src} alt="" />
              </span>
            ) : null
          )}
        </button>

        {product.inStock && (
          <span className="s-stock">
            <i aria-hidden="true" />
            <span>{t('inStock')}</span>
          </span>
        )}
        <FavButton id={product.id} />

        {many && (
          <>
            <button type="button" className="s-turn is-prev" tabIndex={-1} aria-label={t('prevImage')} onClick={() => turnTo(current - 1)}>
              <Icon name="chevron" />
            </button>
            <button type="button" className="s-turn is-next" tabIndex={-1} aria-label={t('nextImage')} onClick={() => turnTo(current + 1)}>
              <Icon name="chevron" />
            </button>
            {/* klaviaturada rasmlar ←/→ bilan almashadi, shuning uchun chiziqlar Tab navbatiga qo'shilmaydi */}
            <div className="s-dots">
              {images.map((src, i) => (
                <button key={src} type="button" tabIndex={-1} aria-label={t('imageN', i + 1, images.length)} aria-pressed={i === current} onClick={() => turnTo(i)}>
                  <i />
                </button>
              ))}
            </div>
          </>
        )}

        {text && (
          <>
            <div className={`s-peek ${peek ? 'is-open' : ''}`} id={`specs-${product.id}`} role="group" aria-label={t('specs')} inert={!peek}>
              {category && <span className="s-peek__cat">{category}</span>}
              <div className="s-peek__body">
                {points.length ? (
                  <ul>
                    {points.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{text}</p>
                )}
              </div>
              <button type="button" className="s-peek__more" onClick={show}>
                {t('details')} <Icon name="arrow" />
              </button>
            </div>
            <button
              type="button"
              className="s-info"
              aria-expanded={peek}
              aria-controls={`specs-${product.id}`}
              aria-label={`${t(peek ? 'close' : 'specs')}: ${product.name}`}
              onClick={(e) => {
                e.stopPropagation();
                haptic('light');
                setPeek(!peek);
              }}
            >
              <Icon name={peek ? 'close' : 'info'} />
            </button>
          </>
        )}
      </div>

      <div className="s-body">
        {category && <span className="s-cat">{category}</span>}
        <button type="button" className="s-name" onClick={show}>
          <span>{product.name}</span>
        </button>
        <div className="s-buy">
          <div className="s-price">
            {fmt(product.price)} <small>{t('currency')}</small>
          </div>
          <CardCart id={product.id} />
        </div>
      </div>
    </article>
  );
}

export default memo(StudioCard);
