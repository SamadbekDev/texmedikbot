import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Empty } from '../components/ui.jsx';
import { moneyTxt } from '../lib/format.js';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram.js';
import { getLocale, t } from '../i18n/index.js';
import { focusOrderId, useShop, useToast } from '../store.jsx';

const STATUS_PILL = {
  new: 'wait',
  accepted: 'work',
  delivering: 'go',
  done: 'go',
  received: 'ok',
  canceled: 'bad',
};
const isActive = (o) => !['received', 'canceled'].includes(o.status);

const dateTxt = (iso) =>
  new Date(iso).toLocaleString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const timeTxt = (iso) => new Date(iso).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });

/** Holat bosqichlari: Qabul qilindi → Kutilmoqda → Yig'ilmoqda → Yetkazilmoqda → Qabul qilindi */
function Timeline({ order }) {
  if (order.status === 'canceled') {
    return (
      <div className="tl-canceled">
        <Icon name="close" /> {t('orderCanceled')}
      </div>
    );
  }
  return (
    <ol className="timeline">
      {order.steps.map((s, i) => {
        const state = i < order.step ? 'done' : i === order.step ? 'current' : 'todo';
        let note = null;
        if (state === 'done' && s.at) note = timeTxt(s.at);
        if (state === 'current') note = t(order.status === 'done' && i === 3 ? 'atAddress' : 'now');
        return (
          <li key={i} className={`tl-step is-${state}`}>
            <span className="tl-dot">{state === 'done' && <Icon name="check" />}</span>
            <span className="tl-label">{t('step.' + i)}</span>
            {note && <span className="tl-time">{note}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Receipt({ order, highlight }) {
  const { confirmOrder, sendReceipt, repeatOrder, byId, go } = useShop();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(isActive(order) || highlight);
  const ref = useRef(null);
  const status = STATUS_PILL[order.status] ? order.status : 'new';
  const d = order.delivery || {};
  const addrExtra = [d.entrance && t('addrEntrance', d.entrance), d.floor && t('addrFloor', d.floor), d.apt && t('addrApt', d.apt)]
    .filter(Boolean)
    .join(', ');

  useEffect(() => {
    if (highlight) setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
  }, [highlight]);

  async function confirm() {
    if (!(await confirmDialog(t('receivedConfirm')))) return;
    setBusy(true);
    try {
      await confirmOrder(order.id);
      haptic('success');
      toast(t('receivedThanks'));
    } catch (e) {
      haptic('error');
      alertDialog(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function receipt() {
    setSending(true);
    try {
      await sendReceipt(order.id);
      haptic('success');
      alertDialog(t('receiptSent'));
    } catch (e) {
      haptic('error');
      alertDialog(e.message);
    } finally {
      setSending(false);
    }
  }

  function repeat() {
    const items = order.items.filter((x) => byId.has(x.id)).map((x) => ({ id: x.id, qty: x.qty }));
    if (!items.length) return alertDialog(t('notOnSale'));
    repeatOrder(items);
    go('cart');
  }

  return (
    <article ref={ref} className={`receipt ${isActive(order) ? 'is-active' : ''} ${highlight ? 'is-focus' : ''}`}>
      <header className="receipt__head" onClick={() => setOpen((v) => !v)}>
        <div>
          <div className="receipt__no">{t('orderNo', order.id)}</div>
          <div className="receipt__date">{dateTxt(order.createdAt)}</div>
        </div>
        <span className={`pill pill--${STATUS_PILL[status]}`}>{t('st.' + status)}</span>
      </header>

      <Timeline order={order} />

      {order.canConfirm && (
        <div className="receipt__confirm">
          <p>{t('receivedHint')}</p>
          <button type="button" className="btn btn--grad btn--block btn--lg" disabled={busy} onClick={confirm}>
            {busy ? <span className="spinner" /> : <Icon name="check" />} {t('gotOrder')}
          </button>
        </div>
      )}

      <div className="receipt__cut" aria-hidden="true" />

      {open ? (
        <div className="receipt__body">
          <div className="receipt__items">
            {order.items.map((x) => (
              <div className="receipt__item" key={x.id}>
                <span className="receipt__name">{byId.get(x.id)?.name || x.name}</span>
                <span className="receipt__qty">
                  {x.qty} × {moneyTxt(x.price)}
                </span>
                <span className="receipt__sum">{moneyTxt(x.sum)}</span>
              </div>
            ))}
          </div>
          <div className="receipt__line">
            <span>{t('payment')}</span>
            <span>{t(order.payment === 'card' ? 'card' : 'cash')}</span>
          </div>
          <div className="receipt__line">
            <span>{t('address')}</span>
            <span>
              {d.address}
              {addrExtra && <small>{addrExtra}</small>}
            </span>
          </div>
          <div className="receipt__line">
            <span>{t('recipient')}</span>
            <span>
              {order.name || '—'}
              <small>{order.phone}</small>
            </span>
          </div>
          <div className="receipt__total">
            <span>{t('sum')}</span>
            <strong>{moneyTxt(order.total)}</strong>
          </div>
        </div>
      ) : (
        <button type="button" className="receipt__more" onClick={() => setOpen(true)}>
          {t('nKinds', order.items.length)} · <b>{moneyTxt(order.total)}</b> · {t('details')} ▾
        </button>
      )}

      <div className="receipt__actions">
        {/* Chek bot chatiga keladi — brauzerdagi buyurtma avval Telegramga ulanishi kerak */}
        {order.botUrl ? (
          <a className="btn btn--ghost" href={order.botUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="telegram" /> {t('trackInTelegram')}
          </a>
        ) : (
          <button type="button" className="btn btn--ghost" disabled={sending} onClick={receipt}>
            {sending ? <span className="spinner spinner--accent" /> : <Icon name="bill" />} {t('receiptPdf')}
          </button>
        )}
        {!isActive(order) && (
          <button type="button" className="btn btn--soft" onClick={repeat}>
            <Icon name="repeat" /> {t('repeatOrder')}
          </button>
        )}
      </div>
    </article>
  );
}

export default function History() {
  const { orders, ordersStatus, loadOrders, go } = useShop();

  // Sahifa ochiq turganda holatlarni tez-tez yangilaymiz
  useEffect(() => {
    loadOrders();
    const t = setInterval(() => document.visibilityState === 'visible' && loadOrders(), 10000);
    return () => clearInterval(t);
  }, [loadOrders]);

  if (ordersStatus === 'unauth') {
    return (
      <div className="container">
        <Empty icon="clock" title={t('title.history')} text={t('historyUnauth')} />
      </div>
    );
  }
  if (ordersStatus === 'loading' && !orders.length) {
    return (
      <div className="container">
        <div className="receipt skel" style={{ height: 260, marginTop: 4 }} />
      </div>
    );
  }
  if (ordersStatus === 'error' && !orders.length) {
    return (
      <div className="container">
        <Empty icon="info" title={t('loadFailed')} text={t('loadFailedText')} action={t('retry')} onAction={loadOrders} />
      </div>
    );
  }
  if (!orders.length) {
    return (
      <div className="container">
        <Empty
          icon="clock"
          title={t('noOrders')}
          text={t('noOrdersText')}
          action={t('startShopping')}
          onAction={() => go('home')}
        />
      </div>
    );
  }

  const active = orders.filter(isActive);
  const past = orders.filter((o) => !isActive(o));
  return (
    <div className="container history">
      {active.length > 0 && (
        <>
          <div className="section-head">
            <h2>{t('activeOrders', active.length)}</h2>
          </div>
          {active.map((o) => (
            <Receipt key={o.id} order={o} highlight={o.id === focusOrderId} />
          ))}
        </>
      )}
      {past.length > 0 && (
        <>
          <div className="section-head" style={{ marginTop: active.length ? 18 : 4 }}>
            <h2>{t('pastOrders', past.length)}</h2>
          </div>
          {past.map((o) => (
            <Receipt key={o.id} order={o} highlight={o.id === focusOrderId} />
          ))}
        </>
      )}
    </div>
  );
}
