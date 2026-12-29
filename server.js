// TexMedik Telegram bot + Mini App server (Node.js 22.13+; tashqi kutubxonalar: pdfkit — PDF, fflate — zaxira zip)
// Ishga tushirish: node server.js
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import { readFileSync, existsSync, createReadStream, statSync } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { LANGS, LANG_NAMES, LOCALES, fromCode, isButton, isLang, t } from './server-i18n.js';
import { needsMigration, openStorage } from './storage.js';
import { openCatalog } from './catalog.js';
import { createShop } from './shop.js';
import { createStories } from './stories.js';
import { PERIODS, computeStats } from './stats.js';
import { createBrowserLogin } from './browser-login.js';
import { productsPdf, receiptPdf, statsPdf } from './pdf-report.js';
import { createDailyReport } from './daily-report.js';
import { makeBackup } from './backup.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// ---------- .env ----------
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const WEBAPP_URL = (process.env.WEBAPP_URL || '').replace(/\/?$/, '/');
// Asosiy adminlar (.env) — ularni admin paneldan o'chirib bo'lmaydi. Qolganlari bazada (admins jadvali).
const OWNER_IDS = (process.env.ADMIN_CHAT_ID || '').split(',').map((s) => s.trim()).filter(Boolean);
const PORT = Number(process.env.PORT || 3000);

// Statik fayllar qidiriladigan papkalar (tartib muhim):
//  1) webapp/public — boshlang'ich mahsulotlar va ularning rasmlari
//     (admin yuklagan rasmlar alohida: data/uploads → /img/uploads/)
//  2) dist          — React ilovasi (npm run build natijasi)
const PUBLIC_DIR = path.join(ROOT, 'webapp', 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const STATIC_DIRS = [PUBLIC_DIR, DIST_DIR];
const DATA_DIR = process.env.DATA_DIR ? path.resolve(ROOT, process.env.DATA_DIR) : path.join(ROOT, 'data');
// Sinov uchun: BOT_DISABLED=1 — bot polling ishga tushmaydi (faqat server + API)
const BOT_DISABLED = process.env.BOT_DISABLED === '1';
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const REPORT_HOUR = Number(process.env.REPORT_HOUR || 19); // kunlik PDF soati (Toshkent)
if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.warn("⚠️ dist/ topilmadi — avval `npm run build` ni ishga tushiring.");
}

// ---------- Ma'lumotlar ombori (SQLite: data/texmedik.db) ----------
// JSON fayllarni bazaga ko'chirishdan oldin: ularga hali yozib turgan eski bot ishlamayotgan bo'lishi shart
if (needsMigration(DATA_DIR)) {
  const busy = await new Promise((resolve) => {
    const s = net.connect(PORT, '127.0.0.1');
    s.once('connect', () => { s.destroy(); resolve(true); }).once('error', () => resolve(false));
  });
  if (busy) {
    console.error(`❌ ${PORT}-portda bot ishlab turibdi. Ma'lumotlar bazaga ko'chirilishi uchun avval uni to'xtating.`);
    process.exit(1);
  }
}
const storage = openStorage(DATA_DIR);
const db = { orders: storage.orders, users: storage.users };
// Yozib bo'lmasa bot to'xtamaydi: o'zgarish xotirada qoladi va keyingi persist() da yoziladi
async function persist() {
  try { storage.saveOrdersAndUsers(db.orders, db.users); } catch (e) { console.error('❌ Bazaga yozilmadi:', e); }
}

const catalog = await openCatalog({
  storage,
  uploadsDir: UPLOADS_DIR,
  seedFile: path.join(PUBLIC_DIR, 'data', 'products.json'),
  seedNamesFile: path.join(PUBLIC_DIR, 'data', 'products.i18n.json'),
});
const productName = catalog.name;
const SHOP = createShop({ env: process.env, saved: storage.shop, save: storage.saveShop });
const stories = await createStories({ dir: path.join(DATA_DIR, 'stories'), saved: storage.stories, save: storage.saveStories });

// ---------- Til ----------
// Tanlangan til users jadvalida chat ID bo'yicha saqlanadi (shaxsiy chatda chat ID = foydalanuvchi ID, guruhda — guruh ID)
const savedLang = (chatId) => (isLang(db.users[chatId]?.lang) ? db.users[chatId].lang : null);
const langOf = (chatId, from) => savedLang(chatId) || fromCode(from?.language_code) || 'uz';
const orderLang = (o) => savedLang(o.user?.id) || (isLang(o.lang) ? o.lang : 'uz');
const adminLang = (chatId) => savedLang(chatId) || 'uz';
async function saveLang(chatId, lang) {
  db.users[chatId] = { ...(db.users[chatId] || {}), lang };
  await persist();
}

// ---------- Yordamchilar ----------
const h = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fmt = (n, lang = 'uz') => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + t(lang, 'currency');
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const ADMIN_STATUSES = ['accepted', 'delivering', 'done', 'canceled'];

// Chekdagi bosqichlar (mini app bilan bir xil)
const STEPS = [0, 1, 2, 3, 4];
const STEP_INDEX = { new: 1, accepted: 2, delivering: 3, done: 3, received: 5 };
const hhmm = (iso, lang) => new Date(iso).toLocaleTimeString(LOCALES[lang], { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit' });
function stepTimes(o) {
  const at = (s) => (o.history || []).slice().reverse().find((x) => x.status === s)?.at;
  return [o.createdAt, o.createdAt, at('accepted'), at('delivering'), o.receivedAt];
}
function timelineText(o, lang) {
  if (o.status === 'canceled') return t(lang, 'orderCanceled');
  const cur = STEP_INDEX[o.status] ?? 1;
  const times = stepTimes(o);
  return STEPS.map((i) => {
    const label = t(lang, `step.${i}`);
    const mark = i < cur ? '✅' : i === cur ? '🔵' : '⚪️';
    const note = i < cur && times[i] ? ` — ${hhmm(times[i], lang)}` : i === cur ? ` — ${t(lang, 'now')}` : '';
    return `${mark} ${i === cur ? `<b>${label}</b>` : label}${note}`;
  }).join('\n');
}
function addHistory(o, status) {
  o.history = o.history || [{ status: 'new', at: o.createdAt }];
  o.history.push({ status, at: new Date().toISOString() });
}

// ---------- Telegram API ----------
async function tg(method, params = {}) {
  if (!BOT_TOKEN) return null;
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);
  return data.result;
}
async function sendFile(chatId, name, body, caption) {
  const form = new FormData();
  form.set('chat_id', String(chatId));
  form.set('caption', caption);
  form.set('document', new Blob([body], { type: name.endsWith('.zip') ? 'application/zip' : 'application/pdf' }), name);
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw Object.assign(new Error(`sendDocument: ${data.description || res.status}`), { code: data.error_code });
}
const safe = (p) => p.catch((e) => { console.warn('⚠️', e.message); return null; });

// Mini App initData imzosini tekshirish
function verifyInitData(initData) {
  if (!initData || !BOT_TOKEN) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(check).digest('hex');
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const authDate = Number(params.get('auth_date') || 0);
  if (Date.now() / 1000 - authDate > 86400 * 7) return null;
  try { return JSON.parse(params.get('user') || 'null'); } catch { return null; }
}

// ---------- Admin huquqi ----------
// ADMIN_CHAT_ID dagilar (guruh yozilgan bo'lsa — shu guruhning administratorlari) + panelda qo'shilganlar
let extraAdmins = storage.admins; // [{ id, addedBy, addedAt }]
const adminIds = () => [...new Set([...OWNER_IDS, ...extraAdmins.map((a) => String(a.id))])];
async function saveAdmins(next) {
  storage.saveAdmins(next);
  extraAdmins = next;
}
const browser = createBrowserLogin({
  sessions: storage.sessions,
  save: async (s) => storage.saveSessions(s),
});
/** Mini app imzosi yoki brauzer sessiyasi → foydalanuvchi */
function adminUser(body) {
  const user = verifyInitData(body.initData);
  if (user) return user;
  const id = browser.userId(body.session);
  return id ? { ...db.users[id], id } : null;
}
const fullName = (u) => [u?.first_name, u?.last_name].filter(Boolean).join(' ');

/** Ism va username'ni eslab qolamiz — adminni @username bo'yicha topish uchun */
async function rememberUser(from) {
  if (!from || from.is_bot) return;
  const u = db.users[from.id];
  if (u && u.first_name === from.first_name && u.username === from.username) return;
  db.users[from.id] = { ...(u || {}), first_name: from.first_name, username: from.username };
  await persist();
}

function listAdmins(me) {
  return {
    admins: adminIds().map((id) => {
      const u = db.users[id];
      return { id, name: fullName(u) || u?.contactName || '', username: u?.username || '', group: id.startsWith('-'), owner: OWNER_IDS.includes(id), me: id === String(me.id) };
    }),
  };
}
async function addAdmin(input, me, lang) {
  const fail = (key) => { throw Object.assign(new Error(t(lang, key)), { status: 400 }); };
  const query = clip(input, 64).replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, '');
  if (!query) fail('adm.adminNotFound');
  const byName = !/^\d+$/.test(query);
  const id = byName ? Object.keys(db.users).find((k) => db.users[k].username?.toLowerCase() === query.toLowerCase()) : query;
  // getChat faqat botni ochgan odamlarda ishlaydi — admin xabar ola olishi uchun bu shart
  const chat = id && (await safe(tg('getChat', { chat_id: Number(id) })));
  if (!chat || chat.type !== 'private') fail('adm.adminNotFound');
  // username boshqa odamga o'tib ketgan bo'lishi mumkin
  if (byName && chat.username?.toLowerCase() !== query.toLowerCase()) fail('adm.adminNotFound');
  if (adminIds().includes(id)) fail('adm.adminExists');
  await rememberUser(chat);
  await saveAdmins([...extraAdmins, { id: Number(id), addedBy: me.id, addedAt: new Date().toISOString() }]);
  await setAdminCommands(id);
  await safe(tg('sendMessage', { chat_id: Number(id), text: t(adminLang(id), 'adminAdded', h(SHOP.name)), parse_mode: 'HTML', reply_markup: openAdminButton(adminLang(id)) }));
  return listAdmins(me);
}
async function removeAdmin(id, me, lang) {
  const fail = (key) => { throw Object.assign(new Error(t(lang, key)), { status: 400 }); };
  if (OWNER_IDS.includes(String(id))) fail('adm.adminOwner');
  if (String(id) === String(me.id)) fail('adm.adminSelf');
  if (!extraAdmins.some((a) => String(a.id) === String(id))) fail('adm.adminNotFound');
  await saveAdmins(extraAdmins.filter((a) => String(a.id) !== String(id)));
  await browser.logoutUser(id);
  await safe(tg('deleteMyCommands', { scope: { type: 'chat', chat_id: Number(id) } }));
  return listAdmins(me);
}
// Adminlarga qo'shimcha /admin va /hisobot buyruqlari ko'rinadi
const setAdminCommands = (id) => safe(tg('setMyCommands', {
  commands: ['admin', 'hisobot', 'start', 'orders', 'contact', 'lang'].map((command) => ({ command, description: t(adminLang(id), `cmd.${command}`) })),
  scope: { type: 'chat', chat_id: Number(id) },
}));

const groupAdminCache = new Map(); // "guruh:user" → { ok, until }
async function isGroupAdmin(group, userId) {
  const key = `${group}:${userId}`;
  const hit = groupAdminCache.get(key);
  if (hit && hit.until > Date.now()) return hit.ok;
  const m = await safe(tg('getChatMember', { chat_id: group, user_id: userId }));
  const ok = ['creator', 'administrator'].includes(m?.status);
  groupAdminCache.set(key, { ok, until: Date.now() + 5 * 60000 });
  return ok;
}
async function isAdmin(user) {
  if (!user?.id) return false;
  if (adminIds().includes(String(user.id))) return true;
  for (const id of OWNER_IDS) if (id.startsWith('-') && (await isGroupAdmin(id, user.id))) return true;
  return false;
}

// ---------- PDF hisobotlar ----------
const statsSource = (lang) => ({
  costOf: (id) => catalog.get(id)?.cost ?? null,
  nameOf: (id, fallback) => productName(id, lang, fallback),
});
const imageFile = (rel) => {
  const upload = String(rel).match(/^img\/uploads\/([\w-]+\.\w+)$/);
  if (upload) return path.join(UPLOADS_DIR, upload[1]);
  const file = path.join(PUBLIC_DIR, String(rel));
  return file.startsWith(PUBLIC_DIR + path.sep) ? file : null;
};
// Har biri tayyor fayllarni qaytaradi: [{ name, body, caption }] — bot yuboradi yoki admin brauzerda yuklab oladi
const REPORTS = {
  async stats(lang, date) {
    const { pdf, today } = await statsPdf({ shop: SHOP.name, orders: db.orders, lang, ...statsSource(lang) });
    return [{ name: `${SHOP.name}-Hisobot-${date}.pdf`, body: pdf, caption: t(lang, 'report.stats', fmt(today.revenue, lang), fmt(today.profit, lang)) }];
  },
  async products(lang, date) {
    const { categories, products } = catalog.adminCatalog();
    const pdf = await productsPdf({ shop: SHOP.name, categories, products, lang, imageFile });
    return [{ name: `${SHOP.name}-Mahsulotlar-${date}.pdf`, body: pdf, caption: t(lang, 'report.products', products.length) }];
  },
  async backup(lang, date) {
    const parts = await makeBackup({ database: storage.snapshot(), dataDir: DATA_DIR, publicDir: PUBLIC_DIR });
    const many = parts.length > 1;
    return parts.map((body, i) => ({
      name: `${SHOP.name}-Zaxira-${date}${many ? `-${i + 1}` : ''}.zip`,
      body,
      caption: t(lang, 'report.backup', many ? ` (${i + 1}/${parts.length})` : ''),
    }));
  },
};
const makeReport = (kind, lang) => REPORTS[kind](lang, new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10));
// Zaxirada mijozlar ma'lumoti bor — faqat asosiy adminning shaxsiy chatiga (guruhga ham emas)
const reportsFor = (chatId) => Object.keys(REPORTS).filter((k) => k !== 'backup' || (OWNER_IDS.includes(String(chatId)) && !String(chatId).startsWith('-')));
async function sendReport(chatId, kind) {
  for (const f of await makeReport(kind, adminLang(chatId))) await sendFile(chatId, f.name, f.body, f.caption);
}
const dailyReport = createDailyReport({
  hour: REPORT_HOUR,
  kinds: reportsFor,
  chats: adminIds,
  send: sendReport,
  state: storage.report,
  save: async (s) => storage.saveReport(s),
});

// ---------- Admin API ----------
// POST /api/admin/<nom> — har biri javob obyektini qaytaradi
const ADMIN_API = {
  catalog: () => catalog.adminCatalog(),
  stats: (body, lang) => computeStats(db.orders, {
    period: PERIODS.includes(body.period) ? body.period : 'month',
    ...statsSource(lang),
  }),
  'product/save': async (body, lang) => ({ product: await catalog.saveProduct(body.product || {}, lang) }),
  'product/delete': async (body, lang) => { await catalog.deleteProduct(body.id, lang); return { ok: true }; },
  'category/save': async (body, lang) => { await catalog.saveCategory(body.category || {}, lang); return catalog.adminCatalog(); },
  'category/delete': async (body, lang) => { await catalog.deleteCategory(body.id, lang); return catalog.adminCatalog(); },
  'category/order': async (body) => { await catalog.orderCategories(body.ids); return catalog.adminCatalog(); },
  me: () => ({ ok: true }),
  files: (body, lang, me) => ({ kinds: reportsFor(me.id) }),
  file: async (body, lang, me) => {
    if (!reportsFor(me.id).includes(body.kind)) throw Object.assign(new Error(t(lang, 'noAccess')), { status: 403 });
    const files = await makeReport(body.kind, lang);
    const file = files[Number(body.part) || 0];
    if (!file) throw Object.assign(new Error('not found'), { status: 404 });
    return { file, parts: files.length };
  },
  logout: async (body) => { await browser.logout(body.session); return { ok: true }; },
  admins: (body, lang, me) => listAdmins(me),
  'admins/add': (body, lang, me) => addAdmin(body.query, me, lang),
  'admins/remove': (body, lang, me) => removeAdmin(body.id, me, lang),
  upload: async (body, lang) => ({ image: await catalog.saveImage(body.data, lang) }),
  stories: () => ({ stories: stories.list() }),
  'story/start': (body, lang) => stories.start(body, lang), // videoning o'zi: POST /api/story-upload
  'story/delete': async (body) => { await stories.remove(body.id); return { stories: stories.list() }; },
  shop: () => SHOP.settings(),
  'shop/save': (body, lang) => { SHOP.update(body.shop || {}, lang); return SHOP.settings(); },
};

// ---------- Buyurtma ----------
function buildOrder(user, input, lang) {
  const items = [];
  for (const it of Array.isArray(input.items) ? input.items.slice(0, 100) : []) {
    const p = catalog.getForSale(Number(it.id));
    const qty = Math.max(1, Math.min(999, Math.floor(Number(it.qty) || 0)));
    if (!p || !Number(it.qty)) continue;
    // cost — sotilgan paytdagi tan narx (foyda hisobi uchun), mijozga ko'rsatilmaydi
    items.push({ id: p.id, name: p.name.uz, price: p.price, qty, sum: p.price * qty, ...(p.cost == null ? {} : { cost: p.cost }) });
  }
  const total = items.reduce((s, x) => s + x.sum, 0);
  // Mijoz ko'rgan summa eskirgan (narx o'zgargan yoki mahsulot sotuvdan olingan) — boshqa summaga buyurtma olmaymiz
  if (Number.isFinite(input.clientTotal) && input.clientTotal !== total) {
    throw Object.assign(new Error(t(lang, 'pricesChanged')), { status: 409 });
  }
  if (!items.length) throw Object.assign(new Error(t(lang, 'cartEmpty')), { status: 400 });
  const d = input.delivery || {};
  const delivery = {
    address: clip(d.address, 250),
    entrance: clip(d.entrance, 10),
    floor: clip(d.floor, 10),
    apt: clip(d.apt, 20),
    comment: clip(d.comment, 300),
  };
  const phone = clip(input.phone, 20);
  const digits = phone.replace(/\D/g, '');
  if (delivery.address.length < 3) throw Object.assign(new Error(t(lang, 'addressRequired')), { status: 400 });
  if (digits.length < 9 || digits.length > 15) throw Object.assign(new Error(t(lang, 'phoneInvalid')), { status: 400 });
  const loc = input.location && Number.isFinite(+input.location.lat) && Number.isFinite(+input.location.lon)
    ? { lat: +input.location.lat, lon: +input.location.lon } : null;
  const id = (db.orders.reduce((m, o) => Math.max(m, o.id), 1000)) + 1;
  return {
    id,
    createdAt: new Date().toISOString(),
    status: 'new',
    lang,
    user: user ? { id: user.id, first_name: user.first_name, last_name: user.last_name, username: user.username } : null,
    name: clip(input.name, 60),
    phone,
    payment: input.payment === 'card' ? 'card' : 'cash',
    delivery,
    location: loc,
    items,
    total,
  };
}

function orderText(o, forAdmin, lang) {
  const L = (key, ...args) => t(lang, key, ...args);
  const d = o.delivery;
  const addr = [
    `📍 <b>${L('address')}:</b> ${h(d.address)}`,
    [d.entrance && L('entrance', h(d.entrance)), d.floor && L('floor', h(d.floor)), d.apt && L('apt', h(d.apt))].filter(Boolean).join(', '),
  ].filter(Boolean).join('\n      ');
  const lines = o.items.map((x, i) => `${i + 1}. ${h(productName(x.id, lang, x.name))}\n     ${x.qty} × ${fmt(x.price, lang)} = <b>${fmt(x.sum, lang)}</b>`).join('\n');
  const u = o.user;
  const who = u ? `${h([u.first_name, u.last_name].filter(Boolean).join(' '))}${u.username ? ' (@' + h(u.username) + ')' : ''} · <a href="tg://user?id=${u.id}">${L('profile')}</a>` : '—';
  return [
    forAdmin ? `🛒 <b>${L('newOrder', o.id)}</b>` : `🧾 <b>${L('order', o.id)}</b>`,
    forAdmin ? `${L('status')}: ${L(`admin.${o.status}`)}` : null,
    forAdmin && o.web && !u ? L('admin.web') : null,
    '',
    lines,
    '',
    `💰 <b>${L('total')}: ${fmt(o.total, lang)}</b>`,
    `💳 ${L('payment')}: ${L(o.payment === 'card' ? 'card' : 'cash')}`,
    '',
    addr,
    d.comment ? `💬 <b>${L('comment')}:</b> ${h(d.comment)}` : null,
    `👤 <b>${L('recipient')}:</b> ${h(o.name || '—')}`,
    `📞 <b>${L('phone')}:</b> ${h(o.phone)}`,
    forAdmin && (u || !o.web) ? `🙋 <b>${L('customer')}:</b> ${who}` : null,
    forAdmin && u ? `🌐 <b>${L('customerLang')}:</b> ${LANG_NAMES[orderLang(o)]}` : null,
    forAdmin ? `🕒 ${tashkentTime(o.createdAt, lang)}` : null,
  ].filter((x) => x != null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const tashkentTime = (iso, lang) => new Date(iso).toLocaleString(LOCALES[lang], { timeZone: 'Asia/Tashkent' });
const isClosed = (o) => o.status === 'received' || o.status === 'canceled';

// Admin chatidagi buyurtma kartasi: asosiy matn + holat tarixi
function adminText(o, lang) {
  const tail = [];
  if (o.statusBy) tail.push(`<i>${t(lang, `admin.${o.statusBy.status}`)} — ${h(o.statusBy.name)}</i>`);
  if (o.problemAt && !o.receivedAt) tail.push(t(lang, 'admin.problem', tashkentTime(o.problemAt, lang)));
  if (o.receivedAt) tail.push(t(lang, 'admin.confirmed', tashkentTime(o.receivedAt, lang)));
  return orderText(o, true, lang) + (tail.length ? '\n\n' + tail.join('\n') : '');
}
const adminKeyboard = (o, lang) => isClosed(o) ? undefined : ({
  inline_keyboard: [
    [{ text: t(lang, 'btn.accept'), callback_data: `st:${o.id}:accepted` }, { text: t(lang, 'btn.delivering'), callback_data: `st:${o.id}:delivering` }],
    [{ text: t(lang, 'btn.done'), callback_data: `st:${o.id}:done` }, { text: t(lang, 'btn.cancel'), callback_data: `st:${o.id}:canceled` }],
  ],
});
// Mijoz xabaridagi tugmalar: "Buyurtmani oldim" (yetkazilayotganda) + mini app'dagi chekni ochish
const canConfirm = (o) => !isClosed(o) && ['delivering', 'done'].includes(o.status);
const viewOrderButton = (o, lang) => ({ text: t(lang, 'btn.view'), web_app: { url: `${WEBAPP_URL}?page=history&order=${o.id}` } });
const customerKeyboard = (o) => {
  const lang = orderLang(o);
  const rows = [];
  if (canConfirm(o)) {
    rows.push([{ text: t(lang, 'btn.received'), callback_data: `rc:${o.id}:ok` }]);
    if (o.status === 'done' && !o.problemAt) rows.push([{ text: t(lang, 'btn.notReceived'), callback_data: `rc:${o.id}:no` }]);
  }
  if (WEBAPP_URL.startsWith('https://')) {
    rows.push([viewOrderButton(o, lang)]);
  }
  return rows.length ? { inline_keyboard: rows } : undefined;
};

// Mijozga holat haqida bildirishnoma (push) — chek bosqichlari bilan
async function notifyCustomer(o, key) {
  if (!o.user) return;
  const lang = orderLang(o);
  const text = `<b>${t(lang, 'order', o.id)}</b>\n${t(lang, key)}\n\n${timelineText(o, lang)}${canConfirm(o) ? '\n\n' + t(lang, 'tapWhenReceived') : ''}`;
  const sent = await safe(tg('sendMessage', { chat_id: o.user.id, text, parse_mode: 'HTML', reply_markup: customerKeyboard(o) }));
  // oldingi xabardagi "Oldim" tugmalarini olib tashlaymiz — faqat oxirgi xabar faol bo'lsin
  if (o.customerMsg && sent && o.customerMsg !== sent.message_id) {
    await safe(tg('editMessageReplyMarkup', {
      chat_id: o.user.id,
      message_id: o.customerMsg,
      reply_markup: WEBAPP_URL.startsWith('https://')
        ? { inline_keyboard: [[viewOrderButton(o, lang)]] }
        : undefined,
    }));
  }
  if (sent) o.customerMsg = sent.message_id;
  await persist();
}

// Admin holatni o'zgartiradi
async function setStatus(o, status, byName) {
  o.status = status;
  o.updatedAt = new Date().toISOString();
  o.statusBy = { status, name: byName };
  addHistory(o, status);
  await persist();
  await refreshAdminCards(o);
  await notifyCustomer(o, `push.${status}`);
}

// Mijoz buyurtmani olganini tasdiqlaydi (bot tugmasi yoki mini app orqali)
async function confirmReceived(o, byName) {
  o.status = 'received';
  o.receivedAt = new Date().toISOString();
  addHistory(o, 'received');
  await persist();
  await refreshAdminCards(o);
  await notifyCustomer(o, 'push.received');
  for (const chat of adminIds()) {
    const card = o.adminMsgs?.find((x) => String(x.chat_id) === String(chat));
    await safe(tg('sendMessage', {
      chat_id: chat,
      parse_mode: 'HTML',
      text: `${t(adminLang(chat), 'admin.confirmedPush', o.id)}\n👤 ${h(o.name || byName || '—')} · 📞 ${h(o.phone)}\n💰 ${fmt(o.total, adminLang(chat))}`,
      reply_parameters: card ? { message_id: card.message_id, allow_sending_without_reply: true } : undefined,
    }));
  }
}

// Buyurtma chekini PDF qilib mijozning bot chatiga yuborish (Mini App ichida fayl yuklab olish hamma telefonda ishlamaydi)
const receiptBusy = new Set(); // bir foydalanuvchiga bir vaqtda bitta chek
async function sendReceipt(o, userId, lang) {
  if (receiptBusy.has(userId)) return;
  receiptBusy.add(userId);
  try {
    const pdf = await receiptPdf({ shop: SHOP, order: o, lang, nameOf: (id, fallback) => productName(id, lang, fallback) });
    await sendFile(userId, `${SHOP.name}-${t(lang, 'receiptFile')}-${o.id}.pdf`, pdf, t(lang, 'receiptCaption', o.id));
  } catch (e) {
    console.warn('⚠️ Chek:', e.message);
    // 400/403 — foydalanuvchi botni ochmagan yoki bloklagan
    throw Object.assign(new Error(t(lang, [400, 403].includes(e.code) ? 'receiptNoChat' : 'receiptFailed')), { status: 409 });
  } finally {
    receiptBusy.delete(userId);
  }
}

// Mini app uchun buyurtma ma'lumoti (ichki maydonlarsiz)
function publicOrder(o) {
  const times = stepTimes(o);
  return {
    id: o.id,
    createdAt: o.createdAt,
    status: o.status,
    steps: STEPS.map((i) => ({ at: times[i] || null })),
    step: o.status === 'canceled' ? -1 : STEP_INDEX[o.status] ?? 1,
    canConfirm: canConfirm(o),
    items: o.items.map(({ cost, ...x }) => x), // tan narx mijozga bormasin
    total: o.total,
    payment: o.payment,
    delivery: o.delivery,
    name: o.name,
    phone: o.phone,
    botUrl: botLink(o),
  };
}

// ---------- Brauzerdan berilgan buyurtmalar ----------
// Mijozning kimligi noma'lum, shuning uchun buyurtma maxfiy kalit (o.link) bilan beriladi: u faqat mijozning
// brauzerida turadi, holatni ko'rsatadi va bot havolasi orqali buyurtmani Telegram hisobiga ulaydi.
let botName = ''; // setupBot() da aniqlanadi
const botLink = (o) => (o.link && !o.user && botName ? `https://t.me/${botName}?start=o_${o.link}` : null);

const WEB_WINDOW = 10 * 60000;
let webOrders = []; // { ip, phone, at }
/** Soxta buyurtmalar adminlarni ko'mib tashlamasin */
function checkWebOrder(order, ip, lang) {
  const phone = order.phone.replace(/\D/g, '');
  if (phone.startsWith('998') && phone.length !== 12) throw Object.assign(new Error(t(lang, 'phoneInvalid')), { status: 400 });
  const now = Date.now();
  webOrders = webOrders.filter((x) => now - x.at < WEB_WINDOW);
  const count = (key, value) => webOrders.filter((x) => x[key] === value).length;
  if (webOrders.length >= 30 || count('ip', ip) >= 5 || count('phone', phone) >= 3) {
    throw Object.assign(new Error(t(lang, 'orderLimit')), { status: 429 });
  }
  webOrders.push({ ip, phone, at: now });
}

/** So'rov egasining buyurtmalari: Telegramda — hisobi bo'yicha, brauzerda — maxfiy kalitlar bo'yicha. null — kimligi noma'lum */
function ownOrders(body, user) {
  if (user) return db.orders.filter((o) => o.user && o.user.id === user.id);
  const keys = new Set((Array.isArray(body.links) ? body.links.slice(0, 50) : []).filter((x) => typeof x === 'string' && x));
  return keys.size ? db.orders.filter((o) => o.link && keys.has(o.link)) : null;
}

/** «Telegram'da kuzatish» havolasi: buyurtmani Telegram hisobiga ulaydi */
async function linkOrder(m, key, lang) {
  const o = db.orders.find((x) => x.link && x.link === key);
  if (!o || (o.user && o.user.id !== m.from.id)) {
    await tg('sendMessage', { chat_id: m.chat.id, text: t(lang, 'notFound'), reply_markup: mainKeyboard(lang) });
    return;
  }
  if (!o.user) {
    const { id, first_name, last_name, username } = m.from;
    o.user = { id, first_name, last_name, username };
    // botda hali til tanlamagan bo'lsa — saytda ishlatgan tili
    db.users[id] = { ...(db.users[id] || {}), lang: savedLang(id) || o.lang, lastPhone: o.phone };
    await persist();
    console.log(`🔗 Buyurtma №${o.id} Telegram'ga ulandi`);
    await refreshAdminCards(o);
  }
  const l = orderLang(o);
  await tg('sendMessage', { chat_id: m.chat.id, text: t(l, 'orderLinked', o.id), parse_mode: 'HTML', reply_markup: mainKeyboard(l) });
  const sent = await tg('sendMessage', {
    chat_id: m.chat.id,
    text: `${orderText(o, false, l)}\n\n${timelineText(o, l)}`,
    parse_mode: 'HTML',
    reply_markup: customerKeyboard(o),
  });
  if (sent) o.customerMsg = sent.message_id;
  await persist();
}

// Barcha admin chatlaridagi buyurtma kartasini yangilash
async function refreshAdminCards(o) {
  for (const m of o.adminMsgs || []) {
    if (!adminIds().includes(String(m.chat_id))) continue; // adminlikdan olingan
    const lang = adminLang(m.chat_id);
    await safe(tg('editMessageText', {
      chat_id: m.chat_id,
      message_id: m.message_id,
      text: adminText(o, lang),
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: adminKeyboard(o, lang),
    }));
  }
}

async function placeOrder(user, input, lang, webIp) {
  // Javob mijozga yetib bormay, buyurtma qayta yuborilgan bo'lsa (yoki sendData orqali ham kelsa) — ikkinchisi ochilmaydi
  const key = /^[\w-]{16,64}$/.test(input.key) ? input.key : null;
  const placed = key && db.orders.find((o) => o.key === key && (user ? o.user?.id === user.id : o.web));
  if (placed) {
    console.log(`🔁 Buyurtma №${placed.id} qayta yuborildi — takrori ochilmadi`);
    return placed;
  }
  const order = buildOrder(user, input, lang);
  if (key) order.key = key;
  if (webIp) {
    checkWebOrder(order, webIp, lang);
    order.web = true;
    order.link = crypto.randomBytes(16).toString('base64url');
  }
  db.orders.push(order);
  if (user) {
    db.users[user.id] = { ...(db.users[user.id] || {}), first_name: user.first_name, username: user.username, lastPhone: order.phone };
  }
  console.log(`🛒 Buyurtma №${order.id}: ${fmt(order.total)} (${order.items.length} xil)`);

  order.adminMsgs = [];
  await persist(); // xabarlardan oldin: server shu paytda o'chsa ham buyurtma yo'qolmaydi
  for (const chat of adminIds()) {
    const sent = await safe(tg('sendMessage', { chat_id: chat, text: adminText(order, adminLang(chat)), parse_mode: 'HTML', reply_markup: adminKeyboard(order, adminLang(chat)), link_preview_options: { is_disabled: true } }));
    if (sent) order.adminMsgs.push({ chat_id: sent.chat.id, message_id: sent.message_id });
    if (order.location) {
      await safe(tg('sendLocation', { chat_id: chat, latitude: order.location.lat, longitude: order.location.lon, reply_parameters: sent ? { message_id: sent.message_id, allow_sending_without_reply: true } : undefined }));
    }
  }
  await persist();
  if (!adminIds().length) console.warn('⚠️ ADMIN_CHAT_ID sozlanmagan — buyurtma faqat bazaga yozildi');
  if (user) {
    await safe(tg('sendMessage', {
      chat_id: user.id,
      text: `${t(orderLang(order), 'orderPlaced', h(order.phone))}\n\n${orderText(order, false, orderLang(order))}\n\n${timelineText(order, orderLang(order))}`,
      parse_mode: 'HTML',
      reply_markup: customerKeyboard(order),
    }));
  }
  return order;
}

// ---------- «Qo'ng'iroq so'rash» ----------
// Brauzerdan ham ishlaydi (imzosiz), shuning uchun adminlarni bezovta qilib bo'lmasligi uchun cheklangan
const CALL_WINDOW = 10 * 60000;
let calls = []; // { ip, phone, at }
async function requestCall(user, input, lang, ip) {
  const fail = (status, key) => { throw Object.assign(new Error(t(lang, key)), { status }); };
  const digits = String(input.phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('998') ? digits.length !== 12 : digits.length < 9 || digits.length > 15) fail(400, 'call.badPhone');
  const now = Date.now();
  calls = calls.filter((c) => now - c.at < CALL_WINDOW);
  if (calls.some((c) => c.phone === digits)) return; // shu raqam hozirgina yuborilgan — ikkinchi xabar kerak emas
  if (calls.length >= 20 || calls.filter((c) => c.ip === ip).length >= 3) fail(429, 'call.limit');
  const entry = { ip, phone: digits, at: now };
  calls.push(entry);
  const sent = await Promise.all(adminIds().map((chat) => {
    const l = adminLang(chat);
    const text = [
      `📞 <b>${t(l, 'call.title')}</b>`,
      clip(input.name, 60) && `👤 ${h(clip(input.name, 60))}`,
      `☎️ +${digits}`,
      user && `✈️ <a href="tg://user?id=${user.id}">${h(fullName(user) || user.username || user.id)}</a>`,
      `🕒 ${tashkentTime(now, l)}`,
    ].filter(Boolean).join('\n');
    return safe(tg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML' }));
  }));
  if (!sent.some(Boolean)) {
    calls = calls.filter((c) => c !== entry);
    fail(502, 'call.failed');
  }
}

// ---------- Bot ----------
// Pastki klaviatura tugmalari oddiy matn: mini app manzili o'zgarsa ham eskirmaydi.
// «Do'konni ochish» bosilganda bot har safar eng yangi manzil bilan tugma yuboradi.
const mainKeyboard = (lang) => ({
  keyboard: [
    [{ text: t(lang, 'btn.shop') }],
    [{ text: t(lang, 'btn.orders') }, { text: t(lang, 'btn.contact') }],
    [{ text: t(lang, 'btn.lang') }],
  ],
  resize_keyboard: true,
  is_persistent: true,
});
const openShopButton = (lang) => ({ inline_keyboard: [[{ text: t(lang, 'btn.shop'), web_app: { url: WEBAPP_URL } }]] });
const openAdminButton = (lang) => ({ inline_keyboard: [[{ text: t(lang, 'btn.admin'), web_app: { url: `${WEBAPP_URL}?page=admin` } }]] });

const askLang = (chat) => tg('sendMessage', {
  chat_id: chat,
  text: '🌐 Tilni tanlang / Выберите язык / Choose a language',
  reply_markup: { inline_keyboard: LANGS.map((l) => [{ text: LANG_NAMES[l], callback_data: `lg:${l}` }]) },
});
async function greet(chat, from, lang) {
  await tg('sendMessage', {
    chat_id: chat,
    parse_mode: 'HTML',
    text: t(lang, 'greeting', h(from?.first_name || ''), h(SHOP.name)),
    reply_markup: mainKeyboard(lang),
  });
  await tg('sendMessage', { chat_id: chat, text: t(lang, 'tapToOpen'), reply_markup: openShopButton(lang) });
}

async function onMessage(m) {
  const chat = m.chat.id;
  const text = (m.text || '').trim();
  const lang = langOf(chat, m.from);
  await rememberUser(m.from);

  if (m.contact && m.from && (!m.contact.user_id || m.contact.user_id === m.from.id)) {
    db.users[m.from.id] = {
      ...(db.users[m.from.id] || {}),
      phone: m.contact.phone_number,
      contactName: [m.contact.first_name, m.contact.last_name].filter(Boolean).join(' '),
    };
    await persist();
    return;
  }

  if (m.web_app_data) {
    try {
      const raw = JSON.parse(m.web_app_data.data);
      // ilovada tanlangan til (g) — foydalanuvchi botda hali til tanlamagan bo'lsa ham to'g'ri bo'ladi
      const input = { items: (raw.i || []).map(([id, qty]) => ({ id, qty })), delivery: raw.d, name: raw.n, phone: raw.p, payment: raw.pay, location: raw.l, key: raw.k };
      await placeOrder(m.from, input, isLang(raw.g) ? raw.g : lang);
    } catch (e) {
      await safe(tg('sendMessage', { chat_id: chat, text: t(lang, 'orderFailed', e.message) }));
    }
    return;
  }

  const link = m.chat.type === 'private' && text.match(/^\/start o_([\w-]{22})$/);
  if (link) {
    await linkOrder(m, link[1], lang);
    return;
  }
  if (text.startsWith('/start') || text === '/shop') {
    // Birinchi marta — avval til tanlanadi, salomlashish undan keyin
    if (savedLang(chat)) await greet(chat, m.from, lang);
    else await askLang(chat);
    return;
  }
  if (text === '/lang' || text === '/til' || isButton(text, 'btn.lang')) {
    await askLang(chat);
    return;
  }
  if (text === '/sayt' || text === '/site') {
    await tg('sendMessage', {
      chat_id: chat,
      parse_mode: 'HTML',
      text: t(lang, 'site', h(WEBAPP_URL)),
      link_preview_options: { is_disabled: true },
    });
    return;
  }
  if (isButton(text, 'btn.shop')) {
    await tg('sendMessage', { chat_id: chat, text: t(lang, 'shopOpen'), reply_markup: openShopButton(lang) });
    return;
  }
  if (/^\/admin(@\w+)?$/.test(text)) {
    if (!(await isAdmin(m.from))) await tg('sendMessage', { chat_id: chat, text: t(lang, 'noAccess') });
    // Telegram web_app tugmalariga faqat shaxsiy chatda ruxsat beradi
    else if (m.chat.type !== 'private') await tg('sendMessage', { chat_id: chat, text: t(lang, 'adminPrivate') });
    else {
      const code = browser.issueCode(m.from.id);
      const keyboard = openAdminButton(lang).inline_keyboard;
      // kod # dan keyin turadi — server va proksi jurnallariga tushmaydi
      if (WEBAPP_URL.startsWith('https://')) keyboard.push([{ text: t(lang, 'btn.adminBrowser'), url: `${WEBAPP_URL}?page=admin#code=${code}` }]);
      await tg('sendMessage', {
        chat_id: chat,
        parse_mode: 'HTML',
        text: `${t(lang, 'adminOpen')}\n\n${t(lang, 'adminCode', `<code>${code}</code>`)}`,
        reply_markup: { inline_keyboard: keyboard },
        link_preview_options: { is_disabled: true },
      });
    }
    return;
  }
  if (/^\/hisobot(@\w+)?$/.test(text)) {
    if (!(await isAdmin(m.from))) await tg('sendMessage', { chat_id: chat, text: t(lang, 'noAccess') });
    // boshqa guruhga tan narxlar tushib qolmasin
    else if (m.chat.type !== 'private' && !adminIds().includes(String(chat))) await tg('sendMessage', { chat_id: chat, text: t(lang, 'adminPrivate') });
    else for (const kind of reportsFor(chat)) await sendReport(chat, kind);
    return;
  }
  if (text === '/myid') {
    await tg('sendMessage', { chat_id: chat, text: t(lang, 'myid', chat), parse_mode: 'HTML' });
    return;
  }
  if (isButton(text, 'btn.orders') || text === '/orders') {
    const mine = db.orders.filter((o) => o.user && o.user.id === m.from.id).slice(-5).reverse();
    await tg('sendMessage', {
      chat_id: chat,
      parse_mode: 'HTML',
      text: mine.length
        ? `<b>${t(lang, 'lastOrders')}</b>\n\n` + mine.map((o) => `№${o.id} · ${new Date(o.createdAt).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tashkent' })}\n${t(lang, 'nKinds', o.items.length)} · <b>${fmt(o.total, lang)}</b>\n${t(lang, `st.${o.status}`)}`).join('\n\n')
        : t(lang, 'noOrders'),
      reply_markup: mainKeyboard(lang),
    });
    return;
  }
  if (isButton(text, 'btn.contact') || text === '/contact') {
    await tg('sendMessage', {
      chat_id: chat,
      parse_mode: 'HTML',
      text: `<b>${h(SHOP.name)}</b>\n\n📞 ${SHOP.phones.map(h).join('\n📞 ')}\n✈️ ${h(SHOP.telegram)}\n📍 <a href="${h(SHOP.map)}">${h(SHOP.fullAddress(lang))}</a>${SHOP.hours.map((x) => `\n🕒 ${x.days[lang]} ${x.open}–${x.close}`).join('')}`,
      link_preview_options: { is_disabled: true },
      reply_markup: mainKeyboard(lang),
    });
    return;
  }
  await tg('sendMessage', { chat_id: chat, text: t(lang, 'fallback'), reply_markup: mainKeyboard(lang) });
}

async function onCallback(q) {
  const answer = (text, alert = false) => tg('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: alert });
  const chat = q.message?.chat?.id ?? q.from.id;
  const lang = langOf(chat, q.from);

  // --- Til tanlandi ---
  const lg = (q.data || '').match(/^lg:(\w+)$/);
  if (lg) {
    if (!isLang(lg[1])) return answer();
    await saveLang(chat, lg[1]);
    await answer(t(lg[1], 'langSaved'));
    await safe(tg('editMessageText', { chat_id: chat, message_id: q.message.message_id, text: t(lg[1], 'langSaved') }));
    await greet(chat, q.from, lg[1]);
    return;
  }

  const st = (q.data || '').match(/^st:(\d+):(\w+)$/);
  const rc = (q.data || '').match(/^rc:(\d+):(ok|no)$/);
  const order = (st || rc) && db.orders.find((o) => o.id === Number((st || rc)[1]));
  if (!st && !rc) return answer();
  if (!order) return answer(t(lang, 'notFound'));

  // --- Admin holatni o'zgartiradi ---
  if (st) {
    const status = st[2];
    if (!ADMIN_STATUSES.includes(status)) return answer();
    if (!adminIds().includes(String(q.message?.chat?.id)) && !adminIds().includes(String(q.from.id))) return answer(t(lang, 'noAccess'), true);
    if (isClosed(order)) return answer(t(lang, 'closed', t(lang, `admin.${order.status}`)), true);
    if (order.status === status) return answer(t(lang, 'sameStatus'));
    // eski kartalar (adminMsgs bo'lmagan buyurtmalar) uchun — bosilgan xabarni ham yangilaymiz
    if (!(order.adminMsgs || []).some((x) => x.message_id === q.message.message_id)) {
      order.adminMsgs = [...(order.adminMsgs || []), { chat_id: q.message.chat.id, message_id: q.message.message_id }];
    }
    await answer(t(lang, `admin.${status}`));
    await setStatus(order, status, q.from.first_name);
    return;
  }

  // --- Mijoz buyurtmani oldi / olmadi ---
  if (!order.user || order.user.id !== q.from.id) return answer(t(lang, 'noAccess'), true);
  if (order.status === 'received') return answer(t(lang, 'alreadyConfirmed'));
  if (order.status === 'canceled') return answer(t(lang, 'isCanceled'), true);

  if (!canConfirm(order)) return answer(t(lang, 'notShipped'), true);

  if (rc[2] === 'ok') {
    await answer(t(lang, 'thanksConfirmed'));
    // bosilgan xabardagi tugmalarni olib tashlaymiz (yangi xabar notifyCustomer orqali keladi)
    order.customerMsg = q.message.message_id;
    await confirmReceived(order, q.from.first_name);
    return;
  }

  // "Olmadim"
  order.problemAt = new Date().toISOString();
  await persist();
  await safe(tg('editMessageText', {
    chat_id: q.message.chat.id,
    message_id: q.message.message_id,
    parse_mode: 'HTML',
    text: `<b>${t(orderLang(order), 'order', order.id)}</b>\n${t(orderLang(order), 'problemSent')}\n\n${timelineText(order, orderLang(order))}\n\n${t(orderLang(order), 'tapWhenArrives')}`,
    reply_markup: customerKeyboard(order),
  }));
  await refreshAdminCards(order);
  for (const admin of adminIds()) {
    await safe(tg('sendMessage', {
      chat_id: admin,
      parse_mode: 'HTML',
      text: `${t(adminLang(admin), 'admin.problemPush', order.id)}\n👤 ${h(order.name || q.from.first_name)} · 📞 ${h(order.phone)}\n📍 ${h(order.delivery.address)}`,
    }));
  }
  return answer(t(lang, 'operatorTold'));
}

async function setupBot() {
  if (!BOT_TOKEN) {
    console.warn('⚠️ BOT_TOKEN yo\'q — faqat mini app serveri ishlayapti (bot o\'chiq).');
    return false;
  }
  const me = await tg('getMe');
  botName = me.username;
  console.log(`🤖 Bot: @${me.username}`);
  await tg('deleteWebhook', { drop_pending_updates: false });
  // Buyruqlar tavsifi: umumiy (o'zbekcha) + Telegram tili ruscha/inglizcha bo'lganlar uchun
  for (const lang of LANGS) {
    await safe(tg('setMyCommands', {
      commands: ['start', 'orders', 'contact', 'lang'].map((command) => ({ command, description: t(lang, `cmd.${command}`) })),
      ...(lang === 'uz' ? {} : { language_code: lang }),
    }));
  }
  for (const id of adminIds().filter((x) => !x.startsWith('-'))) await setAdminCommands(id);
  if (WEBAPP_URL.startsWith('https://')) {
    await safe(tg('setChatMenuButton', { menu_button: { type: 'web_app', text: SHOP.name, web_app: { url: WEBAPP_URL } } }));
  } else {
    console.warn('⚠️ WEBAPP_URL https:// bilan boshlanishi kerak — Telegram faqat HTTPS mini applarni ochadi.');
  }
  return true;
}

async function poll() {
  let offset = 0;
  for (;;) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
      for (const u of updates || []) {
        offset = u.update_id + 1;
        try {
          if (u.message) await onMessage(u.message);
          else if (u.callback_query) await onCallback(u.callback_query);
        } catch (e) { console.error('update xato:', e.message); }
      }
    } catch (e) {
      console.error('polling xato:', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

// ---------- Koordinatadan manzil (OpenStreetMap Nominatim) ----------
// Foydalanish qoidasi: sekundiga ko'pi bilan 1 so'rov va aniq User-Agent — shuning uchun server orqali va kesh bilan.
const geoCache = new Map();
let geoLast = 0;
async function reverseGeocode(lat, lon, lang) {
  const key = `${lang}:${lat.toFixed(5)},${lon.toFixed(5)}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const wait = geoLast + 1100 - Date.now();
  geoLast = Date.now() + Math.max(0, wait);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=${{ uz: 'uz,ru', ru: 'ru,uz', en: 'en,uz' }[lang]}`,
      { headers: { 'User-Agent': 'TexMedikMiniApp/1.0' }, signal: AbortSignal.timeout(8000) }
    );
    if (!r.ok) return null;
    const j = await r.json();
    const a = j.address || {};
    const city = a.city || a.town || a.village || a.state;
    const district = a.city_district || a.county || a.suburb;
    const area = a.neighbourhood || a.quarter || a.residential || (a.suburb !== district ? a.suburb : null);
    const street = [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(', ');
    const parts = [...new Set([city, district, area, street].filter(Boolean))];
    const address = parts.length ? parts.join(', ') : j.display_name || null;
    if (geoCache.size > 2000) geoCache.clear();
    geoCache.set(key, address);
    return address;
  } catch (e) {
    console.warn('geocode xato:', e.message);
    return null;
  }
}

// ---------- HTTP server (mini app + API) ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.mp4': 'video/mp4',
};
/** Faylni qismlab berish (Range): usiz iPhone videoni umuman ochmaydi, boshqalarda esa oldinga surib bo'lmaydi */
function sendRange(req, res, file, headers) {
  const { size } = statSync(file);
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  let start = 0, end = size - 1, status = 200;
  if (m && (m[1] || m[2])) {
    status = 206;
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
    else start = Math.max(0, size - Number(m[2]));
    if (start > end) return send(res, 416, '', { 'Content-Range': `bytes */${size}` });
  }
  res.writeHead(status, {
    'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    ...(status === 206 ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
    ...headers,
  });
  if (req.method === 'HEAD') return res.end();
  pipeline(createReadStream(file, { start, end }), res, () => {}); // mijoz videoni yopsa fayl ham yopiladi
}
function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        if (!body || typeof body !== 'object') throw new Error();
        resolve(body);
      } catch { reject(Object.assign(new Error('bad request'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return send(res, 204, '');
  // Buzuq manzil (masalan «//» yoki «/%») serverni to'xtatib qo'ymasin
  let url, pathname;
  try {
    url = new URL(req.url, 'http://x');
    pathname = decodeURIComponent(url.pathname);
  } catch { return send(res, 400, { error: 'bad request' }); }
  let lang = 'uz'; // xato matnlari uchun

  try {
    if (url.pathname === '/api/catalog' && req.method === 'GET') {
      const data = catalog.publicCatalog();
      // Ilova updatedAt o'zgargandagina yangilanadi — do'kon ma'lumoti va storislar ham shunga kiradi
      const updatedAt = [data.updatedAt, SHOP.version(), stories.version()].join('|');
      return send(res, 200, { ...data, updatedAt, shop: SHOP.public(), stories: stories.list() }, { 'Cache-Control': 'no-cache' });
    }
    if (url.pathname === '/api/admin-login' && req.method === 'POST') {
      const body = await readBody(req);
      if (isLang(body.lang)) lang = body.lang;
      const r = await browser.login(body.code, req.headers['cf-connecting-ip'] || req.socket.remoteAddress);
      if (r.error) return send(res, r.error === 'limit' ? 429 : 400, { error: t(lang, r.error === 'limit' ? 'adm.codeLimit' : 'adm.codeWrong') });
      return send(res, 200, { session: r.token }, { 'Cache-Control': 'no-store' });
    }
    if (url.pathname.startsWith('/api/admin/') && req.method === 'POST') {
      const name = url.pathname.slice('/api/admin/'.length);
      if (!Object.hasOwn(ADMIN_API, name)) return send(res, 404, { error: 'not found' });
      const body = await readBody(req, { upload: 8 * 1024 * 1024, 'story/start': 1024 * 1024 }[name]);
      const user = adminUser(body);
      if (isLang(body.lang)) lang = body.lang;
      if (!user) return send(res, 401, { error: t(lang, 'adm.loginAgain') });
      if (!(await isAdmin(user))) return send(res, 403, { error: t(lang, 'noAccess') });
      const out = await ADMIN_API[name](body, lang, user);
      if (!out.file) return send(res, 200, out, { 'Cache-Control': 'no-store' });
      res.writeHead(200, {
        'Content-Type': out.file.name.endsWith('.zip') ? 'application/zip' : 'application/pdf',
        'Content-Length': out.file.body.length,
        'Cache-Control': 'no-store',
        'Access-Control-Expose-Headers': 'X-File-Name, X-File-Parts',
        'X-File-Name': encodeURIComponent(out.file.name),
        'X-File-Parts': out.parts,
      });
      return res.end(out.file.body);
    }
    if (url.pathname === '/api/story-upload' && req.method === 'POST') {
      if (isLang(url.searchParams.get('lang'))) lang = url.searchParams.get('lang');
      await stories.upload(url.searchParams.get('token'), req, lang);
      return send(res, 200, { stories: stories.list() }, { 'Cache-Control': 'no-store' });
    }
    if (url.pathname === '/api/callback' && req.method === 'POST') {
      const body = await readBody(req);
      if (isLang(body.lang)) lang = body.lang;
      await requestCall(verifyInitData(body.initData), body, lang, req.headers['cf-connecting-ip'] || req.socket.remoteAddress);
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/order' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verifyInitData(body.initData);
      lang = isLang(body.order?.lang) ? body.order.lang : langOf(user?.id, user);
      // Telegram imzosi bor, lekin eskirgan yoki noto'g'ri — ilovani qayta ochish kerak. Imzosiz — oddiy brauzer
      if (BOT_TOKEN && !user && body.initData) return send(res, 401, { error: t(lang, 'openInTelegram') });
      const webIp = user ? null : req.headers['cf-connecting-ip'] || req.socket.remoteAddress;
      const order = await placeOrder(user, body.order || {}, lang, webIp);
      return send(res, 200, { ok: true, orderId: order.id, link: order.link, botUrl: botLink(order) }, { 'Cache-Control': 'no-store' });
    }
    if (url.pathname === '/api/profile' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verifyInitData(body.initData);
      if (!user) return send(res, 401, { error: 'unauthorized' });
      const u = db.users[user.id] || {};
      return send(res, 200, { phone: u.phone || u.lastPhone || null, name: u.contactName || null, lang: savedLang(user.id), isAdmin: await isAdmin(user) });
    }
    if (url.pathname === '/api/lang' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verifyInitData(body.initData);
      if (!user) return send(res, 401, { error: 'unauthorized' });
      if (!isLang(body.lang)) return send(res, 400, { error: 'lang' });
      await saveLang(user.id, body.lang);
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/orders' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verifyInitData(body.initData);
      const own = ownOrders(body, user);
      if (!own) return send(res, 401, { error: 'unauthorized' });
      return send(res, 200, { orders: own.slice(-50).reverse().map(publicOrder) }, { 'Cache-Control': 'no-store' });
    }
    if (url.pathname === '/api/orders/confirm' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verifyInitData(body.initData);
      const own = ownOrders(body, user);
      if (!own) return send(res, 401, { error: 'unauthorized' });
      lang = isLang(body.lang) ? body.lang : langOf(user?.id, user);
      const order = own.find((o) => o.id === Number(body.id));
      if (!order) return send(res, 404, { error: t(lang, 'notFound') });
      if (!canConfirm(order)) return send(res, 400, { error: t(lang, 'notShippedOrClosed') });
      await confirmReceived(order, user?.first_name);
      return send(res, 200, { ok: true, order: publicOrder(order) });
    }
    if (url.pathname === '/api/orders/receipt' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verifyInitData(body.initData);
      const own = ownOrders(body, user);
      if (!own) return send(res, 401, { error: 'unauthorized' });
      lang = isLang(body.lang) ? body.lang : langOf(user?.id, user);
      const order = own.find((o) => o.id === Number(body.id));
      if (!order) return send(res, 404, { error: t(lang, 'notFound') });
      if (!order.user) return send(res, 409, { error: t(lang, 'receiptNoChat') });
      await sendReceipt(order, order.user.id, lang);
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/geocode' && req.method === 'GET') {
      const lat = Number(url.searchParams.get('lat'));
      const lon = Number(url.searchParams.get('lon'));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return send(res, 400, { error: 'koordinata' });
      }
      return send(res, 200, { address: await reverseGeocode(lat, lon, isLang(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'uz') });
    }
    if (url.pathname === '/health') return send(res, 200, { ok: true });

    // Statik fayllar
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method' });
    let rel = pathname;
    if (rel.endsWith('/')) rel += 'index.html';
    const story = rel.match(/^\/stories\/([\w.-]+)$/);
    if (story) {
      const found = stories.file(story[1]);
      if (!found) return send(res, 404, { error: 'not found' });
      return sendRange(req, res, found.file, { 'Cache-Control': `private, max-age=${Math.floor(found.left / 1000)}` });
    }
    let file = null;
    const upload = rel.match(/^\/img\/uploads\/([\w-]+\.(?:jpg|png|webp))$/);
    if (upload && existsSync(path.join(UPLOADS_DIR, upload[1]))) file = path.join(UPLOADS_DIR, upload[1]);
    for (const dir of file ? [] : STATIC_DIRS) {
      const f = path.normalize(path.join(dir, rel));
      if (f.startsWith(dir + path.sep) && existsSync(f) && statSync(f).isFile()) { file = f; break; }
    }
    if (!file) return send(res, 404, { error: 'not found' });
    const ext = path.extname(file).toLowerCase();
    // Vite assets/ fayllari nomida hash bor — uzoq keshlash xavfsiz
    const cache = /^\/assets\//.test(rel) ? 'public, max-age=31536000, immutable'
      : /^\/img\//.test(rel) ? 'public, max-age=604800' : 'no-cache';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': cache,
    });
    if (req.method === 'HEAD') return res.end();
    pipeline(createReadStream(file), res, () => {});
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error(e);
    send(res, status, { error: status < 500 ? e.message : t(lang, 'serverError') });
  }
});

server.requestTimeout = 20 * 60000; // sekin internetda video yuklash 5 daqiqadan oshishi mumkin
server.listen(PORT, () => {
  console.log(`🌐 Mini app: http://localhost:${PORT}/`);
  if (WEBAPP_URL !== '/') console.log(`🔗 WEBAPP_URL: ${WEBAPP_URL}`);
});
(BOT_DISABLED ? Promise.resolve(false) : setupBot()).then((ok) => {
  if (!ok) return;
  const tick = () => dailyReport().catch((e) => console.error('Kunlik hisobot:', e.message));
  tick();
  setInterval(tick, 30000);
  return poll();
}).catch((e) => console.error('Bot ishga tushmadi:', e.message));
