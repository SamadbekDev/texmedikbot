// Erkin litsenziyali (Wikimedia Commons) rasmlarni yuklab, mahsulotlarga asosiy rasm qilib qo'yish.
// Tanlov va mualliflar: scripts/stock-images.json  ({ [productId]: [{ thumb, author, license, licenseUrl, source }] })
// Ishlatish: node scripts/stock-images.mjs   (scrape.mjs ham oxirida o'zi chaqiradi)
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PICKS = path.join(ROOT, 'scripts', 'stock-images.json');
const IMG_DIR = path.join(ROOT, 'webapp', 'public', 'img', 'stock');
const PRODUCTS = path.join(ROOT, 'webapp', 'public', 'data', 'products.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function download(url, dest) {
  try {
    await access(dest);
    return true; // allaqachon bor
  } catch {}
  for (let t = 0; t < 5; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'TexMedikImageFetcher/1.0 (product catalog)' } });
    if (r.ok) {
      await writeFile(dest, Buffer.from(await r.arrayBuffer()));
      await sleep(1200); // Wikimedia serverlarini qiynamaslik uchun
      return true;
    }
    console.warn(`  ${r.status} — kutish...`);
    await sleep(5000 * (t + 1));
  }
  return false;
}

/** products.json dagi mahsulotlarga stok rasmlarni qo'llaydi (rasmlar papkada bo'lishi kerak) */
export async function applyStockImages(data, { fetchMissing = true } = {}) {
  const picks = JSON.parse(await readFile(PICKS, 'utf8'));
  await mkdir(IMG_DIR, { recursive: true });
  let n = 0;
  for (const p of data.products) {
    const own = p.originalImages || p.images;
    p.originalImages = own;
    const list = picks[p.id];
    if (!list) {
      p.images = own;
      delete p.imageCredits;
      continue;
    }
    const stock = [];
    const credits = [];
    for (const [i, s] of list.entries()) {
      const ext = (s.thumb.match(/\.(jpe?g|png)(\?|$)/i) || [, 'jpg'])[1].toLowerCase().replace('jpeg', 'jpg');
      const file = `${p.id}_${i}.${ext}`;
      const ok = fetchMissing ? await download(s.thumb, path.join(IMG_DIR, file)) : true;
      if (!ok) continue;
      stock.push(`img/stock/${file}`);
      credits.push({
        image: `img/stock/${file}`,
        author: s.author || 'Wikimedia Commons',
        license: s.license,
        licenseUrl: s.licenseUrl,
        source: s.source,
      });
    }
    // Avval stok rasm, keyin do'konning o'z fotosuratlari (haqiqiy mahsulot)
    p.images = [...stock, ...own];
    if (credits.length) p.imageCredits = credits;
    n++;
  }
  return n;
}

// To'g'ridan-to'g'ri ishga tushirilganda
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(await readFile(PRODUCTS, 'utf8'));
  const n = await applyStockImages(data);
  await writeFile(PRODUCTS, JSON.stringify(data, null, 1));
  console.log(`Tayyor: ${n} ta mahsulotga stok rasm qo'yildi`);
}
