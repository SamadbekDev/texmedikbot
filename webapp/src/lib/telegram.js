// Telegram WebApp bilan ishlash uchun yordamchilar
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

function applyTheme() {
  document.documentElement.dataset.theme = tg?.colorScheme === 'dark' ? 'dark' : 'light';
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
