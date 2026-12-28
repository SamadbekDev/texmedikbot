// Telegram'dagi zaxiradan tiklash (bot to'xtatilgan bo'lishi kerak):
//   npm run restore -- TexMedik-Zaxira-2026-12-24.zip     (bir nechta qism bo'lsa — hammasini yozing)
// Hozirgi data/ papkasi o'chirilmaydi, data-eski-<vaqt> nomi bilan yonida qoladi.
import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { unzipSync } from 'fflate';
import { DB_NAME } from '../storage.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* .env hali yo'q */ }
const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
const stop = (text) => { console.error('❌ ' + text); process.exit(1); };

const zips = process.argv.slice(2);
if (!zips.length) stop('Zaxira faylini yozing: npm run restore -- <fayl.zip>');

const running = await new Promise((resolve) => {
  const s = net.connect(Number(process.env.PORT || 3000), '127.0.0.1');
  s.once('connect', () => { s.destroy(); resolve(true); }).once('error', () => resolve(false));
});
if (running) stop("Bot ishlab turibdi. Avval to'xtating: powershell -ExecutionPolicy Bypass -File run\\stop-bot.ps1");

// Hech narsa yozishdan oldin hamma fayl to'liq o'qiladi va tekshiriladi
const files = {};
for (const zip of zips) {
  try { Object.assign(files, unzipSync(new Uint8Array(await readFile(zip)))); } catch (e) { stop(`${zip} ochilmadi: ${e.message}`); }
}
const target = (name) => {
  const [base, rel] = name.startsWith('data/') ? [DATA_DIR, name.slice(5)]
    : name.startsWith('webapp/public/img/') ? [path.join(ROOT, 'webapp', 'public', 'img'), name.slice(18)] : [];
  const file = base && path.resolve(base, rel);
  return file?.startsWith(base + path.sep) ? file : stop(`Notanish fayl: ${name}`);
};
const plan = Object.entries(files).filter(([name]) => !name.endsWith('/')).map(([name, body]) => [target(name), body, name]);
// SQLite'dan oldingi zaxiralarda JSON fayllar bor — bot birinchi ishga tushganda ularni bazaga o'zi ko'chiradi
const database = files[`data/${DB_NAME}`];
if (!database && !files['data/catalog.json']) stop(`Bu TexMedik zaxirasi emas yoki birinchi qismi yetishmayapti (data/${DB_NAME} yo'q).`);
for (const [, body, name] of plan) if (name.endsWith('.json')) JSON.parse(Buffer.from(body).toString('utf8'));

/** Baza butunligi vaqtinchalik nusxada tekshiriladi */
async function checkDatabase(body) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'texmedik-'));
  try {
    const file = path.join(dir, DB_NAME);
    await writeFile(file, body);
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const { integrity_check: result } = db.prepare('PRAGMA integrity_check').get();
      if (result !== 'ok') throw new Error(result);
      const count = (table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
      return { products: count('products'), orders: count('orders') };
    } finally { db.close(); }
  } finally { await rm(dir, { recursive: true, force: true }); }
}
const counts = database && (await checkDatabase(database).catch((e) => stop(`Zaxiradagi baza buzilgan: ${e.message}`)));

if (existsSync(DATA_DIR)) {
  const old = `${DATA_DIR}-eski-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
  await rename(DATA_DIR, old);
  console.log(`Oldingi ma'lumotlar: ${old}`);
}
for (const [file, body] of plan) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}
const read = (name) => (files[name] ? JSON.parse(Buffer.from(files[name]).toString('utf8')) : []);
const { products, orders } = counts || { products: read('data/catalog.json').products.length, orders: read('data/orders.json').length };
console.log(`✅ Tiklandi: ${products} ta mahsulot, ${orders} ta buyurtma, ${plan.length} ta fayl. Endi botni yoqing.`);
