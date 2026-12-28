import { useDeferredValue, useMemo, useState } from 'react';
import Chips from '../components/Chips.jsx';
import Contacts from '../components/Contacts.jsx';
import Icon from '../components/Icon.jsx';
import OptionSheet from '../components/BottomSheet.jsx';
import DesignSwitch from '../components/DesignSwitch.jsx';
import PosterCard from '../components/PosterCard.jsx';
import ProductCard from '../components/ProductCard.jsx';
import StudioCard from '../components/StudioCard.jsx';
import StudioHero from '../components/StudioHero.jsx';
import { BottomBar, Empty, SkeletonGrid } from '../components/ui.jsx';
import { useDesign } from '../lib/design.js';
import { moneyTxt } from '../lib/format.js';
import { storage } from '../lib/storage.js';
import { haptic } from '../lib/telegram.js';
import { getLang, t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

const SORTS = {
  default: { icon: 'star', fn: null },
  cheap: { icon: 'priceUp', fn: (a, b) => a.price - b.price },
  expensive: { icon: 'priceDown', fn: (a, b) => b.price - a.price },
  name: { icon: 'letters', fn: (a, b) => a.name.localeCompare(b.name, getLang()) },
};

// Boshqa sahifaga o'tib qaytganda qidiruv/filtr saqlanib qolsin
const memo = { q: '', cat: 'all', sort: 'default' };

export default function Home() {
  const { products, categories, status, cartCount, cartTotal, go, sheet, openSheet, closeSheet } = useShop();
  const { poster, studio } = useDesign();
  const Card = studio ? StudioCard : poster ? PosterCard : ProductCard;
  const [wide, setWide] = useState(() => storage.get('studioWide', false)); // 5-dizayn: yirik kartochkalar
  const gridClass = studio ? `grid grid--studio ${wide ? 'is-wide' : ''}` : `grid ${poster ? 'grid--poster' : ''}`;
  const [q, setQ] = useState(memo.q);
  const [cat, setCat] = useState(memo.cat);
  const [sort, setSort] = useState(memo.sort);
  Object.assign(memo, { q, cat, sort });
  const query = useDeferredValue(q.trim().toLowerCase());

  const list = useMemo(() => {
    const res = products.filter(
      (p) =>
        (cat === 'all' || p.categoryId === cat) &&
        (!query || p.search.includes(query))
    );
    return SORTS[sort].fn ? [...res].sort(SORTS[sort].fn) : res;
  }, [products, cat, query, sort]);

  // Mahsulotlar kategoriya nomi ostida guruhlanadi (kategoriyalar tartibini admin belgilaydi)
  const groups = useMemo(
    () => categories.map((c) => ({ ...c, items: list.filter((p) => p.categoryId === c.id) })).filter((g) => g.items.length),
    [categories, list]
  );

  if (status === 'error') {
    return (
      <div className="container">
        <Empty
          icon="info"
          title={t('loadFailed')}
          text={t('loadFailedText')}
          action={t('retry')}
          onAction={() => location.reload()}
        />
      </div>
    );
  }
  if (status === 'loading') {
    return (
      <div className="container">
        <SkeletonGrid poster={poster} />
      </div>
    );
  }

  const chips = [{ id: 'all', name: t('all'), count: products.length }, ...categories];

  return (
    <>
      <div className="container">
        <Contacts />
        <div className="search">
          <Icon name="search" />
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            placeholder={t('searchPlaceholder')}
            value={q}
            autoComplete="off"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          {q && (
            <button type="button" className="search__clear" onClick={() => setQ('')} aria-label={t('clear')}>
              <Icon name="close" />
            </button>
          )}
        </div>

        <Chips>
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip ${cat === c.id ? 'is-active' : ''}`}
              onClick={(e) => {
                if (cat === c.id) return;
                haptic('select');
                setCat(c.id);
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
            >
              {c.name} <small>{c.count}</small>
            </button>
          ))}
        </Chips>

        {studio && (
          <StudioHero
            visible={!q.trim() && cat === 'all'}
            onCategory={(id) => {
              setCat(id);
              requestAnimationFrame(() => document.querySelector('.chip.is-active')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }));
            }}
          />
        )}

        <DesignSwitch />

        <div className="toolbar">
          <span className="toolbar__count">{t('nItems', list.length)}</span>
          {studio && (
            <div className="density" role="group" aria-label={t('density')}>
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={wide === v}
                  aria-label={t(v ? 'viewWide' : 'viewCompact')}
                  title={t(v ? 'viewWide' : 'viewCompact')}
                  onClick={() => {
                    haptic('select');
                    setWide(v);
                    storage.set('studioWide', v);
                  }}
                >
                  <Icon name={v ? 'wide' : 'grid'} />
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className={`sort ${sort !== 'default' ? 'is-active' : ''}`}
            aria-haspopup="dialog"
            aria-label={`${t('sort')}: ${t('sort.' + sort)}`}
            onClick={() => {
              haptic('light');
              openSheet('sort');
            }}
          >
            <Icon name={SORTS[sort].icon} />
            <span>{t('sort.' + sort)}</span>
            <Icon name="chevron" className="sort__chevron" />
          </button>
        </div>

        {list.length ? (
          groups.map((g) => (
            <section className="cat-section" key={g.id}>
              <h2 className="cat-section__title">
                {g.name} <small>{g.items.length}</small>
              </h2>
              <div className={gridClass}>
                {g.items.map((p, i) => (
                  <Card key={p.id} product={p} index={i} />
                ))}
              </div>
            </section>
          ))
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
      </div>

      {cartCount > 0 && (
        <BottomBar label={t('nItems', cartCount)} total={moneyTxt(cartTotal)}>
          <button type="button" className="btn btn--grad btn--lg" onClick={() => go('cart')}>
            <Icon name="cart" /> {t('goToCart')}
          </button>
        </BottomBar>
      )}

      <OptionSheet
        open={sheet === 'sort'}
        title={t('sort')}
        options={Object.entries(SORTS).map(([id, s]) => ({ id, icon: s.icon, title: t('sort.' + id), sub: t(`sort.${id}.sub`) }))}
        value={sort}
        onSelect={setSort}
        onClose={closeSheet}
      />
    </>
  );
}
