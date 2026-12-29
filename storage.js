// Ma'lumotlar ombori: bitta SQLite fayl — data/texmedik.db (Node ichidagi node:sqlite, qo'shimcha kutubxonasiz).
// Har yozuv `data` ustunida to'liq JSON bo'lib turadi (yangi maydon qo'shilsa bazani o'zgartirish shart emas),
// SQL so'rovlar uchun muhim maydonlar alohida ustun bo'lib ko'rinadi (GENERATED — `data` dan o'zi hisoblanadi).
import path from 'node:path';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export const DB_NAME = 'texmedik.db';
const VERSION = 1;
const OLD_FILES = ['catalog.json', 'orders.json', 'users.json', 'admins.json', 'sessions.json', 'reports.json'];
const OLD_DIR = 'json-eski';

const field = (name, json, type = 'TEXT') => `${name} ${type} GENERATED ALWAYS AS (data ->> '$.${json}') VIRTUAL`;
const ROW = 'position INTEGER NOT NULL, data TEXT NOT NULL CHECK (json_valid(data))';
const SCHEMA = `
  CREATE TABLE categories (id INTEGER PRIMARY KEY, ${ROW},
    ${field('name', 'name.uz')});
  CREATE TABLE products (id INTEGER PRIMARY KEY, ${ROW},
    ${field('name', 'name.uz')}, ${field('price', 'price', 'INTEGER')}, ${field('cost', 'cost', 'INTEGER')},
    ${field('category_id', 'categoryId', 'INTEGER')}, ${field('in_stock', 'inStock', 'INTEGER')},
    ${field('hidden', 'hidden', 'INTEGER')}, ${field('deleted', 'deleted', 'INTEGER')});
  CREATE TABLE orders (id INTEGER PRIMARY KEY, ${ROW},
    ${field('created_at', 'createdAt')}, ${field('status', 'status')}, ${field('total', 'total', 'INTEGER')},
    ${field('user_id', 'user.id', 'INTEGER')}, ${field('name', 'name')}, ${field('phone', 'phone')},
    ${field('payment', 'payment')}, ${field('address', 'delivery.address')});
  CREATE TABLE users (id INTEGER PRIMARY KEY, ${ROW},
    ${field('first_name', 'first_name')}, ${field('username', 'username')}, ${field('lang', 'lang')},
    ${field('phone', 'phone')}, ${field('last_phone', 'lastPhone')});
  CREATE TABLE admins (id INTEGER PRIMARY KEY, ${ROW},
    ${field('added_by', 'addedBy', 'INTEGER')}, ${field('added_at', 'addedAt')});
  CREATE TABLE sessions (id TEXT PRIMARY KEY, ${ROW},
    ${field('user_id', 'userId', 'INTEGER')}, ${field('until', 'until', 'INTEGER')});
  CREATE TABLE state (id TEXT PRIMARY KEY, ${ROW});
  CREATE VIEW order_items AS
    SELECT o.id AS order_id, i.value ->> '$.id' AS product_id, i.value ->> '$.name' AS name, i.value ->> '$.price' AS price,
           i.value ->> '$.qty' AS qty, i.value ->> '$.sum' AS sum, i.value ->> '$.cost' AS cost
    FROM orders o, json_each(o.data, '$.items') i;
`;

const byId = (list) => (list || []).map((x) => [x.id, x]);

/** Papkada hali bazaga ko'chirilmagan (yoki chetga olinmagan) eski JSON fayllar bor */
export const needsMigration = (dir) => OLD_FILES.some((f) => existsSync(path.join(dir, f)));

export function openStorage(dir) {
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, DB_NAME), { timeout: 3000 });
  db.exec('PRAGMA journal_mode = WAL'); // baza boshqa dasturda ochiq tursa ham bot yoza oladi

  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      fn();
      db.exec('COMMIT');
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch { /* SQLite o'zi bekor qilgan bo'lishi mumkin */ }
      throw e;
    }
  }

  // jadval → Map(id → oxirgi yozilgan holati): faqat o'zgargan qatorlarni yozish uchun
  const written = {};
  /** Jadvallarni berilgan ro'yxatlarga tenglashtiradi: { jadval: [[id, qiymat]] } */
  function save(lists, before) {
    const next = {};
    transaction(() => {
      before?.();
      for (const [table, list] of Object.entries(lists)) {
        const old = written[table] || new Map();
        const now = (next[table] = new Map());
        const put = db.prepare(`INSERT INTO ${table} (id, position, data) VALUES (?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET position = excluded.position, data = excluded.data`);
        list.forEach(([id, value], position) => {
          const key = String(id);
          if (now.has(key)) throw new Error(`${table}: ${key} takrorlangan`);
          const data = JSON.stringify(value);
          now.set(key, `${position}:${data}`);
          if (old.get(key) !== now.get(key)) put.run(id, position, data);
        });
        const del = db.prepare(`DELETE FROM ${table} WHERE id = ?`);
        for (const key of old.keys()) if (!now.has(key)) del.run(key);
      }
    });
    Object.assign(written, next); // faqat COMMIT dan keyin — xato bo'lsa keyingi safar qayta yoziladi
  }
  function load(table) {
    const rows = db.prepare(`SELECT id, position, data FROM ${table} ORDER BY position, id`).all();
    written[table] = new Map(rows.map((r) => [String(r.id), `${r.position}:${r.data}`]));
    return rows.map((r) => [r.id, JSON.parse(r.data)]);
  }

  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version > VERSION) throw new Error(`Baza dasturning yangiroq versiyasida yaratilgan (${version})`);
  if (version === 0) {
    const old = readOldFiles(dir);
    save(old, () => db.exec(`${SCHEMA} PRAGMA user_version = ${VERSION};`));
    if (old.products.length || old.orders.length) {
      console.log(`🗄 JSON fayllar bazaga ko'chirildi: ${old.products.length} mahsulot, ${old.orders.length} buyurtma, ${old.users.length} foydalanuvchi`);
    }
  }
  // Ko'chirilgan fayllar o'chirilmaydi, chetga olinadi (baza tayyor — ular endi o'qilmaydi)
  for (const f of OLD_FILES.filter((x) => existsSync(path.join(dir, x)))) {
    try {
      mkdirSync(path.join(dir, OLD_DIR), { recursive: true });
      const to = path.join(dir, OLD_DIR, f);
      renameSync(path.join(dir, f), existsSync(to) ? `${to}.${Date.now()}` : to);
    } catch (e) { console.warn(`⚠️ ${f} chetga olinmadi:`, e.message); }
  }

  const state = Object.fromEntries(load('state'));
  function saveState(key, value, lists) {
    save({ ...lists, state: Object.entries({ ...state, [key]: value }) });
    state[key] = structuredClone(value);
  }

  return {
    orders: load('orders').map(([, o]) => o),
    users: Object.fromEntries(load('users')),
    admins: load('admins').map(([, a]) => a),
    sessions: Object.fromEntries(load('sessions')),
    report: structuredClone(state.report ?? null),
    shop: structuredClone(state.shop ?? null),
    stories: structuredClone(state.stories ?? []),

    saveOrdersAndUsers: (orders, users) => save({ orders: byId(orders), users: Object.entries(users) }),
    saveAdmins: (admins) => save({ admins: byId(admins) }),
    saveSessions: (sessions) => save({ sessions: Object.entries(sessions) }),
    saveReport: (report) => saveState('report', report),
    saveShop: (shop) => saveState('shop', shop),
    saveStories: (stories) => saveState('stories', stories),

    /** null — katalog hali yaratilmagan */
    loadCatalog() {
      const categories = load('categories').map(([, c]) => c);
      const products = load('products').map(([, p]) => p);
      return state.catalog ? { ...state.catalog, categories, products } : null;
    },
    saveCatalog: ({ categories, products, ...rest }) => saveState('catalog', rest, { categories: byId(categories), products: byId(products) }),

    /** Zaxira uchun bazaning to'liq nusxasi (Buffer) — kirish sessiyalari, hisobot holati va storislarsiz */
    snapshot() {
      const file = path.join(dir, `zaxira-${process.pid}-${Date.now()}.tmp`);
      try {
        db.prepare('VACUUM INTO ?').run(file);
        const copy = new DatabaseSync(file);
        try {
          // oxirgi VACUUM — o'chirilgan sessiyalar fayl ichida ham qolmasligi uchun
          copy.exec("DELETE FROM sessions; DELETE FROM state WHERE id IN ('report', 'stories'); VACUUM;");
        } finally { copy.close(); }
        return readFileSync(file);
      } finally { rmSync(file, { force: true }); }
    },
  };
}

// Buzilgan fayl bo'lsa to'xtaymiz: ma'lumot jimgina yo'qolib qolmasin
function readOldFiles(dir) {
  const read = (name) => {
    const file = path.join(dir, name);
    if (!existsSync(file)) return null;
    try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${file} o'qilmadi: ${e.message}`); }
  };
  const { categories, products, ...rest } = read('catalog.json') || {};
  const report = read('reports.json');
  return {
    categories: byId(categories),
    products: byId(products),
    orders: byId(read('orders.json')),
    users: Object.entries(read('users.json') || {}),
    admins: byId(read('admins.json')),
    sessions: Object.entries(read('sessions.json') || {}),
    state: [...(products ? [['catalog', rest]] : []), ...(report ? [['report', report]] : [])],
  };
}
