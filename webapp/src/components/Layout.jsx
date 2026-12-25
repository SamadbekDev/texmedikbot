import Icon from './Icon.jsx';
import LangMenu from './LangMenu.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { useShop } from '../store.jsx';
import { haptic, insideTelegram } from '../lib/telegram.js';
import { logoutAdmin } from '../lib/profile.js';
import { t } from '../i18n/index.js';

export function TopBar() {
  const { page: view, isAdmin, setIsAdmin, go } = useShop();
  const isPage = view !== 'home';
  return (
    <header className={`topbar ${isPage ? 'is-page' : ''}`}>
      <div className="container topbar__inner">
        <div className="brand">
          <span className="brand__logo" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
            </svg>
          </span>
          <div className="brand__text">
            <strong>TexMedik</strong>
            <small>{t('tagline')}</small>
          </div>
        </div>
        {view === 'admin' && (
          <button type="button" className="topbar__back" onClick={() => go('home')} aria-label={t('backToShop')}>
            <Icon name="chevron" />
          </button>
        )}
        {/* Telegramda o'zining «Orqaga» tugmasi bor */}
        {view === 'checkout' && !insideTelegram() && (
          <button type="button" className="topbar__back" onClick={() => go('cart')} aria-label={t('backToCart')}>
            <Icon name="chevron" />
          </button>
        )}
        <h1 className="topbar__title">{isPage && t('title.' + view)}</h1>
        <ThemeToggle />
        <LangMenu />
        {view === 'admin' && isAdmin && !insideTelegram() && (
          <button type="button" className="topbar__logout" aria-label={t('signOut')} onClick={() => logoutAdmin().then(() => setIsAdmin(false))}>
            <Icon name="logout" /> <span>{t('signOut')}</span>
          </button>
        )}
        {/* faqat adminga: brauzerda birinchi marta bot xabaridagi havola yoki ?page=admin orqali kiriladi */}
        {isAdmin && view === 'home' && (
          <button type="button" className="admin-btn" onClick={() => go('admin')} aria-label={t('title.admin')}>
            <Icon name="chart" />
          </button>
        )}
      </div>
    </header>
  );
}

function Badge({ n }) {
  if (!n) return null;
  // key o'zgarganda animatsiya qayta ishlaydi
  return (
    <b className="badge bump" key={n}>
      {n > 99 ? '99+' : n}
    </b>
  );
}

export function TabBar() {
  const { view, go, cartCount, fav, byId, activeOrders } = useShop();
  const favCount = fav.filter((id) => byId.has(id)).length;
  const tabs = [
    { id: 'home', icon: 'home', label: t('tab.home') },
    { id: 'fav', icon: 'heart', label: t('tab.fav'), badge: favCount },
    { id: 'history', icon: 'clock', label: t('tab.history'), badge: activeOrders },
    { id: 'cart', icon: 'cart', label: t('tab.cart'), badge: cartCount },
  ];
  return (
    <nav className="tabbar">
      <div className="container tabbar__inner">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-tab={tab.id}
            className={`tab ${view === tab.id ? 'is-active' : ''}`}
            onClick={() => {
              haptic('select');
              go(tab.id);
            }}
          >
            <span className="tab__icon">
              <Icon name={tab.icon} />
            </span>
            <span>{tab.label}</span>
            <Badge n={tab.badge} />
          </button>
        ))}
      </div>
    </nav>
  );
}
