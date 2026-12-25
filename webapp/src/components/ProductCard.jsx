import { memo } from 'react';
import ProductImg from './ProductImg.jsx';
import { AddToCart, FavButton } from './ui.jsx';
import { fmt } from '../lib/format.js';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

function ProductCard({ product, index }) {
  const { open } = useShop();
  const show = () => {
    haptic('light');
    open(product.id);
  };
  return (
    <article className="card" style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}>
      <button type="button" className="card__media" onClick={show} aria-label={product.name}>
        <ProductImg key={product.images[0]} src={product.images[0]} alt={product.name} />
      </button>
      <FavButton id={product.id} />
      <div className="card__body">
        <button type="button" className="card__name" onClick={show}>
          {product.name}
        </button>
        <div className="card__price">
          {fmt(product.price)} <small>{t('currency')}</small>
        </div>
        <div className="card__action">
          <AddToCart product={product} size="sm" />
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
