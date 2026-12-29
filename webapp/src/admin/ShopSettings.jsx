import { Suspense, lazy, useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Empty } from '../components/ui.jsx';
import { formatPhone, phoneValid } from '../lib/format.js';
import { currentLocation } from '../lib/location.js';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop, useToast } from '../store.jsx';
import { adminApi } from './lib.js';
import { LangInputs } from './ProductForm.jsx';

const LocationMap = lazy(() => import('../components/LocationMap.jsx'));

const MAX_PHONES = 5;
const START = { lat: 41.2995, lon: 69.2401 }; // joy hali tanlanmagan bo'lsa xarita Toshkentdan ochiladi

/** Do'kon ma'lumotlari: telefonlar, manzil, xaritadagi joy, ish vaqti */
export default function ShopSettings() {
  const { loadCatalog } = useShop();
  const toast = useToast();
  const [saved, setSaved] = useState(null);
  const [f, setF] = useState(null);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  const show = (d) => {
    setSaved(d);
    setF(d);
    setMapOpen(!!d.point);
  };
  const load = () => {
    setError('');
    adminApi('shop').then(show, (e) => setError(e.message));
  };
  useEffect(load, []);

  if (error) return <Empty icon="info" title={t('loadFailed')} text={error} action={t('retry')} onAction={load} />;
  if (!f) return <div className="admin-loading"><span className="spinner" /></div>;

  const patch = (p) => {
    setF((x) => ({ ...x, ...p }));
    setErrors({});
  };
  const setPhone = (i, v) => patch({ phones: f.phones.map((x, n) => (n === i ? v : x)) });
  const setDay = (i, v) => patch({ week: f.week.map((x, n) => (n === i ? v : x)) });
  const changed = JSON.stringify(f) !== JSON.stringify(saved);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const phones = f.phones.filter((x) => x.trim());
    const er = {
      phones: !phones.length || phones.some((x) => !phoneValid(x)),
      address: !f.address.uz?.trim(),
      week: f.week.some((x) => x && !(x.open && x.close && x.open < x.close)),
    };
    setErrors(er);
    if (er.phones || er.address || er.week) {
      haptic('error');
      return setTimeout(() => document.querySelector('.shop-form .has-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }
    // Manzil faqat o'zbekchada almashtirilsa, rus va ingliz mijozlar eskisiga borib qolmasin
    const old = ['ru', 'en'].filter((l) => f.address[l] && f.address[l] === saved.address[l]);
    if (f.address.uz !== saved.address.uz && old.length && !(await confirmDialog(t('adm.shopOldAddress', old.map((x) => x.toUpperCase()).join(', '))))) return;
    setBusy(true);
    try {
      show(await adminApi('shop/save', { shop: { ...f, phones } }));
      loadCatalog();
      haptic('success');
      toast(t('adm.saved'));
    } catch (err) {
      haptic('error');
      alertDialog(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function locate() {
    setLocating(true);
    const point = await currentLocation();
    setLocating(false);
    if (!point) return toast(t('locationFailed'));
    haptic('success');
    patch({ point });
    setMapOpen(true);
  }

  return (
    <form className="shop-form" onSubmit={submit} noValidate>
      <section className={`card-block ${errors.phones ? 'has-error' : ''}`}>
        <h3 className="card-block__title"><span className="ic"><Icon name="phone" /></span>{t('phones')}</h3>
        {f.phones.map((phone, i) => (
          <div className="phone-row" key={i}>
            <input
              className="input"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="+998 __ ___ __ __"
              aria-label={`${t('phone')} ${i + 1}`}
              value={phone}
              onChange={(e) => setPhone(i, (e.nativeEvent.inputType || '').startsWith('delete') ? e.target.value : formatPhone(e.target.value))}
            />
            {f.phones.length > 1 && (
              <button type="button" aria-label={`${t('remove')}: ${phone}`} onClick={() => patch({ phones: f.phones.filter((_, n) => n !== i) })}>
                <Icon name="trash" />
              </button>
            )}
          </div>
        ))}
        {errors.phones && <p className="form-error">{t('phoneErr')}</p>}
        {f.phones.length < MAX_PHONES && (
          <button type="button" className="btn btn--ghost btn--block" onClick={() => patch({ phones: [...f.phones, ''] })}>
            <Icon name="plus" /> {t('adm.addPhone')}
          </button>
        )}
        <p className="admin__hint">{t('adm.phonesHint')}</p>
      </section>

      <section className="card-block">
        <h3 className="card-block__title"><span className="ic"><Icon name="pin" /></span>{t('adm.location')}</h3>
        <LangInputs id="address" label={t('address')} value={f.address} maxLength={200} multiline error={errors.address} onChange={(address) => patch({ address })} />
        <p className="admin__hint">{t(f.point ? 'adm.pointSet' : 'adm.pointDefault')}</p>
        {mapOpen && (
          <Suspense fallback={<div className="map-box" />}>
            <LocationMap {...(f.point || START)} onChange={(point) => patch({ point })} />
          </Suspense>
        )}
        <div className="grid-2 map-actions">
          <button type="button" className="btn btn--soft" onClick={locate} disabled={locating}>
            {locating ? <span className="spinner" /> : <Icon name="pin" />} {t('adm.hereNow')}
          </button>
          {!mapOpen ? (
            <button type="button" className="btn btn--ghost" onClick={() => setMapOpen(true)}>{t('adm.pickOnMap')}</button>
          ) : (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                patch({ point: null });
                setMapOpen(false);
              }}
            >
              {t('adm.pointReset')}
            </button>
          )}
        </div>
      </section>

      <section className={`card-block ${errors.week ? 'has-error' : ''}`}>
        <h3 className="card-block__title"><span className="ic"><Icon name="clock" /></span>{t('hours')}</h3>
        {f.week.map((x, i) => (
          <div className={`day-row ${x ? 'is-open' : ''}`} key={i}>
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={!!x}
                // yoqilganda eng yaqin ish kunining vaqti qo'yiladi
                onChange={(e) => setDay(i, e.target.checked ? { ...(f.week.slice(0, i).reverse().find(Boolean) || f.week.find(Boolean) || { open: '10:00', close: '17:00' }) } : null)}
              />
              <i aria-hidden="true" />
              <strong>{t('adm.day' + i)}</strong>
            </label>
            {x ? (
              <div className={`day-row__time ${errors.week && !(x.open < x.close) ? 'has-error' : ''}`}>
                <input type="time" className="input" aria-label={`${t('adm.day' + i)}: ${t('adm.opens')}`} value={x.open} onChange={(e) => setDay(i, { ...x, open: e.target.value })} />
                <span>–</span>
                <input type="time" className="input" aria-label={`${t('adm.day' + i)}: ${t('adm.closes')}`} value={x.close} onChange={(e) => setDay(i, { ...x, close: e.target.value })} />
              </div>
            ) : (
              <span className="day-row__off">{t('adm.dayOff')}</span>
            )}
          </div>
        ))}
        {errors.week && <p className="form-error">{t('adm.hoursErr')}</p>}
      </section>

      <button type="submit" className="btn btn--grad btn--lg btn--block shop-form__save" disabled={busy || !changed}>
        {busy ? <span className="spinner" /> : <Icon name="check" />} {t('adm.save')}
      </button>
    </form>
  );
}
