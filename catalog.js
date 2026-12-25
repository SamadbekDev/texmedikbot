// Katalog: kategoriyalar va mahsulotlar (data/catalog.json). Admin paneldagi barcha o'zgarishlar shu yerga yoziladi.
// DIQQAT: tan narx (cost) faqat admin API orqali beriladi — publicCatalog() uni hech qachon qaytarmasligi kerak.
import crypto from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LANGS, t } from './server-i18n.js';
import { SEED_CATEGORIES, SEED_OTHER } from './catalog-seed.js';

const MAX_PRICE = 1e11;
const MAX_IMAGES = 8;
const IMAGE_RE = /^img\/(products|stock|uploads)\/[\w-]+\.(jpe?g|png|webp|gif)$/i;

const bad = (lang, key, ...args) => Object.assign(new Error(t(lang, key, ...args)), { status: 400 });
const clip = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
/** { uz, ru, en } — bo'sh tillar tashlab ketiladi (ko'rsatishda o'zbekchasi olinadi) */
const texts = (v, n) => Object.fromEntries(LANGS.map((l) => [l, clip(v?.[l], n)]).filter(([, s]) => s));
const pick = (v, lang) => v?.[lang] || v?.uz || '';

export async function openCatalog({ file, uploadsDir, seedFile, seedNamesFile, saveJson }) {
  let data;
  try {
    data = JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    // Fayl bor, lekin buzilgan bo'lsa — to'xtaymiz: ustidan yangi katalog yozib, narxlarni yo'qotib qo'ymaslik uchun
    if (e.code !== 'ENOENT') throw new Error(`Katalog o'qilmadi (${file}): ${e.message}`);
    data = await seed(seedFile, seedNamesFile);
    await saveJson(file, data);
    console.log(`📚 Katalog yaratildi: ${data.products.length} mahsulot, ${data.categories.length} kategoriya`);
  }
  let byId = new Map(data.products.map((p) => [p.id, p]));

  // O'zgarishlar navbat bilan: avval diskka yoziladi, keyingina xotirada almashadi
  let queue = Promise.resolve();
  function update(fn) {
    const run = queue.then(async () => {
      const next = structuredClone(data);
      const result = fn(next);
      next.updatedAt = new Date().toISOString();
      await saveJson(file, next);
      data = next;
      byId = new Map(next.products.map((p) => [p.id, p]));
      return result;
    });
    queue = run.catch(() => {});
    return run;
  }

  const live = (d) => d.products.filter((p) => !p.deleted);
  const onSale = (p) => !!p && !p.deleted && !p.hidden && p.price > 0;

  return {
    /** O'chirilganlari bilan birga — eski buyurtmalar uchun */
    get: (id) => byId.get(id),
    getForSale: (id) => (onSale(byId.get(id)) ? byId.get(id) : null),
    name: (id, lang, fallback) => pick(byId.get(id)?.name, lang) || fallback,

    publicCatalog: () => ({
      updatedAt: data.updatedAt,
      categories: data.categories,
      products: data.products.filter(onSale).map((p) => ({
        id: p.id, name: p.name, description: p.description, price: p.price, categoryId: p.categoryId,
        inStock: p.inStock, images: p.images, imageCredits: p.imageCredits,
      })),
    }),
    adminCatalog: () => ({ categories: data.categories, products: live(data) }),

    saveProduct: (input, lang) => update((d) => {
      const isNew = input.id == null;
      const old = isNew ? null : live(d).find((p) => p.id === Number(input.id));
      if (!isNew && !old) throw bad(lang, 'adm.productNotFound');

      const name = texts(input.name, 200);
      if (!name.uz) throw bad(lang, 'adm.nameRequired');
      if (!Number.isInteger(input.price) || input.price <= 0 || input.price > MAX_PRICE) throw bad(lang, 'adm.priceInvalid');
      if (!Number.isInteger(input.cost) || input.cost < 0 || input.cost > MAX_PRICE) throw bad(lang, 'adm.costInvalid');
      const categoryId = Number(input.categoryId);
      if (!d.categories.some((c) => c.id === categoryId)) throw bad(lang, 'adm.categoryRequired');
      const images = Array.isArray(input.images) ? [...new Set(input.images)] : [];
      if (images.length > MAX_IMAGES || images.some((s) => typeof s !== 'string' || !IMAGE_RE.test(s))) throw bad(lang, 'adm.imageInvalid');

      const now = new Date().toISOString();
      const product = {
        ...(old || { id: Math.max(1000000, ...d.products.map((p) => p.id)) + 1, createdAt: now }),
        name,
        description: texts(input.description, 2000),
        price: input.price,
        cost: input.cost,
        categoryId,
        inStock: input.inStock !== false,
        hidden: input.hidden === true,
        images,
        updatedAt: now,
      };
      const credits = (old?.imageCredits || []).filter((c) => images.includes(c.image));
      if (credits.length) product.imageCredits = credits;
      else delete product.imageCredits;
      if (old) d.products[d.products.indexOf(old)] = product;
      else d.products.unshift(product);
      return product;
    }),

    // Yozuv saqlanib qoladi: eski buyurtmalar va statistika unga tayanadi
    deleteProduct: (id, lang) => update((d) => {
      const p = live(d).find((x) => x.id === Number(id));
      if (!p) throw bad(lang, 'adm.productNotFound');
      p.deleted = true;
    }),

    saveCategory: (input, lang) => update((d) => {
      const name = texts(input.name, 60);
      if (!name.uz) throw bad(lang, 'adm.categoryNameRequired');
      const id = input.id == null ? null : Number(input.id);
      if (d.categories.some((c) => c.id !== id && c.name.uz.toLowerCase() === name.uz.toLowerCase())) throw bad(lang, 'adm.categoryExists');
      if (id == null) {
        d.categories.push({ id: Math.max(0, ...d.categories.map((c) => c.id)) + 1, name });
        return;
      }
      const c = d.categories.find((x) => x.id === id);
      if (!c) throw bad(lang, 'adm.categoryNotFound');
      c.name = name;
    }),
    deleteCategory: (id, lang) => update((d) => {
      const i = d.categories.findIndex((c) => c.id === Number(id));
      if (i < 0) throw bad(lang, 'adm.categoryNotFound');
      const n = live(d).filter((p) => p.categoryId === Number(id)).length;
      if (n) throw bad(lang, 'adm.categoryNotEmpty', n);
      d.categories.splice(i, 1);
    }),
    /** Yangi tartib — id lar ro'yxati; ro'yxatda yo'qlari (boshqa admin hozirgina qo'shgan) oxirida qoladi */
    orderCategories: (ids) => update((d) => {
      const pos = new Map((Array.isArray(ids) ? ids : []).map((id, n) => [Number(id), n]));
      d.categories.sort((a, b) => (pos.get(a.id) ?? Infinity) - (pos.get(b.id) ?? Infinity) || 0);
    }),

    async saveImage(base64, lang) {
      const buf = Buffer.from(typeof base64 === 'string' ? base64 : '', 'base64');
      const ext = imageExt(buf);
      if (!ext) throw bad(lang, 'adm.imageInvalid');
      const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
      await mkdir(uploadsDir, { recursive: true });
      await writeFile(path.join(uploadsDir, name), buf);
      return `img/uploads/${name}`;
    },
  };
}

// Rasm turi fayl nomidan emas, boshidagi baytlardan aniqlanadi
function imageExt(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// Birinchi ishga tushishda: saytdan yig'ilgan mahsulotlar (npm run scrape) + tarjimalar + kategoriyalar
async function seed(seedFile, seedNamesFile) {
  const src = JSON.parse(await readFile(seedFile, 'utf8'));
  const tr = JSON.parse(await readFile(seedNamesFile, 'utf8').catch(() => '{}'));
  const categories = SEED_CATEGORIES.map(({ name }, i) => ({ id: i + 1, name }));
  const otherId = categories.length + 1;
  const now = new Date().toISOString();
  const products = src.products.map((p) => {
    const i = SEED_CATEGORIES.findIndex((c) => c.products.includes(p.id));
    const names = tr.products?.[p.id];
    return {
      id: p.id,
      name: names?.name || { uz: p.name },
      description: tr.descriptions?.[names?.desc] || (p.description ? { uz: p.description } : {}),
      price: p.price,
      cost: null, // hali noma'lum — admin kiritadi
      categoryId: i < 0 ? otherId : i + 1,
      inStock: p.inStock,
      hidden: false,
      images: p.images,
      ...(p.imageCredits ? { imageCredits: p.imageCredits } : {}),
      createdAt: now,
      updatedAt: now,
    };
  });
  if (products.some((p) => p.categoryId === otherId)) categories.push({ id: otherId, name: SEED_OTHER });
  return { updatedAt: now, categories, products };
}
