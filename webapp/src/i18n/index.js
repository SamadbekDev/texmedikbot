// Til boshqaruvi. t() joriy tildagi matnni qaytaradi; til o'zgarganda ShopProvider
// (useLang orqali) barcha komponentlarni qayta chizadi.
import { useSyncExternalStore } from 'react';
import DICT from './dict.js';
import { storage } from '../lib/storage.js';
import { tgUser } from '../lib/telegram.js';

// Tartib dict.js dagi massivlar tartibi bilan bir xil
export const LANGS = [
  { id: 'uz', name: "O'zbekcha", locale: 'uz-UZ' },
  { id: 'ru', name: 'Русский', locale: 'ru-RU' },
  { id: 'en', name: 'English', locale: 'en-GB' },
];
const isLang = (l) => LANGS.some((x) => x.id === l);

// Avval tanlangan til → Telegram tili → o'zbekcha
function detect() {
  const saved = storage.get('lang', null);
  if (isLang(saved)) return saved;
  const code = (tgUser()?.language_code || '').slice(0, 2).toLowerCase();
  return isLang(code) ? code : 'uz';
}

let lang = detect();
const listeners = new Set();

export const getLang = () => lang;
export const getLocale = () => LANGS.find((x) => x.id === lang).locale;

export function t(key, ...args) {
  const v = DICT[key]?.[LANGS.findIndex((x) => x.id === lang)];
  if (v === undefined) return key;
  return typeof v === 'function' ? v(...args) : v;
}

/** Alohida yuklanadigan bo'limlar (admin panel) o'z matnlarini qo'shadi */
export const addTexts = (dict) => Object.assign(DICT, dict);

function applyDocument() {
  document.documentElement.lang = lang;
  document.title = t('docTitle');
}
applyDocument();

export function setLang(next) {
  if (!isLang(next)) return;
  storage.set('lang', next);
  if (next === lang) return;
  lang = next;
  applyDocument();
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const useLang = () => useSyncExternalStore(subscribe, getLang);
