// Do'kon ma'lumotlari: telefonlar, manzil, xaritadagi joy va ish vaqti.
// Boshlang'ich qiymat .env dan; admin panelda saqlangach bazadagisi (state jadvali) ishlatiladi.
import { LANGS, t } from './server-i18n.js';

const MAX_PHONES = 5;
const DAYS = { uz: ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sh', 'Ya'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "1-5 10:00-17:00, 6 11:00-18:00" → 7 kunlik ro'yxat: [{ open, close } | null] (1 — dushanba) */
function parseHours(text) {
  const week = Array(7).fill(null);
  for (const s of text.split(',').map((x) => x.trim()).filter(Boolean)) {
    const m = s.match(/^([1-7])(?:-([1-7]))? (\d\d:\d\d)-(\d\d:\d\d)$/);
    if (!m) { console.warn(`⚠️ SHOP_HOURS noto'g'ri yozilgan: ${s}`); continue; }
    for (let d = Number(m[1]); d <= Number(m[2] || m[1]); d++) week[d - 1] = { open: m[3], close: m[4] };
  }
  return week;
}

/** Vaqti bir xil ketma-ket kunlar birlashadi: Du–Ju 10:00–17:00 */
function groupHours(week) {
  const groups = [];
  week.forEach((x, i) => {
    if (!x) return;
    const last = groups.at(-1);
    if (last && last.to === i && last.open === x.open && last.close === x.close) last.to = i + 1;
    else groups.push({ from: i + 1, to: i + 1, open: x.open, close: x.close });
  });
  return groups.map((g) => ({
    ...g,
    days: Object.fromEntries(LANGS.map((l) => [l, g.from === g.to ? DAYS[l][g.from - 1] : `${DAYS[l][g.from - 1]}–${DAYS[l][g.to - 1]}`])),
  }));
}

const socialUrl = (v, site) => (!v ? '' : /^https?:\/\//.test(v) ? v : `https://${site}/${v.replace(/^@/, '')}`);

export function createShop({ env, saved, save }) {
  const defaults = {
    phones: (env.SHOP_PHONES || '+998 97 464 09 09, +998 90 027 40 06').split(',').map((s) => s.trim()).filter(Boolean),
    address: {
      uz: env.SHOP_ADDRESS || "Toshkent shahri, Chilonzor tumani, Lutfiy ko'chasi, 4-uy",
      ru: env.SHOP_ADDRESS_RU || env.SHOP_ADDRESS || 'Ташкент, Чиланзарский район, ул. Лутфи, 4 дом',
      en: env.SHOP_ADDRESS_EN || env.SHOP_ADDRESS || '4 Lutfiy Street, Chilonzor District, Tashkent',
    },
    week: parseHours(env.SHOP_HOURS ?? '1-5 10:00-17:00, 6 11:00-18:00'),
    point: null, // { lat, lon } — tanlanmagan bo'lsa Yandex xaritasidagi do'kon sahifasi ochiladi
  };
  const telegram = env.SHOP_TELEGRAM || '@texmedik';
  let data = { ...defaults, ...saved };

  const shop = {
    name: env.SHOP_NAME || 'TexMedik',
    telegram,
    get phones() { return data.phones; },
    get address() { return data.address; },
    get hours() { return groupHours(data.week); },
    get map() {
      return data.point ? `https://yandex.uz/maps/?pt=${data.point.lon},${data.point.lat}&z=17&l=map` : 'https://yandex.uz/maps/org/182067572734';
    },
    /** Bot xabaridagi manzil. Qavat faqat boshlang'ich manzilga tegishli */
    fullAddress(lang) {
      const text = data.address[lang] || data.address.uz;
      return data.address.uz === defaults.address.uz ? `${text}, ${{ uz: '1-qavat', ru: '1 этаж', en: '1st floor' }[lang]}` : text;
    },

    /** Mini ilova uchun (bo'sh tarmoqlar ko'rinmaydi) */
    public: () => ({
      phones: shop.phones,
      address: shop.address,
      hours: shop.hours,
      map: shop.map,
      telegram: socialUrl(telegram, 't.me'),
      instagram: socialUrl(env.SHOP_INSTAGRAM, 'instagram.com'),
      facebook: socialUrl(env.SHOP_FACEBOOK, 'facebook.com'),
    }),

    settings: () => ({ phones: data.phones, address: data.address, week: data.week, point: data.point }),
    update(input, lang) {
      const bad = (key) => Object.assign(new Error(t(lang, key)), { status: 400 });
      const phones = new Map(); // takror raqamlar bitta bo'lib qoladi
      for (const raw of Array.isArray(input.phones) ? input.phones : []) {
        const digits = String(raw ?? '').replace(/\D/g, '');
        if (digits.startsWith('998') ? digits.length !== 12 : digits.length < 9 || digits.length > 15) throw bad('adm.shopPhone');
        if (!phones.has(digits)) phones.set(digits, String(raw).trim().slice(0, 25));
      }
      if (!phones.size || phones.size > MAX_PHONES) throw bad('adm.shopPhone');

      const address = Object.fromEntries(LANGS.map((l) => [l, String(input.address?.[l] ?? '').trim().slice(0, 200)]).filter(([, s]) => s));
      if (!address.uz) throw bad('adm.shopAddress');

      if (!Array.isArray(input.week) || input.week.length !== 7) throw bad('adm.shopHours');
      const week = input.week.map((x) => {
        if (!x) return null;
        if (!TIME.test(x.open) || !TIME.test(x.close) || x.open >= x.close) throw bad('adm.shopHours');
        return { open: x.open, close: x.close };
      });

      const { lat, lon } = input.point || {};
      const point = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;

      const next = { phones: [...phones.values()], address, week, point, updatedAt: Date.now() };
      save(next);
      data = next;
    },
    version: () => data.updatedAt || 0,
  };
  return shop;
}
