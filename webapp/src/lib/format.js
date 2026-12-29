import { t } from '../i18n/index.js';

export const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const moneyTxt = (n) => `${fmt(n)} ${t('currency')}`;

// +998 90 123 45 67 ko'rinishiga keltirish
export function formatPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length <= 9 && !d.startsWith('998')) d = '998' + d;
  if (!d.startsWith('998')) return '+' + d.slice(0, 15);
  d = d.slice(0, 12);
  const parts = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 8), d.slice(8, 10), d.slice(10, 12)].filter(Boolean);
  return '+' + parts.join(' ');
}

export function phoneValid(v) {
  const d = String(v || '').replace(/\D/g, '');
  return d.startsWith('998') ? d.length === 12 : d.length >= 9 && d.length <= 15;
}

export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

/** Admin yuklagan rasm va storislar API serverida turadi, qolganlari — ilova bilan birga */
export const imgSrc = (src) => (API_BASE && /^(img\/uploads|stories)\//.test(src) ? `${API_BASE}/${src}` : src);
