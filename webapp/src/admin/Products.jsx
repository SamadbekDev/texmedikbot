import { useLayoutEffect, useMemo, useState } from 'react';
import Chips from '../components/Chips.jsx';
import Icon from '../components/Icon.jsx';
import { Empty, Img } from '../components/ui.jsx';
import { imgSrc, moneyTxt } from '../lib/format.js';
import { haptic } from '../lib/telegram.js';
import { getLang, t } from '../i18n/index.js';
import { useShop } from '../store.jsx';
import { nameIn } from './lib.js';
import { productFilter as memo } from './Admin.jsx';

export default function Products({ data }) {
  const { editProduct } = useShop();
  const { products, categories } = data;
  const [q, setQ] = useState(memo.q);
  const [cat, setCat] = useState(memo.cat);
  Object.assign(memo, { q, cat });

  // Tahrirlashdan qaytganda ro'yxatning o'sha joyi ochilsin
  useLayoutEffect(() => {
    window.scrollTo(0, memo.scroll);
    memo.scroll = 0;
  }, []);

  const filters = useMemo(() => {
    const noCost = products.filter((p) => p.cost == null).length;
    return [
      { id: 'all', name: t('adm.all'), count: products.length },
      ...(noCost || cat === 'noCost' ? [{ id: 'noCost', name: t('adm.noCostFilter'), count: noCost }] : []),
      ...categories.map((c) => ({ id: c.id, name: nameIn(c.name), count: products.filter((p) => p.categoryId === c.id).length })),
    ];
  }, [products, categories, cat, getLang()]); // til almashganda nomlar ham yangilansin

  const query = q.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (cat === 'all' || (cat === 'noCost' ? p.cost == null : p.categoryId === cat)) &&
      (!query || Object.values(p.name).join('\n').toLowerCase().includes(query))
  );
  const edit = (p) => {
    haptic('light');
    memo.scroll = window.scrollY;
    editProduct(p);
  };

  return (
    <>
      <button type="button" className="btn btn--grad btn--lg btn--block" onClick={() => edit(null)}>
        <Icon name="plus" /> {t('adm.add')}
      </button>
      <div className="search admin__search">
        <Icon name="search" />
        <input type="search" placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        {q && (
          <button type="button" className="search__clear" onClick={() => setQ('')} aria-label={t('clear')}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <Chips>
        {filters.map((f) => (
          <button key={f.id} type="button" className={`chip ${cat === f.id ? 'is-active' : ''}`} aria-pressed={cat === f.id} onClick={() => setCat(f.id)}>
            {f.name} <small>{f.count}</small>
          </button>
        ))}
      </Chips>

      {list.length ? (
        <div className="list">
          {list.map((p) => (
            <button key={p.id} type="button" className={`arow ${p.hidden ? 'is-hidden' : ''}`} onClick={() => edit(p)}>
              <span className="arow__img"><Img src={imgSrc(p.images[0])} alt="" /></span>
              <span className="arow__info">
                <span className="arow__name">{nameIn(p.name)}</span>
                <span className="arow__prices">
                  <span>{t('adm.costShort')}: {p.cost == null ? <em>{t('adm.noCost')}</em> : <b>{moneyTxt(p.cost)}</b>}</span>
                  <span>{t('adm.sellShort')}: <b>{moneyTxt(p.price)}</b></span>
                </span>
                {p.hidden && <span className="arow__tag">{t('adm.hidden')}</span>}
              </span>
              <Icon name="edit" />
            </button>
          ))}
        </div>
      ) : (
        <Empty
          icon="search"
          title={t('nothingFound')}
          text={t('nothingFoundText')}
          action={t('resetFilter')}
          onAction={() => {
            setQ('');
            setCat('all');
          }}
        />
      )}
    </>
  );
}
