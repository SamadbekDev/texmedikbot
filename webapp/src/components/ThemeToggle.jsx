import { useSyncExternalStore } from 'react';
import Icon from './Icon.jsx';
import { canPickTheme, currentTheme, setTheme } from '../lib/telegram.js';
import { t } from '../i18n/index.js';

const subscribe = (cb) => {
  window.addEventListener('themechange', cb);
  return () => window.removeEventListener('themechange', cb);
};

/** Yorug'/tungi mavzu tugmasi — faqat brauzerda */
export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, currentTheme) === 'dark';
  if (!canPickTheme) return null;
  const label = t(dark ? 'themeLight' : 'themeDark');
  return (
    <button type="button" className="theme-btn" aria-label={label} title={label} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}
