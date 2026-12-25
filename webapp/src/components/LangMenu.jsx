import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { useShop } from '../store.jsx';
import { haptic } from '../lib/telegram.js';
import { LANGS, t } from '../i18n/index.js';

// Bayroqlar SVG da: Windows bayroq emojilarini ko'rsatmaydi. Doira shakli CSS orqali beriladi.
const FLAGS = {
  uz: (
    <>
      <path fill="#fff" d="M0 0h24v24H0z" />
      <path fill="#0099b5" d="M0 0h24v7.500H0z" />
      <path fill="#1eb53a" d="M0 16.500h24V24H0z" />
      <path fill="#ce1126" d="M0 7.500h24v.9H0zM0 15.600h24v.9H0z" />
      <circle cx="7.500" cy="4.300" r="2.300" fill="#fff" />
      <circle cx="8.400" cy="4.300" r="2.100" fill="#0099b5" />
      <g fill="#fff">
        <circle cx="12" cy="5.800" r=".55" />
        <circle cx="14" cy="5.800" r=".55" />
        <circle cx="16" cy="5.800" r=".55" />
        <circle cx="14" cy="4.200" r=".55" />
        <circle cx="16" cy="4.200" r=".55" />
        <circle cx="16" cy="2.600" r=".55" />
      </g>
    </>
  ),
  ru: (
    <>
      <path fill="#fff" d="M0 0h24v8H0z" />
      <path fill="#0039a6" d="M0 8h24v8H0z" />
      <path fill="#d52b1e" d="M0 16h24v8H0z" />
    </>
  ),
  en: (
    <>
      <path fill="#fff" d="M0 0h24v24H0z" />
      <path fill="#d02f44" d="M0 0h24v2.670H0zM0 5.330h24V8H0zM0 10.670h24v2.670H0zM0 16h24v2.670H0zM0 21.330h24V24H0z" />
      <path fill="#46467f" d="M0 0h12.500v13.340H0z" />
      <g fill="#fff">
        <circle cx="4.500" cy="5" r=".8" />
        <circle cx="7.500" cy="3" r=".8" />
        <circle cx="10.300" cy="5" r=".8" />
        <circle cx="7.500" cy="7" r=".8" />
        <circle cx="4.500" cy="9.500" r=".8" />
        <circle cx="10.300" cy="9.500" r=".8" />
      </g>
    </>
  ),
};

const Flag = ({ id }) => (
  <span className="flag" aria-hidden="true">
    <svg viewBox="0 0 24 24">{FLAGS[id]}</svg>
  </span>
);

/** Tashqariga bosish faqat oynani yopadi — ostidagi mahsulot yoki tugma ishga tushmaydi */
export function useOutsideClose(ref, open, close) {
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [ref, open, close]);
}

/** Til tanlash: bayroqli tugma va uning ostida ochiladigan kichik oyna */
export default function LangMenu() {
  const { lang, sheet, openSheet, closeSheet, changeLang } = useShop();
  const open = sheet === 'lang';
  const ref = useRef(null);

  useOutsideClose(ref, open, closeSheet);

  return (
    <div className="lang" ref={ref}>
      <button
        type="button"
        className="lang__btn"
        aria-expanded={open}
        aria-label={`${t('language')}: ${LANGS.find((l) => l.id === lang).name}`}
        onClick={() => {
          haptic('light');
          if (open) closeSheet();
          else openSheet('lang');
        }}
      >
        <Flag id={lang} />
      </button>
      <div className={`lang__menu ${open ? 'is-open' : ''}`} role="group" aria-label={t('language')} inert={!open}>
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            lang={l.id}
            className={`lang__item ${l.id === lang ? 'is-active' : ''}`}
            aria-pressed={l.id === lang}
            onClick={() => {
              haptic('select');
              if (l.id !== lang) changeLang(l.id);
              closeSheet();
            }}
          >
            <Flag id={l.id} />
            <span>{l.name}</span>
            {l.id === lang && <Icon name="check" />}
          </button>
        ))}
      </div>
    </div>
  );
}
