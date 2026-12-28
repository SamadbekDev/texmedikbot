import { memo } from 'react';
import ProductImg from './ProductImg.jsx';
import Icon from './Icon.jsx';
import { CardCart, FavButton } from './ui.jsx';
import { fmt } from '../lib/format.js';
import { parseDescription, useReadyPoster } from '../lib/poster.js';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

/** Afisha ko'rinishidagi kartochka: nomi, tavsifi va narxi rasmning o'zida */
function PosterCard({ product, index }) {
  const { open } = useShop();
  const src = product.images[0];
  const [ready, onRatio] = useReadyPoster(src);
  const { points, text } = parseDescription(product.description);
  return (
    <article className="card card--poster" style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}>
      <button
        type="button"
        className={`poster ${ready ? 'is-ready' : ''}`}
        aria-label={product.name}
        onClick={() => {
          haptic('light');
          open(product.id);
        }}
      >
        {!ready && (
          <>
            <span className="poster__brand">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
              </svg>
              TEXMEDIK
            </span>
            <span className="poster__title">{product.name}</span>
          </>
        )}
        <span className="poster__main">
          {!ready && text && (
            <span className="poster__info">
              {points.length ? (
                points.map((p, i) => (
                  <span className="poster__point" key={i}>
                    <i><Icon name="check" /></i>
                    <span>{p}</span>
                  </span>
                ))
              ) : (
                <span className="poster__text">{text}</span>
              )}
            </span>
          )}
          <span className="poster__photo" key="photo">
            <ProductImg key={src} src={src} alt="" onRatio={onRatio} />
          </span>
        </span>
        {!ready && (
          <span className="poster__foot">
            {product.inStock && <span className="poster__stock">{t('inStock')}</span>}
            <span className="poster__price">
              <small>{t('price')}</small>
              <b>
                {fmt(product.price)} <em>{t('currency')}</em>
              </b>
            </span>
          </span>
        )}
      </button>
      <FavButton id={product.id} />
      <div className="card__buy">
        {ready && (
          <div className="card__brief">
            <span>{product.name}</span>
            <strong>
              {fmt(product.price)} <small>{t('currency')}</small>
            </strong>
          </div>
        )}
        <CardCart id={product.id} />
      </div>
    </article>
  );
}

export default memo(PosterCard);
