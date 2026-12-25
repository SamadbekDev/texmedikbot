import Icon from '../components/Icon.jsx';
import { BottomBar, Empty, Img, Stepper } from '../components/ui.jsx';
import { moneyTxt } from '../lib/format.js';
import { confirmDialog, haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop, useToast } from '../store.jsx';

export default function Cart() {
  const { cartItems, cartCount, cartTotal, setQty, clearCart, open, go } = useShop();
  const toast = useToast();

  if (!cartItems.length) {
    return (
      <div className="container">
        <Empty
          icon="cart"
          title={t('cartEmpty')}
          text={t('cartEmptyText')}
          action={t('startShopping')}
          onAction={() => go('home')}
        />
      </div>
    );
  }

  return (
    <>
      <div className="container">
        <div className="section-head">
          <h2>{t('nItems', cartCount)}</h2>
          <button
            type="button"
            className="link-btn"
            onClick={async () => (await confirmDialog(t('cartClearConfirm'))) && clearCart()}
          >
            {t('cartClear')}
          </button>
        </div>

        <div className="list cart-list">
          {cartItems.map(({ p, qty }, i) => (
            <div className="row" key={p.id} style={{ animationDelay: `${i * 30}ms` }}>
              <button type="button" className="row__img" onClick={() => open(p.id)}>
                <Img src={p.images[0]} alt={p.name} className="is-loaded" />
              </button>
              <div className="row__info">
                <div className="row__top">
                  <button type="button" className="row__name" onClick={() => open(p.id)}>
                    {p.name}
                  </button>
                  <button
                    type="button"
                    className="row__del"
                    aria-label={t('remove')}
                    onClick={() => {
                      haptic('medium');
                      setQty(p.id, 0);
                      toast(t('toast.removed'));
                    }}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
                <div className="row__unit">
                  {moneyTxt(p.price)} × {qty}
                </div>
                <div className="row__bottom">
                  <Stepper id={p.id} qty={qty} size="sm" />
                  <div className="row__sum">{moneyTxt(p.price * qty)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="card-block summary" style={{ marginTop: 12 }}>
          <div className="summary__line">
            <span>{t('products')} ({cartCount})</span>
            <span>{moneyTxt(cartTotal)}</span>
          </div>
          <div className="summary__line">
            <span>{t('delivery')}</span>
            <span>{t('deliveryByOperator')}</span>
          </div>
          <div className="summary__total">
            <span>{t('total')}</span>
            <strong>{moneyTxt(cartTotal)}</strong>
          </div>
        </div>
      </div>

      <BottomBar label={t('sum')} total={moneyTxt(cartTotal)}>
        <button
          type="button"
          className="btn btn--grad btn--lg"
          onClick={() => {
            haptic('medium');
            go('checkout');
          }}
        >
          {t('checkout')}
        </button>
      </BottomBar>
    </>
  );
}
