import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { useShop } from '../store.jsx';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';

/** Rasm: yuklanganda silliq paydo bo'ladi */
export function Img({ src, alt, className = '', eager = false }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={src || 'img/icon.svg'}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`${className} ${loaded ? 'is-loaded' : ''}`}
      style={failed ? { opacity: 0.25 } : undefined}
      onLoad={() => setLoaded(true)}
      onError={() => {
        setLoaded(true);
        setFailed(true);
      }}
    />
  );
}

/** − son + boshqaruvi */
export function Stepper({ id, qty, size = '' }) {
  const { setQty } = useShop();
  return (
    <div className={`stepper ${size ? 'stepper--' + size : ''}`}>
      <button
        type="button"
        aria-label={t('decrease')}
        onClick={() => {
          haptic('light');
          setQty(id, qty - 1);
        }}
      >
        <Icon name="minus" />
      </button>
      <span>{qty}</span>
      <button
        type="button"
        aria-label={t('increase')}
        onClick={() => {
          haptic('light');
          setQty(id, qty + 1);
        }}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}

const QTY_OPEN_MS = 5000;

/**
 * Kartochkada «Savatga» tugmasi o'rnida turadigan son. Qo'shilganda «− son +» bo'lib ochiladi,
 * 5 soniya tegilmasa faqat son qoladi va keyingi o'zgarishgacha (yoki son bosilguncha) yopiq turadi.
 * Kompyuterda sichqoncha ustiga kelganda ochiladi, ketganda yopiladi.
 */
export function QtyPill({ id, startOpen = false }) {
  const { cart, setQty } = useShop();
  const qty = cart[id] || 0;
  const [opened, setOpen] = useState(startOpen);
  const [hover, setHover] = useState(false);
  const open = opened || hover;
  const prev = useRef(qty);

  useEffect(() => {
    if (prev.current === qty) return;
    prev.current = qty;
    setOpen(qty > 0);
  }, [qty]);
  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(() => setOpen(false), QTY_OPEN_MS);
    return () => clearTimeout(timer); // har o'zgarishda 5 soniya qaytadan boshlanadi
  }, [opened, qty]);

  if (!qty) return null;
  const change = (next) => {
    haptic('light');
    setQty(id, next);
  };
  return (
    <div
      className={`qty ${open ? 'is-open' : ''}`}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        setHover(false);
        setOpen(false);
      }}
    >
      <div className="qty__pill">
        <button type="button" className="qty__btn" aria-label={t('decrease')} inert={!open} onClick={() => change(qty - 1)}>
          <Icon name="minus" />
        </button>
        <button
          type="button"
          className="qty__num"
          aria-expanded={open}
          aria-label={`${t('tab.cart')}: ${qty}`}
          onClick={() => {
            if (open) return;
            haptic('light');
            setOpen(true);
          }}
        >
          {qty}
        </button>
        <button type="button" className="qty__btn" aria-label={t('increase')} inert={!open} onClick={() => change(qty + 1)}>
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}

/** Kartochkadagi «Savatga» tugmasi — bosilgach o'rnida son chiqadi */
export function CardCart({ id }) {
  const { cart, setQty } = useShop();
  const added = useRef(false); // shu yerda qo'shildi — son ochiq holda chiqadi
  if (cart[id]) return <QtyPill id={id} startOpen={added.current} />;
  return (
    <button
      type="button"
      className="btn btn--primary btn--block"
      onClick={() => {
        haptic('medium');
        added.current = true;
        setQty(id, 1);
      }}
    >
      <Icon name="cart" />
      <span>{t('addToCart')}</span>
    </button>
  );
}

/** "Savatga" tugmasi — bosilgandan keyin stepperga aylanadi */
export function AddToCart({ product, size = '' }) {
  const { cart, setQty } = useShop();
  const qty = cart[product.id] || 0;
  if (qty) return <Stepper id={product.id} qty={qty} size={size} />;
  return (
    <button
      type="button"
      className={`btn btn--primary btn--block ${size === 'lg' ? 'btn--lg' : ''}`}
      onClick={() => {
        haptic('medium');
        setQty(product.id, 1);
      }}
    >
      <Icon name="cart" />
      <span>{t('addToCart')}</span>
    </button>
  );
}

/** ♡ tugmasi */
export function FavButton({ id, className = 'fav-btn' }) {
  const { isFav, toggleFav } = useShop();
  const on = isFav(id);
  const [pop, setPop] = useState(0);
  return (
    <button
      type="button"
      key={pop}
      className={`${className} ${on ? 'is-on' : ''} ${pop ? 'pop' : ''}`}
      aria-label={t(on ? 'favRemove' : 'favAdd')}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        toggleFav(id, on);
        setPop((n) => n + 1);
      }}
    >
      <Icon name="heart" />
    </button>
  );
}

export function Empty({ icon, title, text, action, onAction }) {
  return (
    <div className="empty">
      <div className="empty__icon">
        <Icon name={icon} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button type="button" className="btn btn--primary" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export function SkeletonGrid({ count = 6, poster = false }) {
  return (
    <div className={`grid ${poster ? 'grid--poster' : ''}`} style={{ marginTop: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <div className="skel" key={i}>
          <div className="skel__img" />
          <div className="skel__line" />
          <div className="skel__line" style={{ width: '50%' }} />
        </div>
      ))}
    </div>
  );
}

/** Pastki qotirilgan panel: summa + tugma */
export function BottomBar({ label, total, children, noTabbar = false }) {
  return (
    <div className={`bar ${noTabbar ? 'no-tabbar' : ''}`}>
      <div className="container bar__inner">
        <div className="bar__total">
          <small>{label}</small>
          <strong>{total}</strong>
        </div>
        {children}
      </div>
    </div>
  );
}
