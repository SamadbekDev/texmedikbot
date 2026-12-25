import { Suspense, lazy, useEffect, useRef } from 'react';
import { TabBar, TopBar } from './components/Layout.jsx';
import ProductSheet from './components/ProductSheet.jsx';
import Home from './pages/Home.jsx';
import Favorites from './pages/Favorites.jsx';
import Cart from './pages/Cart.jsx';
import History from './pages/History.jsx';
import Checkout from './pages/Checkout.jsx';
import Success from './pages/Success.jsx';
import { supports, tg } from './lib/telegram.js';
import { useShop } from './store.jsx';

// Admin panel alohida yuklanadi — mijozlar uni yuklab olmaydi
const Admin = lazy(() => import('./admin/Admin.jsx'));
const ProductForm = lazy(() => import('./admin/ProductForm.jsx'));

const PAGES = { home: Home, fav: Favorites, history: History, cart: Cart, checkout: Checkout, success: Success, admin: Admin, adminEdit: ProductForm };

export default function App() {
  const shop = useShop();
  const { view, page, detailId, sheet, cartCount, go, close, closeSheet, backGuard } = shop;
  const Page = PAGES[page] || Home;
  const formModal = page !== view;
  const noTabbar = ['checkout', 'success', 'admin', 'adminEdit'].includes(view);
  const hasBar = (view === 'home' && cartCount > 0) || (view === 'cart' && cartCount > 0);

  // Telegram "Orqaga" tugmasi
  const backRef = useRef(() => {});
  backRef.current = () => {
    if (sheet) return closeSheet();
    if (detailId) return close();
    if (backGuard.current) return backGuard.current();
    if (view === 'checkout') return go('cart');
    if (view !== 'home') return go('home');
  };
  useEffect(() => {
    if (!tg?.BackButton || !supports('6.1')) return;
    const handler = () => backRef.current();
    tg.BackButton.onClick(handler);
    return () => tg.BackButton.offClick(handler);
  }, []);
  useEffect(() => {
    if (!tg?.BackButton || !supports('6.1')) return;
    if (sheet || detailId || view !== 'home') tg.BackButton.show();
    else tg.BackButton.hide();
  }, [sheet, detailId, view]);

  // Escape — orqaga (kompyuterda)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && backRef.current();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('no-tabbar-mode', noTabbar);
  }, [noTabbar]);

  return (
    <>
      <TopBar />
      <main className={`view ${noTabbar ? 'no-tabbar' : hasBar ? 'has-bar' : ''}`}>
        <Suspense fallback={null}>
          <Page />
        </Suspense>
      </main>
      {formModal && (
        <Suspense fallback={null}>
          <ProductForm modal />
        </Suspense>
      )}
      <TabBar />
      <ProductSheet />
    </>
  );
}
