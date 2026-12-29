import { useCallback, useEffect, useState } from 'react';
import './texts.js';
import './admin.css';
import Icon from '../components/Icon.jsx';
import { Empty } from '../components/ui.jsx';
import { storage } from '../lib/storage.js';
import { haptic, insideTelegram } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';
import { adminApi } from './lib.js';
import Downloads from './Downloads.jsx';
import Stats from './Stats.jsx';
import Products from './Products.jsx';
import Categories from './Categories.jsx';
import Admins from './Admins.jsx';
import StoriesAdmin from './StoriesAdmin.jsx';
import ShopSettings from './ShopSettings.jsx';
import Login from './Login.jsx';

const TABS = [
  { id: 'stats', icon: 'chart' },
  { id: 'products', icon: 'box' },
  { id: 'categories', icon: 'folder' },
  { id: 'stories', icon: 'video' },
  { id: 'shop', icon: 'store' },
  { id: 'admins', icon: 'user' },
];

// Mahsulot formasidan qaytganda ochiq bo'lim va filtr joyida qolsin
const savedTab = storage.get('adminTab', 'stats');
const memo = { tab: TABS.some((x) => x.id === savedTab) ? savedTab : 'stats', data: null };
export const productFilter = { q: '', cat: 'all', scroll: 0 };

export default function Admin() {
  const { view, isAdmin, go, loadCatalog } = useShop();
  const [tab, setTabState] = useState(memo.tab);
  const [data, setDataState] = useState(memo.data);
  const [error, setError] = useState('');

  const setTab = (id) => {
    storage.set('adminTab', id);
    setTabState((memo.tab = id));
  };
  const setData = useCallback((d) => setDataState((memo.data = d)), []);
  const load = useCallback(() => {
    setError('');
    adminApi('catalog').then(setData, (e) => setError(e.message));
  }, [setData]);
  const formOpen = view === 'adminEdit'; // modal yopilganda ro'yxat yangilanadi
  useEffect(() => {
    if (!isAdmin) setData(null); // chiqqandan keyin narxlar xotirada qolmasin
    else if (!formOpen) load();
  }, [isAdmin, formOpen, load, setData]);

  if (isAdmin === null) return <Loading />;
  if (!isAdmin && !insideTelegram()) return <Login />;
  if (!isAdmin) {
    return (
      <div className="container">
        <Empty icon="user" title={t('adm.noAccess')} text={t('adm.noAccessText')} action={t('backToShop')} onAction={() => go('home')} />
      </div>
    );
  }

  // Katalog o'zgardi: admin ro'yxati ham, do'konning o'zi ham yangilanadi
  const onChanged = (next) => {
    setData(next);
    loadCatalog();
  };

  return (
    <div className="container admin">
      <div className="seg" role="tablist">
        {TABS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            className={tab === x.id ? 'is-active' : ''}
            onClick={() => {
              haptic('select');
              setTab(x.id);
            }}
          >
            <Icon name={x.icon} />
            <span>{t('adm.' + x.id)}</span>
          </button>
        ))}
      </div>

      {/* Telegram oynasida fayl yuklab bo'lmaydi — u yerda bot /hisobot orqali yuboradi */}
      {tab === 'stats' && !insideTelegram() && <Downloads />}
      {tab === 'stats' && (
        <Stats
          onFillCosts={() => {
            Object.assign(productFilter, { q: '', cat: 'noCost' });
            setTab('products');
          }}
        />
      )}
      {(tab === 'products' || tab === 'categories') && !data && (error ? <Empty icon="info" title={t('loadFailed')} text={error} action={t('retry')} onAction={load} /> : <Loading />)}
      {tab === 'products' && data && <Products data={data} />}
      {tab === 'categories' && data && <Categories data={data} onChanged={onChanged} />}
      {tab === 'stories' && <StoriesAdmin />}
      {tab === 'shop' && <ShopSettings />}
      {tab === 'admins' && <Admins />}
    </div>
  );
}

function Loading() {
  return (
    <div className="admin-loading">
      <span className="spinner" />
    </div>
  );
}
