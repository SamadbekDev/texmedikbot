import Icon from '../components/Icon.jsx';
import { AddToCart, Empty, Img } from '../components/ui.jsx';
import { moneyTxt } from '../lib/format.js';
import { confirmDialog } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

export default function Favorites() {
  const { fav, byId, open, toggleFav, clearFav, go } = useShop();
  const list = fav.map((id) => byId.get(id)).filter(Boolean);

  if (!list.length) {
    return (
      <div className="container">
        <Empty
          icon="heart"
          title={t('favEmpty')}
          text={t('favEmptyText')}
          action={t('viewProducts')}
          onAction={() => go('home')}
        />
      </div>
    );
  }

  return (
    <div className="container">
      <div className="section-head">
        <h2>{t('nItems', list.length)}</h2>
        <button
          type="button"
          className="link-btn"
          onClick={async () => (await confirmDialog(t('favClearConfirm'))) && clearFav()}
        >
          {t('favClear')}
        </button>
      </div>
      <div className="list cart-list">
        {list.map((p, i) => (
          <div className="row" key={p.id} style={{ animationDelay: `${i * 30}ms` }}>
            <button type="button" className="row__img" onClick={() => open(p.id)}>
              <Img src={p.images[0]} alt={p.name} className="is-loaded" />
            </button>
            <div className="row__info">
              <div className="row__top">
                <button type="button" className="row__name" onClick={() => open(p.id)}>
                  {p.name}
                </button>
                <button type="button" className="row__del" onClick={() => toggleFav(p.id, true)} aria-label={t('remove')}>
                  <Icon name="trash" />
                </button>
              </div>
              <div className="row__sum">{moneyTxt(p.price)}</div>
              <div className="row__bottom">
                <div style={{ flex: 1, maxWidth: 160 }}>
                  <AddToCart product={p} size="sm" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
