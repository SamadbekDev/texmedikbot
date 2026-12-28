import { memo } from 'react';
import ProductImg from './ProductImg.jsx';
import { CardCart, FavButton } from './ui.jsx';
import { fmt } from '../lib/format.js';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

function ProductCard({ product, index }) {
  const { open, categories } = useShop();
  const sub = product.description?.trim().split('\n')[0] || categories.find((c) => c.id === product.categoryId)?.name;
  const show = () => {
    haptic('light');
    open(product.id);
  };
  return (
    <article className="card" style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}>
      <button type="button" className="card__media" onClick={show} aria-label={product.name}>
        <ProductImg key={product.images[0]} src={product.images[0]} alt={product.name} />
        {product.inStock && <span className="tag">{t('inStock')}</span>}
      </button>
      <FavButton id={product.id} />
      <div className="card__body">
        <button type="button" className="card__name" onClick={show}>
          <span>{product.name}</span>
        </button>
        {sub && <p className="card__sub">{sub}</p>}
        <div className="card__price">
          {fmt(product.price)} <small>{t('currency')}</small>
        </div>
        <div className="card__action">
          <CardCart id={product.id} />
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
