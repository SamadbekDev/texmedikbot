import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { BottomBar } from '../components/ui.jsx';
import { API_BASE, formatPhone, moneyTxt, phoneValid } from '../lib/format.js';
import { apiProfile } from '../lib/profile.js';
import { storage } from '../lib/storage.js';
import { alertDialog, haptic, supports, tg } from '../lib/telegram.js';
import { getLang, t } from '../i18n/index.js';
import { useShop, useToast } from '../store.jsx';

// Xarita kutubxonasi faqat joylashuv yuborilganda yuklanadi
const LocationMap = lazy(() => import('../components/LocationMap.jsx'));

/**
 * Buyurtma kaliti: server shu kalit bilan kelgan buyurtmani faqat bir marta ochadi.
 * Yuborish uzilib qolsa, xuddi shu buyurtma bir soat ichida o'sha kalit bilan qayta ketadi (ilova qayta ochilsa ham).
 */
const KEY_TTL = 60 * 60000;
function orderKey(content) {
  const last = storage.get('orderTry', null);
  if (last?.content === content && Date.now() - last.at < KEY_TTL) return last.key;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  storage.set('orderTry', { key, content, at: Date.now() });
  return key;
}
const forgetOrderKey = () => storage.set('orderTry', null);

function Field({ label, required, error, errorText, children, id }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`} data-f={id}>
      <label htmlFor={`f-${id}`}>
        {label} {required && <b>*</b>}
      </label>
      {children}
      {errorText && <span className="field__err">{errorText}</span>}
    </div>
  );
}

export default function Checkout() {
  const { cartItems, cartCount, cartTotal, checkout: c, setCheckout, ordered, clearCart, go, loadCatalog } = useShop();
  const toast = useToast();
  const [errors, setErrors] = useState({});
  const [location, setLocation] = useState(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [addrBusy, setAddrBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);
  const canTgPhone = supports('6.9') && typeof tg?.requestContact === 'function';

  // Savat bo'sh bo'lsa — orqaga
  useEffect(() => {
    if (!cartItems.length && !submitting) go('cart');
  }, [cartItems.length, submitting, go]);

  // Serverda saqlangan raqam bo'lsa — avtomatik qo'yamiz
  useEffect(() => {
    if (c.phone) return;
    let alive = true;
    apiProfile().then((pr) => alive && pr?.phone && setCheckout({ phone: formatPhone(pr.phone) }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name) => (e) => {
    let v = e.target.value;
    if (name === 'phone' && !(e.nativeEvent.inputType || '').startsWith('delete')) v = formatPhone(v);
    setCheckout({ [name]: v });
    if (errors[name]) setErrors((er) => ({ ...er, [name]: false }));
  };

  // Raqam (va kontaktda ism bo'lsa — ism) ni formaga qo'yish
  const setPhone = (phone, name) => {
    if (!phone) return false;
    const patch = { phone: formatPhone(phone) };
    const n = (name || '').trim();
    if (n) patch.name = n.slice(0, 60);
    setCheckout(patch);
    setErrors((er) => ({ ...er, phone: false }));
    return true;
  };

  function requestTgPhone() {
    if (!canTgPhone) return alertDialog(t('tgOutdated'));
    tg.requestContact(async (ok, res) => {
      if (!ok) return toast(t('phoneNotShared'));
      const ct = res?.responseUnsafe?.contact;
      const ctName = ct ? [ct.first_name, ct.last_name].filter(Boolean).join(' ') : '';
      if (setPhone(ct?.phone_number, ctName)) {
        haptic('success');
        return toast(t(ctName ? 'phoneNameSet' : 'phoneSet'));
      }
      // Ba'zi ilovalarda raqam faqat botga keladi — serverdan so'raymiz
      for (let i = 0; i < 5; i++) {
        await new Promise((r) => setTimeout(r, 900));
        const pr = await apiProfile();
        if (pr?.phone && setPhone(pr.phone, pr.name)) {
          haptic('success');
          return toast(t('phoneSet'));
        }
      }
      toast(t('phoneManual'));
    });
  }

  // Koordinatani saqlash va manzil maydoniga ko'cha nomini qo'yish
  const geoSeq = useRef(0);
  async function applyLocation(loc) {
    setLocation(loc);
    const seq = ++geoSeq.current;
    setAddrBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/geocode?lat=${loc.lat}&lon=${loc.lon}&lang=${getLang()}`);
      const j = r.ok ? await r.json() : null;
      if (seq !== geoSeq.current) return; // eskirgan javob
      if (j?.address) {
        setCheckout({ address: j.address.slice(0, 250) });
        setErrors((er) => ({ ...er, address: false }));
      } else {
        toast(t('addressNotFound'));
      }
    } catch {
      if (seq === geoSeq.current) toast(t('addressNotFound'));
    } finally {
      if (seq === geoSeq.current) setAddrBusy(false);
    }
  }

  function requestGeo() {
    const done = (lat, lon) => {
      setGeoBusy(false);
      haptic('success');
      applyLocation({ lat: +lat.toFixed(6), lon: +lon.toFixed(6) });
    };
    const fail = () => {
      setGeoBusy(false);
      toast(t('locationFailed'));
    };
    setGeoBusy(true);
    const lm = supports('8.0') && tg?.LocationManager;
    if (lm) {
      const get = () =>
        lm.getLocation((loc) => {
          if (loc) return done(loc.latitude, loc.longitude);
          if (lm.isAccessRequested && !lm.isAccessGranted) {
            alertDialog(t('locationDenied'));
            lm.openSettings?.();
          }
          fail();
        });
      return lm.isInited ? get() : lm.init(get);
    }
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition((p) => done(p.coords.latitude, p.coords.longitude), fail, {
      enableHighAccuracy: true,
      timeout: 12000,
    });
  }

  function validate() {
    const er = { address: c.address.trim().length < 5, phone: !phoneValid(c.phone) };
    setErrors(er);
    const first = Object.keys(er).find((k) => er[k]);
    if (!first) return true;
    haptic('error');
    const el = formRef.current?.querySelector(`[data-f="${first}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => el?.querySelector('.input')?.focus({ preventScroll: true }), 300);
    return false;
  }

  async function submit(e) {
    e?.preventDefault();
    if (submitting || !validate()) return;
    const items = cartItems.map(({ p, qty }) => ({ id: p.id, qty }));
    const order = {
      items,
      delivery: {
        address: c.address.trim(),
        entrance: c.entrance.trim(),
        floor: c.floor.trim(),
        apt: c.apt.trim(),
        comment: c.comment.trim(),
      },
      name: c.name.trim(),
      phone: c.phone.trim(),
      payment: c.payment,
      location,
      clientTotal: cartTotal,
      lang: getLang(),
    };
    order.key = orderKey(JSON.stringify([items, order.delivery, order.name, order.phone, order.payment, location]));
    setSubmitting(true);
    try {
      const r = await fetch(API_BASE + '/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: tg?.initData || '', order }),
      });
      const res = await r.json().catch(() => null);
      if (r.status === 409) await loadCatalog(); // narx o'zgargan — ekrandagi summani yangilaymiz
      if (!r.ok) throw Object.assign(new Error(res?.error || 'HTTP ' + r.status), { user: !!res?.error });
      forgetOrderKey();
      haptic('success');
      ordered(res || {});
    } catch (err) {
      // Zaxira yo'l: mini app bot klaviaturasidan ochilgan bo'lsa — sendData orqali botga yuboramiz
      if (!err.user && tg?.initData && tg.sendData && !tg.initDataUnsafe?.query_id) {
        const compact = JSON.stringify({
          v: 1,
          i: items.map((x) => [x.id, x.qty]),
          d: order.delivery,
          n: order.name,
          p: order.phone,
          pay: order.payment,
          l: order.location,
          g: order.lang,
          k: order.key,
        });
        if (compact.length < 4000) {
          forgetOrderKey();
          clearCart();
          tg.sendData(compact); // ilova yopiladi, tasdiq bot chatida keladi
          return;
        }
      }
      setSubmitting(false);
      haptic('error');
      alertDialog(err.user ? err.message : t('orderFailed'));
    }
  }

  if (!cartItems.length) return null;

  return (
    <>
      <div className="container checkout">
        <form ref={formRef} onSubmit={submit} noValidate autoComplete="on">
          <section className="card-block">
            <h3 className="card-block__title">
              <span className="ic"><Icon name="pin" /></span>{t('deliveryAddress')}
            </h3>
            <Field id="address" label={t('address')} required error={errors.address} errorText={t('addressErr')}>
              <textarea
                className="input"
                id="f-address"
                rows={2}
                maxLength={250}
                placeholder={t('addressPh')}
                autoComplete="street-address"
                value={c.address}
                onChange={set('address')}
              />
            </Field>
            <div className="grid-3">
              <Field id="entrance" label={t('entrance')}>
                <input className="input" id="f-entrance" inputMode="numeric" maxLength={10} placeholder="—" value={c.entrance} onChange={set('entrance')} />
              </Field>
              <Field id="floor" label={t('floor')}>
                <input className="input" id="f-floor" inputMode="numeric" maxLength={10} placeholder="—" value={c.floor} onChange={set('floor')} />
              </Field>
              <Field id="apt" label={t('apt')}>
                <input className="input" id="f-apt" maxLength={20} placeholder="—" value={c.apt} onChange={set('apt')} />
              </Field>
            </div>
            <Field id="comment" label={t('courierComment')}>
              <textarea
                className="input"
                id="f-comment"
                rows={2}
                maxLength={300}
                placeholder={t('courierCommentPh')}
                value={c.comment}
                onChange={set('comment')}
              />
            </Field>
            {!location ? (
              <button type="button" className="btn btn--ghost btn--block geo-btn" onClick={requestGeo} disabled={geoBusy}>
                {geoBusy ? (
                  <>
                    <span className="spinner" style={{ borderColor: 'var(--line)', borderTopColor: 'var(--accent)' }} /> {t('locating')}
                  </>
                ) : (
                  <>
                    <Icon name="pin" /> {t('sendLocation')}
                  </>
                )}
              </button>
            ) : (
              <div className="map-wrap">
                <Suspense fallback={<div className="map-box" />}>
                  <LocationMap lat={location.lat} lon={location.lon} onChange={applyLocation} />
                </Suspense>
                <div className="map-meta">
                  <span className="map-hint">
                    {addrBusy ? (
                      <>
                        <span className="spinner" /> {t('addressLocating')}
                      </>
                    ) : (
                      t('mapHint')
                    )}
                  </span>
                  <button type="button" className="map-remove" onClick={() => setLocation(null)}>
                    {t('remove')}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="card-block">
            <h3 className="card-block__title">
              <span className="ic"><Icon name="user" /></span>{t('recipient')}
            </h3>
            <Field id="name" label={t('name')}>
              <input className="input" id="f-name" maxLength={60} placeholder={t('namePh')} autoComplete="name" value={c.name} onChange={set('name')} />
            </Field>
            <Field id="phone" label={t('phone')} required error={errors.phone} errorText={t('phoneErr')}>
              <input
                className="input"
                id="f-phone"
                type="tel"
                inputMode="tel"
                maxLength={20}
                placeholder="+998 __ ___ __ __"
                autoComplete="tel"
                value={c.phone}
                onChange={set('phone')}
              />
              {canTgPhone && (
                <button type="button" className="btn btn--soft btn--block tg-phone-btn" onClick={requestTgPhone}>
                  <Icon name="tg" /> {t('useTgPhone')}
                </button>
              )}
            </Field>
          </section>

          <section className="card-block">
            <h3 className="card-block__title">
              <span className="ic"><Icon name="card" /></span>{t('payment')}
            </h3>
            <div className="pay-options" role="radiogroup">
              {[
                ['card', 'card', t('card'), t('cardSub')],
                ['cash', 'cash', t('cash'), t('cashSub')],
              ].map(([v, icon, title, sub]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={c.payment === v}
                  className={`pay ${c.payment === v ? 'is-active' : ''}`}
                  onClick={() => {
                    haptic('select');
                    setCheckout({ payment: v });
                  }}
                >
                  <span className="pay__ic"><Icon name={icon} /></span>
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="card-block summary">
            <h3 className="card-block__title">
              <span className="ic"><Icon name="bill" /></span>{t('order')}
            </h3>
            <details>
              <summary>{t('productList')} ({cartCount}) ▾</summary>
              {cartItems.map(({ p, qty }) => (
                <div className="summary__line" key={p.id}>
                  <span>{p.name} × {qty}</span>
                  <span>{moneyTxt(p.price * qty)}</span>
                </div>
              ))}
            </details>
            <div className="summary__line">
              <span>{t('products')}</span>
              <span>{moneyTxt(cartTotal)}</span>
            </div>
            <div className="summary__line">
              <span>{t('payment')}</span>
              <span>{t(c.payment === 'card' ? 'card' : 'cash')}</span>
            </div>
            <div className="summary__total">
              <span>{t('total')}</span>
              <strong>{moneyTxt(cartTotal)}</strong>
            </div>
            <p className="note">
              <Icon name="info" />
              <span>{t('deliveryNote')}</span>
            </p>
          </section>
        </form>
      </div>

      <BottomBar label={t('total')} total={moneyTxt(cartTotal)} noTabbar>
        <button type="button" className="btn btn--grad btn--lg" onClick={submit} disabled={submitting}>
          {submitting ? (
            <>
              <span className="spinner" /> {t('sending')}
            </>
          ) : (
            t('confirmOrder')
          )}
        </button>
      </BottomBar>
    </>
  );
}
