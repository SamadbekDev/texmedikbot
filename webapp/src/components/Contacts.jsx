import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Sheet } from './BottomSheet.jsx';
import { useOutsideClose } from './LangMenu.jsx';
import { useShop, useToast } from '../store.jsx';
import { API_BASE, formatPhone, phoneValid } from '../lib/format.js';
import { apiProfile } from '../lib/profile.js';
import { alertDialog, haptic, openExternal, tg } from '../lib/telegram.js';
import { t } from '../i18n/index.js';

const SOCIALS = ['telegram', 'instagram', 'facebook'];
const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Tashqi havola: Telegram ichida ilovaning o'zi yopilib qolmasdan ochiladi */
function External({ href, children, ...rest }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => openExternal(href) && e.preventDefault()} {...rest}>
      {children}
    </a>
  );
}

/** Hozir (Toshkent vaqti bilan) ochiqmi */
function isOpen(hours) {
  const now = new Date(Date.now() + 5 * 3600000); // UTC+5
  const day = now.getUTCDay() || 7;
  const time = now.toISOString().slice(11, 16);
  return hours.some((x) => x.from <= day && day <= x.to && x.open <= time && time < x.close);
}

function Hours({ hours, lang }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);
  const open = isOpen(hours);
  return (
    <div className="contacts__hours" role="group" aria-label={t('hours')}>
      <span className="contacts__ic"><Icon name="clock" /></span>
      <span>
        {hours.map((x) => (
          <span className="contacts__time" key={x.from}>
            <b>{x.days[lang]}</b> {x.open}–{x.close}
          </span>
        ))}
      </span>
      <span className={`contacts__state ${open ? 'is-open' : ''}`}>{t(open ? 'openNow' : 'closedNow')}</span>
    </div>
  );
}

/** Bosh sahifa tepasidagi aloqa qatori: manzil, ish vaqti, telefonlar, qo'ng'iroq so'rash, ijtimoiy tarmoqlar */
export default function Contacts() {
  const { shop, lang, sheet, openSheet, closeSheet } = useShop();
  const toast = useToast();
  const ref = useRef(null);
  const open = sheet === 'phones';
  useOutsideClose(ref, open, closeSheet);
  if (!shop) return null;

  const address = shop.address[lang] || shop.address.uz;
  const copy = async (phone) => {
    try {
      await navigator.clipboard.writeText(phone);
      haptic('success');
      toast(t('phoneCopied'));
    } catch {
      alertDialog(phone); // nusxalashga ruxsat yo'q — raqamni belgilab olish mumkin
    }
    closeSheet();
  };

  return (
    <>
      <section className="contacts" aria-label={t('contacts')}>
        <External className="contacts__address" href={`https://yandex.uz/maps/?text=${encodeURIComponent(shop.address.ru || address)}`}>
          <span className="contacts__ic"><Icon name="pin" /></span>
          <span>{address}</span>
        </External>
        {shop.hours?.length > 0 && <Hours hours={shop.hours} lang={lang} />}
        <div className="contacts__phone" ref={ref}>
          <button
            type="button"
            className="contacts__toggle"
            aria-expanded={open}
            onClick={() => {
              haptic('light');
              if (open) closeSheet();
              else openSheet('phones');
            }}
          >
            <span className="contacts__ic"><Icon name="phone" /></span>
            <strong>{shop.phones[0]}</strong>
            <Icon name="chevron" className="contacts__chevron" />
          </button>
          <div className={`lang__menu contacts__menu ${open ? 'is-open' : ''}`} role="group" aria-label={t('phones')} inert={!open}>
            {shop.phones.map((phone) => (
              <div className="contacts__row" key={phone}>
                <a className="lang__item" href={telHref(phone)} onClick={() => setTimeout(closeSheet, 200)}>
                  <Icon name="phone" /> <span>{phone}</span>
                </a>
                <button type="button" className="contacts__copy" aria-label={`${t('copy')}: ${phone}`} onClick={() => copy(phone)}>
                  <Icon name="copy" />
                </button>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="btn btn--soft contacts__call"
          onClick={() => {
            haptic('light');
            openSheet('call');
          }}
        >
          {t('call.button')}
        </button>
        <div className="contacts__social">
          {SOCIALS.filter((id) => shop[id]).map((id) => (
            <External key={id} href={shop[id]} aria-label={id[0].toUpperCase() + id.slice(1)}>
              <Icon name={id} />
            </External>
          ))}
        </div>
      </section>
      <CallSheet open={sheet === 'call'} onClose={closeSheet} />
    </>
  );
}

/** «Qo'ng'iroq so'rash» — ism va raqam adminlarga bot orqali boradi */
function CallSheet({ open, onClose }) {
  const { checkout, setCheckout, lang } = useShop();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const { name, phone } = checkout;

  // Raqam avval botda ulashilgan bo'lsa — tayyor turadi
  const empty = useRef(true);
  empty.current = !phone;
  useEffect(() => {
    if (!open) return;
    setError(false);
    if (empty.current) apiProfile().then((pr) => pr?.phone && empty.current && setCheckout({ phone: formatPhone(pr.phone) }));
  }, [open, setCheckout]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!phoneValid(phone)) {
      setError(true);
      haptic('error');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(API_BASE + '/api/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: tg?.initData || '', name: name.trim(), phone, lang }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error || t('error'));
      haptic('success');
      toast(t('call.sent'));
      onClose();
    } catch (err) {
      haptic('error');
      alertDialog(err instanceof TypeError ? t('loadFailedText') : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title={t('call.title')} onClose={onClose}>
      <form className="call-form" noValidate onSubmit={submit}>
        <p>{t('call.text')}</p>
        <div className="field">
          <label htmlFor="call-name">{t('call.name')}</label>
          <input id="call-name" className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => setCheckout({ name: e.target.value })} />
        </div>
        <div className={`field ${error ? 'has-error' : ''}`}>
          <label htmlFor="call-phone">{t('phone')} <b>*</b></label>
          <input
            id="call-phone"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+998 __ ___ __ __"
            value={phone}
            onChange={(e) => {
              const deleting = (e.nativeEvent.inputType || '').startsWith('delete');
              setCheckout({ phone: deleting ? e.target.value : formatPhone(e.target.value) });
              setError(false);
            }}
          />
          <span className="field__err">{t('phoneErr')}</span>
        </div>
        <button type="submit" className="btn btn--grad btn--lg btn--block" disabled={busy}>
          <Icon name="phone" /> {t('call.submit')}
        </button>
      </form>
    </Sheet>
  );
}
