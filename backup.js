// Zaxira: baza va rasmlar bitta (juda katta bo'lsa bir nechta) zip faylda. Tiklash: scripts/restore.mjs
// Kirish sessiyalari va .env (bot tokeni) ataylab qo'shilmaydi.
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { zipSync } from 'fflate';

const FILES = ['catalog.json', 'orders.json', 'users.json', 'admins.json'];
const MAX = 45e6; // Telegram botdan 50 MB gacha fayl qabul qiladi

async function images(dir, prefix) {
  const list = await readdir(dir, { recursive: true, withFileTypes: true }).catch((e) => {
    if (e.code === 'ENOENT') return [];
    throw e;
  });
  return list.filter((f) => f.isFile()).map((f) => {
    const file = path.join(f.parentPath, f.name);
    return { file, name: `${prefix}/${path.relative(dir, file).replaceAll('\\', '/')}` };
  });
}

/** → [Buffer] — har biri alohida ochiladigan zip */
export async function makeBackup({ dataDir, publicDir, max = MAX }) {
  const entries = [
    ...FILES.map((name) => ({ file: path.join(dataDir, name), name: `data/${name}`, optional: name !== 'catalog.json' })),
    ...(await images(path.join(dataDir, 'uploads'), 'data/uploads')),
    ...(await images(path.join(publicDir, 'img'), 'webapp/public/img')),
  ];
  const parts = [];
  let part = {}, size = 0;
  for (const { file, name, optional } of entries) {
    const body = await readFile(file).catch((e) => {
      if (optional && e.code === 'ENOENT') return null;
      throw e;
    });
    if (!body) continue;
    if (size && size + body.length > max) {
      parts.push(part);
      part = {};
      size = 0;
    }
    part[name] = [new Uint8Array(body), { level: name.endsWith('.json') ? 6 : 0 }]; // rasmlar allaqachon siqilgan
    size += body.length;
  }
  parts.push(part);
  return parts.map((p) => Buffer.from(zipSync(p)));
}
