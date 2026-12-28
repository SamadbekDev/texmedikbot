// Telegram WebApp bilan ishlash uchun yordamchilar
import { storage } from './storage.js';

export const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;

export const supports = (v) => !!(tg && tg.isVersionAtLeast && tg.isVersionAtLeast(v));
export const insideTelegram = () => !!(tg && tg.initData);

export function haptic(type = 'light') {
  try {
    if (!tg?.HapticFeedback) return;
    if (type === 'select') tg.HapticFeedback.selectionChanged();
    else if (['success', 'error', 'warning'].includes(type)) tg.HapticFeedback.notificationOccurred(type);
    else tg.HapticFeedback.impactOccurred(type);
  } catch {}
}

export function confirmDialog(msg) {
  return new Promise((resolve) => {
    if (tg && supports('6.2') && tg.showConfirm) tg.showConfirm(msg, (ok) => resolve(!!ok));
    else resolve(window.confirm(msg));
  });
}

export function alertDialog(msg) {
  if (tg && supports('6.2') && tg.showAlert) tg.showAlert(msg);
  else window.alert(msg);
}

const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// Telegram skripti oddiy brauzerda ham yuklanadi, lekin u yerda platform = 'unknown' va mavzu doim 'light'
const inTelegramApp = !!tg && tg.platform !== 'unknown';
const systemDark = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : undefined;

// Brauzerda foydalanuvchi mavzuni o'zi tanlay oladi; Telegramda mavzuni Telegram belgilaydi
export const canPickTheme = !inTelegramApp;
export const currentTheme = () => document.documentElement.dataset.theme;
export function setTheme(theme) {
  storage.set('theme', theme);
  applyTheme();
}

export function applyTheme() {
  const picked = canPickTheme && storage.get('theme', null); // tanlanmagan bo'lsa — qurilma mavzusi
  const dark = inTelegramApp ? tg.colorScheme === 'dark' : picked ? picked === 'dark' : !!systemDark?.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  window.dispatchEvent(new Event('themechange'));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cssVar('--bg'));
  if (!tg) return;
  try {
    if (supports('6.1')) {
      tg.setHeaderColor(cssVar('--bg'));
      tg.setBackgroundColor(cssVar('--bg'));
    }
    if (supports('7.10') && tg.setBottomBarColor) tg.setBottomBarColor(cssVar('--surface'));
  } catch {}
}

export function initTelegram() {
  applyTheme();
  if (!inTelegramApp) systemDark?.addEventListener?.('change', applyTheme); // brauzerda tizim mavzusiga ergashadi
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    if (supports('7.7') && tg.disableVerticalSwipes) tg.disableVerticalSwipes();
    tg.onEvent('themeChanged', applyTheme);
  } catch (e) {
    console.warn(e);
  }
}

/** Havolani Telegram orqali ochish; oddiy brauzerda false — havola o'zi ishlaydi */
export function openExternal(url) {
  if (!insideTelegram()) return false;
  try {
    if (/^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
    else tg.openLink(url);
    return true;
  } catch {
    return false;
  }
}

export const tgUser = () => tg?.initDataUnsafe?.user || null;
