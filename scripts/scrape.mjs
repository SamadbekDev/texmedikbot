// texmedik.gl.uz saytidan mahsulotlarni (nomi, narxi, rasmlari, kategoriyasi) yig'ish.
// Ishlatish: node scripts/scrape.mjs        (rasmlarni ham yuklab oladi)
//            node scripts/scrape.mjs --no-images
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://texmedik.gl.uz';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const IMG_DIR = path.join(ROOT, 'webapp', 'public', 'img', 'products');
const OUT = path.join(ROOT, 'webapp', 'public', 'data', 'products.json');
const withImages = !process.argv.includes('--no-images');

// Saytdagi ruscha kategoriya nomlarini o'zbekchaga keltirish
const CAT_UZ = {
  'прочее медицинское оборудование': 'Boshqa tibbiy uskunalar',
  'прочие медицинское оборудование': 'Boshqa tibbiy uskunalar',
  'медицинские лабораторные центрифуги': 'Laboratoriya sentrifugalari',
  'прочие диагностическое оборудование': 'Diagnostika uskunalari',
  'тонометры': 'Tonometrlar',
  'прочие измерительные приборы': "O'lchov asboblari",
  'инвалидные кресла-коляски': 'Nogironlar aravachalari',
  'медицинские анализаторы': 'Tibbiy analizatorlar',
  'электрокардиографы': 'Elektrokardiograflar',
  'прочие медицинская мебель': 'Tibbiy mebel',
  'медицинский шланг': 'Tibbiy shlanglar',
  'прочая медтехника': 'Boshqa tibbiy texnika',
};

const sleep =(ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, asBuffer = false, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return asBuffer ? Buffer.from(await res.arrayBuffer()) : await res.text();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(800 * (i + 1));
    }
  }
}

const decode = (s) =>
  s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
   .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function parseProducts(html) {
  // Kategoriya sahifasining pastidagi "Tavsiya etilganlar" bloki har sahifada takrorlanadi — uni tashlab ketamiz
  const cut = html.indexOf('Tavsiya etilganlar');
  if (cut > 0) html = html.slice(0, cut);
  const parts = html.split('product-item__parent').slice(1);
  const items = [];
  for (const p of parts) {
    const link = p.match(/<a href="(\/uz\/proposal\/[^"]+-(\d+)\/)" class="font-medium">([^<]+)<\/a>/);
    if (!link) continue;
    const images = [...p.matchAll(/data-src="(https:\/\/files\.glotr\.uz[^"]+)"/g)].map((m) => m[1]);
    const priceBlock = p.match(/proposal-price">([\s\S]*?)<\/div>/);
    let price = 0;
    if (priceBlock) {
      const m = priceBlock[1].replace(/<[^>]+>/g, ' ').match(/([\d\s]+)\s*so'm/);
      if (m) price = Number(m[1].replace(/\s/g, ''));
    }
    const stock = p.match(/class="text-(success|danger|warning)">\s*([^<]+?)\s*</);
    items.push({
      id: Number(link[2]),
      name: decode(link[3]),
      price,
      inStock: stock ? stock[1] === 'success' : true,
      images: [...new Set(images)],
      url: BASE + link[1],
    });
  }
  return items;
}

async function main() {
  const catsHtml = await get(`${BASE}/uz/categories/`);
  // To'liq ro'yxat kategoriya sahifasining yon panelida (sidebar) bor
  const firstCat = catsHtml.match(/href="(\/uz\/proposals\/[a-z0-9-]+-\d+\/)"/)[1];
  const sideHtml = await get(BASE + firstCat);
  const catLinks = [...new Set([...(catsHtml + sideHtml).matchAll(/href="(\/uz\/proposals\/[a-z0-9-]+-(\d+)\/)"/g)].map((m) => m[1]))]
    .filter((l) => !/new-proposals/.test(l));
  console.log(`Kategoriyalar: ${catLinks.length}`);

  const products = new Map();
  const categories = [];
  for (const link of catLinks) {
    let catId = Number(link.match(/-(\d+)\/$/)[1]);
    let html;
    try { html = await get(BASE + link); } catch (e) { console.warn('xato', link, e.message); continue; }
    let title = decode((html.match(/<title>([^<|]+)/) || [, link])[1]);
    title = CAT_UZ[title.toLowerCase()] || title;
    let page = 1, items = parseProducts(html), all = [...items];
    // ehtiyot uchun sahifalash (?page=N) — yangi mahsulot chiqmaguncha
    while (items.length >= 20 && page < 30) {
      page++;
      const more = parseProducts(await get(`${BASE}${link}?page=${page}`));
      const fresh = more.filter((x) => !all.some((y) => y.id === x.id));
      if (!fresh.length) break;
      all.push(...fresh); items = more;
    }
    if (!all.length) continue;
    const same = categories.find((c) => c.name.toLowerCase() === title.toLowerCase());
    if (same) { catId = same.id; same.count += all.length; }
    else categories.push({ id: catId, name: title, count: all.length });
    for (const it of all) {
      const ex = products.get(it.id);
      if (ex) { if (!ex.categories.includes(catId)) ex.categories.push(catId); }
      else products.set(it.id, { ...it, categories: [catId] });
    }
    console.log(`  ${title}: ${all.length}`);
    await sleep(250);
  }

  const list = [...products.values()].filter((p) => p.price > 0 || p.images.length);

  // Mahsulot sahifasidan qisqa tavsif
  for (const p of list) {
    try {
      const html = await get(p.url);
      const m = html.match(/<span class="font-bold">Tavsifi<\/span>[\s\S]*?accordion-content[^>]*>([\s\S]*?)<\/div>/);
      if (m) {
        let d = decode(m[1].replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '));
        d = d.split(/\s(?:Qator|Kompaniya haqida|Tovarlar qatori|Assortiment)\s*:/i)[0];
        if (d.toLowerCase().startsWith(p.name.toLowerCase())) d = d.slice(p.name.length);
        d = d.replace(/^\s*[-–:.]?\s*(Tavsif\s*:)?\s*/i, '').trim();
        if (d.length > 3) p.description = d.slice(0, 1200);
      }
    } catch (e) { console.warn('tavsif xato', p.url, e.message); }
    await sleep(150);
  }
  if (withImages) {
    await mkdir(IMG_DIR, { recursive: true });
    let n = 0;
    for (const p of list) {
      const local = [];
      for (const [i, src] of p.images.slice(0, 3).entries()) {
        const ext = (src.match(/\.(jpe?g|png|webp|gif)(\?|$)/i) || [, 'jpg'])[1].toLowerCase();
        const file = `${p.id}_${i}.${ext}`;
        const dest = path.join(IMG_DIR, file);
        try {
          await access(dest);
        } catch {
          try { await writeFile(dest, await get(src, true)); } catch (e) { console.warn('rasm xato', src, e.message); continue; }
        }
        local.push(`img/products/${file}`);
      }
      p.remote = p.images;
      p.images = local.length ? local : p.images;
      if (++n % 25 === 0) console.log(`  rasmlar: ${n}/${list.length}`);
    }
  }

  categories.sort((a, b) => b.count - a.count);
  const data = { updatedAt: new Date().toISOString(), source: BASE, categories, products: list };
  // Erkin litsenziyali chiroyli rasmlar (scripts/stock-images.json) — asosiy rasm qilib qo'yiladi
  const { applyStockImages } = await import('./stock-images.mjs');
  console.log(`Stok rasmlar: ${await applyStockImages(data)} ta mahsulot`);
  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1));
  // Yangi mahsulotlar uchun tarjima qo'shish kerakligini eslatamiz
  const tr = JSON.parse(await readFile(path.join(path.dirname(OUT), 'products.i18n.json'), 'utf8').catch(() => '{}'));
  const missing = list.filter((p) => !tr.products?.[p.id]);
  if (missing.length) console.warn(`⚠️ Tarjimasi yo'q (products.i18n.json ga qo'shing):\n${missing.map((p) => `  ${p.id}  ${p.name}`).join('\n')}`);
  console.log(`Tayyor: ${list.length} mahsulot, ${categories.length} kategoriya -> ${path.relative(ROOT, OUT)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
