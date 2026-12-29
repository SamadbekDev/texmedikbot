import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { getLang, setLang, t, useLang } from './i18n/index.js';
import { API_BASE, imgSrc } from './lib/format.js';
import { apiProfile, checkAdminSession, saveLang } from './lib/profile.js';
import { storage } from './lib/storage.js';
import { haptic, insideTelegram, tg, tgUser } from './lib/telegram.js';

const ShopContext = createContext(null);
const ToastContext = createContext(() => {});

const u = tgUser();
// Bot xabaridagi «Buyurtmani ko'rish» tugmasi: ?page=history&order=1001
const urlParams = new URLSearchParams(location.search);
const pageParam = ['history', 'admin'].includes(urlParams.get('page')) ? urlParams.get('page') : null;
// Admin panelda turib yangilansa yoki qayta ochilsa — yana admin panel ochiladi (o'zi chiqmaguncha)
const restoreAdmin = !pageParam && storage.get('adminOpen', false);
const startView = pageParam || (restoreAdmin ? 'admin' : 'home');
export const focusOrderId = Number(urlParams.get('order')) || null;
// Brauzerda berilgan buyurtmalarning maxfiy kalitlari: Telegram imzosi yo'q joyda buyurtma egasini shular bildiradi
const webLinks = () => storage.get('orderLinks', []);
const identity = () => (tg?.initData ? { initData: tg.initData } : { links: webLinks() });
const known = () => !!tg?.initData || webLinks().length > 0;

const initialCheckout = {
  address: '',
  entrance: '',
  floor: '',
  apt: '',
  comment: '',
  name: u ? [u.first_name, u.last_name].filter(Boolean).join(' ') : '',
  phone: '',
  payment: 'cash',
  ...storage.get('checkout', {}),
};

const initialState = {
  products: [],
  byId: new Map(),
  categories: [],
  shop: null, // manzil, telefonlar, ijtimoiy tarmoqlar
  stories: [], // [{ id, video, poster, until }]
  status: 'loading', // loading | ready | error
  cart: storage.get('cart', {}), // { [id]: qty }
  fav: storage.get('fav', []), // [id]
  checkout: initialCheckout,
  view: startView, // home | fav | history | cart | checkout | success | admin | adminEdit
  detailId: null,
  sheet: null, // sort | lang | phones | call | story — ochiq turgan tanlov oynasi
  lastOrderId: null,
  lastBotUrl: null, // brauzerdagi buyurtmani Telegramga ulash havolasi
  editProduct: null, // admin tahrirlayotgan mahsulot (null — yangi)
};

/** Serverdan kelgan qolgan vaqt → shu qurilma soati bo'yicha tugash payti */
export const withUntil = (stories) => stories.map(({ left, ...s }) => ({ ...s, until: Date.now() + left }));

function reducer(state, a) {
  switch (a.type) {
    case 'loaded': {
      const byId = new Map(a.products.map((p) => [p.id, p]));
      const cart = Object.fromEntries(Object.entries(state.cart).filter(([id]) => byId.has(Number(id))));
      return { ...state, products: a.products, categories: a.categories, shop: a.shop, stories: a.stories, byId, cart, status: 'ready' };
    }
    case 'error':
      // yangilash muvaffaqiyatsiz bo'lsa — ekrandagi eski katalog qoladi
      return state.status === 'ready' ? state : { ...state, status: 'error' };
    case 'setQty': {
      const cart = { ...state.cart };
      const qty = Math.max(0, Math.min(999, a.qty));
      if (qty) cart[a.id] = qty;
      else delete cart[a.id];
      return { ...state, cart };
    }
    case 'addMany': {
      const cart = { ...state.cart };
      for (const { id, qty } of a.items) if (state.byId.has(id)) cart[id] = Math.min(999, (cart[id] || 0) + qty);
      return { ...state, cart };
    }
    case 'clearCart':
      return { ...state, cart: {} };
    case 'toggleFav':
      return { ...state, fav: state.fav.includes(a.id) ? state.fav.filter((x) => x !== a.id) : [a.id, ...state.fav] };
    case 'clearFav':
      return { ...state, fav: [] };
    case 'checkout':
      return { ...state, checkout: { ...state.checkout, ...a.patch } };
    case 'go':
      return { ...state, view: a.view, detailId: null, sheet: null };
    case 'edit':
      return { ...state, view: 'adminEdit', editProduct: a.product, detailId: null, sheet: null };
    case 'open':
      return { ...state, detailId: a.id };
    case 'close':
      return { ...state, detailId: null };
    case 'sheet':
      return { ...state, sheet: a.name };
    case 'ordered':
      return {
        ...state,
        cart: {},
        lastOrderId: a.orderId,
        lastBotUrl: a.botUrl || null,
        checkout: { ...state.checkout, comment: '' },
        view: 'success',
        detailId: null,
      };
    default:
      return state;
  }
}

// Mahsulot nomi va tavsifini joriy tilga o'tkazish; tarjimasi yo'q bo'lsa — o'zbekchasi ko'rinadi
function localize(state, lang) {
  const products = state.products.map((p) => ({
    ...p,
    name: p.name[lang] || p.name.uz,
    description: p.description[lang] || p.description.uz,
    images: p.images.map(imgSrc),
    // qidiruv ilova tilidan qat'i nazar uchala tilda ishlaydi
    search: [...Object.values(p.name), ...Object.values(p.description)].join('\n').toLowerCase(),
  }));
  return {
    products,
    byId: new Map(products.map((p) => [p.id, p])),
    categories: state.categories.map((c) => ({ ...c, name: c.name[lang] || c.name.uz })),
  };
}

export function ShopProvider({ children }) {
  const lang = useLang();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [toastMsg, setToastMsg] = useState({ text: '', key: 0 });

  // localStorage ga saqlash
  useEffect(() => storage.set('cart', state.cart), [state.cart]);
  useEffect(() => storage.set('fav', state.fav), [state.fav]);
  useEffect(() => {
    const { comment, ...rest } = state.checkout;
    storage.set('checkout', rest);
  }, [state.checkout]);

  // Katalogni yuklash: ochilganda, ilovaga qaytilganda va admin o'zgartirganda
  const catalogVersion = useRef(null);
  const loadCatalog = useCallback(async () => {
    try {
      const r = await fetch(API_BASE + '/api/catalog');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const { updatedAt, products, categories: cats, shop, stories } = await r.json();
      if (updatedAt === catalogVersion.current) return;
      const categories = cats
        .map((c) => ({ ...c, count: products.filter((p) => p.categoryId === c.id).length }))
        .filter((c) => c.count > 0);
      catalogVersion.current = updatedAt;
      dispatch({ type: 'loaded', products, categories, shop, stories: withUntil(stories || []) });
    } catch {
      dispatch({ type: 'error' });
    }
  }, []);
  useEffect(() => {
    loadCatalog();
    const onVis = () => document.visibilityState === 'visible' && loadCatalog();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [loadCatalog]);

  const { products, byId, categories } = useMemo(
    () => localize(state, lang),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.products, state.categories, lang]
  );

  // Botda tanlangan til ilovaga ham o'tadi (foydalanuvchi shu orada o'zi tanlamagan bo'lsa)
  const langPicked = useRef(false);
  const [isAdmin, setIsAdmin] = useState(null); // null — hali aniqlanmagan
  useEffect(() => {
    // Oddiy brauzerda Telegram imzosi yo'q — bot kodi bilan ochilgan sessiya tekshiriladi
    if (!tg?.initData) {
      checkAdminSession().then(setIsAdmin); // sessiya tugagan bo'lsa — kirish oynasi chiqadi
      return;
    }
    apiProfile().then((pr) => {
      setIsAdmin(!!pr?.isAdmin);
      if (pr && !pr.isAdmin) storage.set('adminOpen', false);
      if (!pr?.isAdmin && restoreAdmin) dispatch({ type: 'go', view: 'home' });
      if (pr?.lang && !langPicked.current) setLang(pr.lang);
    });
  }, []);
  const inAdmin = state.view === 'admin' || state.view === 'adminEdit';
  useEffect(() => {
    if (isAdmin) storage.set('adminOpen', inAdmin);
  }, [isAdmin, inAdmin]);
  // Havoladagi ?page= sahifasidan chiqilgach, yangilaganda unga qaytarib yubormasin
  useEffect(() => {
    const url = new URL(location.href);
    const page = url.searchParams.get('page');
    if (!page || page === (inAdmin ? 'admin' : state.view)) return;
    url.searchParams.delete('page');
    url.searchParams.delete('order');
    history.replaceState(null, '', url);
  }, [state.view, inAdmin]);
  // Saqlanmagan o'zgarishi bor sahifa «Orqaga» ni shu yerda ushlab qoladi (App.jsx)
  const backGuard = useRef(null);

  // ---------- Buyurtmalar tarixi ----------
  const [orders, setOrders] = useState([]);
  const [ordersStatus, setOrdersStatus] = useState(known() ? 'loading' : 'unauth'); // loading | ready | error | unauth
  const loadOrders = useCallback(async () => {
    if (!known()) return setOrdersStatus('unauth');
    try {
      const r = await fetch(API_BASE + '/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(identity()),
      });
      if (r.status === 401) return setOrdersStatus('unauth');
      if (!r.ok) throw new Error();
      const j = await r.json();
      setOrders(j.orders || []);
      setOrdersStatus('ready');
    } catch {
      setOrdersStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, []);
  const confirmOrder = useCallback(async (id) => {
    const r = await fetch(API_BASE + '/api/orders/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...identity(), id, lang: getLang() }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || t('error'));
    setOrders((list) => list.map((o) => (o.id === id ? j.order : o)));
    return j.order;
  }, []);
  // Chek PDF bo'lib bot chatiga keladi
  const sendReceipt = useCallback(async (id) => {
    const r = await fetch(API_BASE + '/api/orders/receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...identity(), id, lang: getLang() }),
    }).catch(() => null);
    if (!r?.ok) throw new Error((await r?.json().catch(() => null))?.error || t('error'));
  }, []);
  // Ochilganda va har 30 soniyada (ilova ko'rinib turganda) holatlarni yangilaymiz
  useEffect(() => {
    loadOrders();
    const t = setInterval(() => document.visibilityState === 'visible' && loadOrders(), 30000);
    const onVis = () => document.visibilityState === 'visible' && loadOrders();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loadOrders]);
  useEffect(() => {
    if (state.view === 'success') loadOrders();
  }, [state.view, loadOrders]);
  const activeOrders = orders.filter((o) => !['received', 'canceled'].includes(o.status)).length;

  const toast = useCallback((text) => setToastMsg((t) => ({ text, key: t.key + 1 })), []);

  const cartItems = useMemo(
    () =>
      Object.entries(state.cart)
        .map(([id, qty]) => ({ p: byId.get(Number(id)), qty }))
        .filter((x) => x.p && x.qty > 0),
    [state.cart, byId]
  );
  const cartCount = cartItems.reduce((s, x) => s + x.qty, 0);
  const cartTotal = cartItems.reduce((s, x) => s + x.qty * x.p.price, 0);

  const prevCart = useRef(state.cart);
  const actions = useMemo(
    () => ({
      setQty(id, qty) {
        const before = prevCart.current[id] || 0;
        dispatch({ type: 'setQty', id, qty });
        if (!before && qty > 0) toast(t('toast.added'));
      },
      toggleFav(id, wasFav) {
        haptic(wasFav ? 'light' : 'medium');
        dispatch({ type: 'toggleFav', id });
        toast(t(wasFav ? 'toast.favRemoved' : 'toast.favAdded'));
      },
      clearCart: () => dispatch({ type: 'clearCart' }),
      repeatOrder: (items) => {
        dispatch({ type: 'addMany', items });
        haptic('success');
        toast(t('toast.repeated'));
      },
      clearFav: () => dispatch({ type: 'clearFav' }),
      setCheckout: (patch) => dispatch({ type: 'checkout', patch }),
      go: (view, { keepScroll = false } = {}) => {
        dispatch({ type: 'go', view });
        if (!keepScroll) window.scrollTo(0, 0);
      },
      editProduct: (product) => {
        dispatch({ type: 'edit', product });
        if (insideTelegram()) window.scrollTo(0, 0);
      },
      open: (id) => dispatch({ type: 'open', id }),
      close: () => dispatch({ type: 'close' }),
      openSheet: (name) => dispatch({ type: 'sheet', name }),
      closeSheet: () => dispatch({ type: 'sheet', name: null }),
      changeLang: (next) => {
        langPicked.current = true;
        setLang(next);
        saveLang(next);
      },
      ordered: ({ orderId, link, botUrl } = {}) => {
        if (link) storage.set('orderLinks', [...webLinks(), link].slice(-50));
        dispatch({ type: 'ordered', orderId, botUrl });
        window.scrollTo(0, 0);
      },
    }),
    [toast]
  );
  useEffect(() => {
    prevCart.current = state.cart;
  }, [state.cart]);

  const value = useMemo(
    () => ({
      ...state,
      editing: state.editProduct,
      // Brauzerda mahsulot formasi admin sahifasi ustida modal oyna bo'lib ochiladi, Telegramda — alohida sahifa
      page: state.view === 'adminEdit' && !insideTelegram() ? 'admin' : state.view,
      isAdmin,
      setIsAdmin,
      backGuard,
      loadCatalog,
      lang,
      products,
      byId,
      categories,
      cartItems,
      cartCount,
      cartTotal,
      isFav: (id) => state.fav.includes(id),
      orders,
      ordersStatus,
      activeOrders,
      loadOrders,
      confirmOrder,
      sendReceipt,
      ...actions,
    }),
    [state, isAdmin, loadCatalog, lang, products, byId, categories, cartItems, cartCount, cartTotal, orders, ordersStatus, activeOrders, loadOrders, confirmOrder, sendReceipt, actions]
  );

  return (
    <ShopContext.Provider value={value}>
      <ToastContext.Provider value={toast}>
        {children}
        <Toast msg={toastMsg} />
      </ToastContext.Provider>
    </ShopContext.Provider>
  );
}

function Toast({ msg }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!msg.key) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 1700);
    return () => clearTimeout(t);
  }, [msg.key]);
  return (
    <div className={`toast ${show ? 'is-show' : ''}`} role="status" aria-live="polite">
      {msg.text}
    </div>
  );
}

export const useShop = () => useContext(ShopContext);
export const useToast = () => useContext(ToastContext);
