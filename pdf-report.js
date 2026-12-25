// Kunlik PDF fayllar: hisobot (savdo, foyda, buyurtmalar) va mahsulotlar ro'yxati.
// Ma'lumotlar yo'qolib qolsa, Telegram'dagi oxirgi fayllardan qayta tiklash uchun.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { computeStats } from './stats.js';

const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');
const INK = '#14222d', MUTED = '#647380', LINE = '#dbe3e8', ACCENT = '#0d8f86', SOFT = '#eef6f6', LOSS = '#c8322b';
const M = 36; // sahifa cheti
const LANG = { uz: 0, ru: 1, en: 2 };

const TEXT = {
  report: ['Hisobot', 'Отчёт', 'Report'],
  catalog: ['Mahsulotlar', 'Товары', 'Products'],
  made: ['Tayyorlandi', 'Сформирован', 'Generated'],
  today: ['Bugun', 'Сегодня', 'Today'],
  week: ['7 kun', '7 дней', '7 days'],
  month: ['30 kun', '30 дней', '30 days'],
  year: ['12 oy', '12 месяцев', '12 months'],
  all: ['Hammasi', 'За всё время', 'All time'],
  period: ['Davr', 'Период', 'Period'],
  revenue: ['Savdo', 'Выручка', 'Sales'],
  cost: ['Tan narx', 'Себестоимость', 'Cost'],
  profit: ['Foyda', 'Прибыль', 'Profit'],
  loss: ['Zarar', 'Убыток', 'Loss'],
  orders: ['Buyurtma', 'Заказы', 'Orders'],
  units: ['Dona', 'Штук', 'Units'],
  byDay: ['Oxirgi 7 kun, kunma-kun', 'Последние 7 дней по дням', 'Last 7 days by day'],
  byMonth: ["Oylar bo'yicha", 'По месяцам', 'By month'],
  day: ['Kun', 'День', 'Day'],
  monthCol: ['Oy', 'Месяц', 'Month'],
  sold: ['Sotilgan mahsulotlar (hammasi)', 'Проданные товары (за всё время)', 'Products sold (all time)'],
  name: ['Nomi', 'Название', 'Name'],
  ordersList: ['Ochiq va oxirgi 30 kunlik buyurtmalar', 'Открытые заказы и заказы за 30 дней', 'Open orders and orders of the last 30 days'],
  date: ['Sana', 'Дата', 'Date'],
  client: ['Mijoz', 'Клиент', 'Customer'],
  goods: ['Mahsulotlar', 'Товары', 'Items'],
  sum: ['Summa', 'Сумма', 'Amount'],
  status: ['Holati', 'Статус', 'Status'],
  none: ["Hozircha yo'q", 'Пока нет', 'None yet'],
  unknown: [
    (s) => `Tan narxi kiritilmagan savdo: ${s}. U foydaga qo'shilmagan.`,
    (s) => `Продажи без себестоимости: ${s}. В прибыль не входят.`,
    (s) => `Sales without a cost price: ${s}. Not included in profit.`,
  ],
  sell: ['Sotiladigan narx', 'Цена продажи', 'Selling price'],
  noCost: ['kiritilmagan', 'не указана', 'not set'],
  hidden: ["Do'konda yashirilgan", 'Скрыт в магазине', 'Hidden in the store'],
  noCategory: ['Kategoriyasiz', 'Без категории', 'No category'],
  nProducts: [(n) => `${n} ta mahsulot`, (n) => `Товаров: ${n}`, (n) => `Products: ${n}`],
  currency: ["so'm", 'сум', 'UZS'],
  receipt: [(id) => `Buyurtma cheki №${id}`, (id) => `Чек заказа №${id}`, (id) => `Order receipt #${id}`],
  price: ['Narxi', 'Цена', 'Price'],
  qty: ['Soni', 'Кол-во', 'Qty'],
  total: ['Umumiy summa', 'Итого', 'Total'],
  payment: ["To'lov turi", 'Способ оплаты', 'Payment'],
  card: ['Karta', 'Карта', 'Card'],
  cash: ['Naqd', 'Наличные', 'Cash'],
  address: ['Manzil', 'Адрес', 'Address'],
  entrance: [(v) => `podyezd ${v}`, (v) => `подъезд ${v}`, (v) => `entrance ${v}`],
  floor: [(v) => `${v}-qavat`, (v) => `этаж ${v}`, (v) => `floor ${v}`],
  apt: [(v) => `kv./ofis ${v}`, (v) => `кв./офис ${v}`, (v) => `apt/office ${v}`],
  recipient: ['Qabul qiluvchi', 'Получатель', 'Recipient'],
  phone: ['Telefon', 'Телефон', 'Phone'],
  seller: ["Do'kon", 'Магазин', 'Store'],
  delivery: [
    'Yetkazib berish narxi summaga kirmagan, u operator bilan kelishiladi.',
    'Доставка в сумму не входит, её стоимость согласуется с оператором.',
    'Delivery is not included in the total; the operator will confirm its cost.',
  ],
  'st.new': ['Kutilmoqda', 'Ожидает', 'Pending'],
  'st.accepted': ["Yig'ilmoqda", 'Собирается', 'Being packed'],
  'st.delivering': ['Yetkazilmoqda', 'В пути', 'On the way'],
  'st.done': ['Yetkazildi', 'Доставлен', 'Delivered'],
  'st.received': ['Qabul qilindi', 'Получен', 'Received'],
  'st.canceled': ['Bekor qilindi', 'Отменён', 'Canceled'],
};
const translate = (lang) => (key, ...a) => {
  const v = TEXT[key]?.[LANG[lang] ?? 0] ?? key;
  return typeof v === 'function' ? v(...a) : v;
};
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('-', '−');
const local = (at) => new Date(new Date(at).getTime() + 5 * 3600000).toISOString(); // Toshkent, UTC+5
const flip = (key) => key.split('-').reverse().join('.');
const day = (at) => flip(local(at).slice(0, 10));
const time = (at) => local(at).slice(11, 16);

function start(title, sub) {
  const doc = new PDFDocument({ size: 'A4', margin: M, bufferPages: true, info: { Title: title } });
  const done = new Promise((resolve, reject) => {
    const parts = [];
    doc.on('data', (b) => parts.push(b)).on('end', () => resolve(Buffer.concat(parts))).on('error', reject);
  });
  doc.registerFont('r', path.join(FONTS, 'Roboto-Regular.ttf')).registerFont('b', path.join(FONTS, 'Roboto-Medium.ttf'));
  doc.font('b');
  const { font } = doc._font;
  // Shriftda yo'q belgilar (emoji) to'rtburchak bo'lib chiqmasin
  const clean = (s) => [...String(s ?? '').replace(/\r/g, '').replace(/\t/g, ' ')]
    .filter((c) => c === '\n' || font.hasGlyphForCodePoint(c.codePointAt(0)))
    .join('').replace(/ {2,}/g, ' ').trim();
  const W = doc.page.width - M * 2;
  /** Joy yetmasa yangi sahifa ochadi */
  const room = (h) => {
    if (doc.y + h <= doc.page.height - M - 18) return false;
    doc.addPage();
    return true;
  };
  const rule = (y) => doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.5).strokeColor(LINE).stroke();

  doc.fontSize(20).fillColor(INK).text(clean(title), M, M, { width: W });
  doc.font('r').fontSize(9.5).fillColor(MUTED).text(clean(sub), M, doc.y + 2, { width: W });
  doc.y += 12;

  const heading = (text, need = 70) => {
    room(need);
    doc.font('b').fontSize(13).fillColor(INK).text(clean(text), M, doc.y + 6, { width: W });
    doc.y += 6;
  };
  const note = (text, color = MUTED) => {
    doc.font('r').fontSize(9.5).fillColor(color).text(clean(text), M, doc.y, { width: W });
    doc.y += 12;
  };
  /** cols: [{ label, w (ulush), right }], rows: [[matn | { text, color, bold }]] */
  const table = (cols, rows) => {
    const all = cols.reduce((s, c) => s + c.w, 0);
    const ws = cols.map((c) => (c.w / all) * W);
    const line = (cells, head) => {
      const list = cells.map((c) => (typeof c === 'object' ? c : { text: c }));
      const set = (c) => doc.font(head || c.bold ? 'b' : 'r').fontSize(head ? 8 : 9);
      const h = Math.max(...list.map((c, i) => set(c).heightOfString(clean(c.text) || ' ', { width: ws[i] - 10 }))) + 9;
      if (!head && room(h)) line(cols.map((c) => c.label), true);
      const y = doc.y;
      if (head) doc.rect(M, y, W, h).fill(SOFT);
      let x = M;
      list.forEach((c, i) => {
        set(c).fillColor(head ? MUTED : c.color || INK)
          .text(clean(c.text), x + 5, y + 5, { width: ws[i] - 10, align: cols[i].right ? 'right' : 'left' });
        x += ws[i];
      });
      rule(y + h);
      doc.y = y + h;
    };
    line(cols.map((c) => c.label), true);
    for (const r of rows) line(r);
    doc.y += 12;
  };
  const finish = () => {
    const { count } = doc.bufferedPageRange();
    for (let i = 0; i < count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // aks holda pastki yozuv yangi sahifa ochadi
      doc.font('r').fontSize(8).fillColor(MUTED).text(`${i + 1} / ${count}`, M, doc.page.height - 30, { width: W, align: 'right' });
    }
    doc.end();
    return done;
  };
  return { doc, W, clean, room, rule, heading, note, table, finish };
}

/** Hisobot: davrlar, kunlar, oylar, sotilgan mahsulotlar va buyurtmalar */
export async function statsPdf({ shop, orders, lang, costOf, nameOf, now = Date.now() }) {
  const t = translate(lang);
  const by = Object.fromEntries(['today', 'week', 'month', 'year', 'all'].map((period) => [period, computeStats(orders, { period, costOf, nameOf, now })]));
  const { heading, note, table, finish } = start(`${shop} — ${t('report')}, ${day(now)}`, `${t('made')}: ${day(now)} ${time(now)} · ${t('currency')}`);
  const profit = (v) => ({ text: num(v), color: v < 0 ? LOSS : ACCENT, bold: true });
  const money = ['revenue', 'cost', 'profit'].map((k) => ({ label: t(k), w: 2, right: true }));
  const moneyCells = (s) => [num(s.revenue), num(s.cost), profit(s.profit)];

  table(
    [{ label: t('period'), w: 2 }, ...money, { label: t('loss'), w: 1.6, right: true }, { label: t('orders'), w: 1.4, right: true }, { label: t('units'), w: 1, right: true }],
    Object.entries(by).map(([p, s]) => [{ text: t(p), bold: true }, ...moneyCells(s), { text: num(s.loss), color: s.loss ? LOSS : INK }, num(s.orders), num(s.units)])
  );
  if (by.all.unknownRevenue) note(t('unknown', `${num(by.all.unknownRevenue)} ${t('currency')}`), LOSS);

  // 19:00 dan keyingi savdo ertangi faylda shu jadvalda to'liq ko'rinadi
  heading(t('byDay'));
  table([{ label: t('day'), w: 2 }, ...money], [...by.week.series].reverse().map((s) => [flip(s.key), ...moneyCells(s)]));

  heading(t('byMonth'));
  table([{ label: t('monthCol'), w: 2 }, ...money], [...by.all.series].reverse().map((s) => [flip(s.key), ...moneyCells(s)]));

  heading(t('sold'));
  if (by.all.products.length) {
    table(
      [{ label: t('name'), w: 4.5 }, { label: t('units'), w: 1, right: true }, ...money],
      by.all.products.map((p) => [p.name, num(p.qty), ...(p.unknown && !p.cost ? [num(p.revenue), '—', '—'] : moneyCells(p))])
    );
  } else note(t('none'));

  heading(t('ordersList'));
  const since = now - 30 * 86400000;
  const list = orders.filter((o) => ['new', 'accepted', 'delivering'].includes(o.status) || Date.parse(o.createdAt) >= since).reverse();
  if (list.length) {
    table(
      [{ label: '№', w: 1 }, { label: t('date'), w: 1.5 }, { label: t('client'), w: 2.3 }, { label: t('goods'), w: 3.8 }, { label: t('sum'), w: 1.6, right: true }, { label: t('status'), w: 1.8 }],
      list.map((o) => [
        String(o.id),
        `${day(o.createdAt)}\n${time(o.createdAt)}`,
        [o.name, o.phone].filter(Boolean).join('\n'),
        o.items.map((x) => `${nameOf(x.id, x.name)}\u00a0×\u00a0${x.qty}`).join('\n'),
        { text: num(o.total), bold: true },
        t(`st.${o.status}`),
      ])
    );
  } else note(t('none'));
  return { pdf: await finish(), today: by.today };
}

/** Mijozga bitta buyurtma cheki. DIQQAT: tan narx (cost) bu yerga chiqmasligi kerak. */
export async function receiptPdf({ shop, order: o, lang, nameOf }) {
  const t = translate(lang);
  const { doc, W, clean, room, rule, note, table, finish } = start(`${shop.name} — ${t('receipt', o.id)}`, `${t('date')}: ${day(o.createdAt)} ${time(o.createdAt)}`);
  const money = (n) => `${num(n)} ${t('currency')}`;

  table(
    [{ label: '№', w: 0.5 }, { label: t('name'), w: 5 }, { label: t('price'), w: 1.7, right: true }, { label: t('qty'), w: 0.9, right: true }, { label: t('sum'), w: 1.8, right: true }],
    o.items.map((x, i) => [String(i + 1), nameOf(x.id, x.name), num(x.price), num(x.qty), { text: num(x.sum), bold: true }])
  );

  room(50);
  const y = doc.y;
  doc.rect(M, y, W, 34).fill(SOFT);
  doc.font('b').fontSize(11).fillColor(INK).text(clean(t('total')), M + 10, y + 11, { width: W / 2 });
  doc.font('b').fontSize(15).fillColor(ACCENT).text(clean(money(o.total)), M + W / 2, y + 8, { width: W / 2 - 10, align: 'right' });
  doc.y = y + 42;
  note(t('delivery'));

  const d = o.delivery || {};
  const rows = [
    [t('status'), t(`st.${o.status}`), o.status === 'canceled' ? LOSS : ACCENT],
    [t('payment'), t(o.payment === 'card' ? 'card' : 'cash')],
    [t('recipient'), o.name],
    [t('phone'), o.phone],
    [t('address'), [d.address, d.entrance && t('entrance', d.entrance), d.floor && t('floor', d.floor), d.apt && t('apt', d.apt)].filter(Boolean).join(', ')],
    [t('seller'), [shop.name, shop.address[lang] || shop.address.uz, shop.phones.join(', ')].join('\n')],
  ];
  const labelW = 120;
  for (const [label, raw, color = INK] of rows) {
    const value = clean(raw);
    if (!value) continue;
    const h = doc.font('r').fontSize(10).heightOfString(value, { width: W - labelW - 10 }) + 12;
    room(h);
    const top = doc.y;
    doc.font('r').fontSize(10).fillColor(MUTED).text(clean(label), M + 5, top + 6, { width: labelW - 10 });
    doc.font(color === INK ? 'r' : 'b').fillColor(color).text(value, M + labelW, top + 6, { width: W - labelW - 5 });
    rule(top + h);
    doc.y = top + h;
  }
  return finish();
}

/** Mahsulotlar: rasmlari, uch tildagi nomi va tavsifi, tan va sotiladigan narxi */
export async function productsPdf({ shop, categories, products, lang, imageFile, now = Date.now() }) {
  const t = translate(lang);
  const langs = Object.keys(LANG);
  const inLang = (v) => v?.[lang] || v?.uz || Object.values(v || {}).find(Boolean) || '';
  const { doc, W, clean, room, rule, heading, finish } = start(
    `${shop} — ${t('catalog')}, ${day(now)}`,
    `${t('made')}: ${day(now)} ${time(now)} · ${t('nProducts', products.length)}`
  );
  const PIC = 84, SMALL = 40, STEP = SMALL + 6;
  const x = M + PIC + 12, w = W - PIC - 12;
  const perRow = Math.floor((w + 6) / STEP);

  const picture = (rel, px, py, size) => {
    const file = imageFile(rel);
    if (!file || !existsSync(file)) return;
    try {
      doc.image(file, px, py, { fit: [size, size], align: 'center', valign: 'center' });
    } catch { /* PDF qo'llamaydigan format (webp) — rasmsiz qoladi */ }
  };
  const describe = (p) => {
    const title = inLang(p.name);
    return [
      { text: title, font: 'b', size: 11, color: INK },
      ...langs.filter((l) => p.name?.[l] && p.name[l] !== title).map((l) => ({ text: `${l.toUpperCase()}: ${p.name[l]}`, size: 8.5, color: MUTED })),
      { text: `${t('sell')}: ${num(p.price)} ${t('currency')}`, font: 'b', size: 10, color: ACCENT, gap: 3 },
      { text: [`${t('cost')}: ${p.cost == null ? t('noCost') : `${num(p.cost)} ${t('currency')}`}`, `ID ${p.id}`, p.hidden && t('hidden')].filter(Boolean).join(' · '), size: 9, color: INK },
      ...langs.filter((l) => p.description?.[l]).map((l) => ({ text: `${l.toUpperCase()}: ${p.description[l]}`, size: 8, color: MUTED, gap: 3 })),
    ].map((b) => ({ font: 'r', gap: 0, ...b, text: clean(b.text) }));
  };

  const known = new Set(categories.map((c) => c.id));
  const groups = [
    ...categories.map((c) => ({ name: inLang(c.name), items: products.filter((p) => p.categoryId === c.id) })),
    { name: t('noCategory'), items: products.filter((p) => !known.has(p.categoryId)) },
  ].filter((g) => g.items.length);

  for (const g of groups) {
    heading(`${g.name} (${g.items.length})`, 190);
    for (const p of g.items) {
      const blocks = describe(p);
      const more = (p.images || []).slice(1);
      const moreH = more.length ? Math.ceil(more.length / perRow) * STEP + 4 : 0;
      const textH = blocks.reduce((s, b) => s + b.gap + 1 + doc.font(b.font).fontSize(b.size).heightOfString(b.text, { width: w }), 0);
      room(Math.min(Math.max(PIC, textH + moreH) + 14, 700)); // bitta mahsulot ikki sahifaga bo'linmasin
      const pages = doc.bufferedPageRange().count;
      const top = doc.y + 6;
      doc.roundedRect(M, top, PIC, PIC, 6).lineWidth(0.5).strokeColor(LINE).stroke();
      if (p.images?.[0]) picture(p.images[0], M + 3, top + 3, PIC - 6);
      doc.y = top;
      for (const b of blocks) {
        doc.font(b.font).fontSize(b.size).fillColor(b.color).text(b.text, x, doc.y + b.gap, { width: w });
        doc.y += 1;
      }
      if (more.length) {
        room(moreH);
        const y = doc.y + 4;
        more.forEach((rel, i) => picture(rel, x + (i % perRow) * STEP, y + Math.floor(i / perRow) * STEP, SMALL));
        doc.y = y + moreH - 4;
      }
      if (doc.bufferedPageRange().count === pages) doc.y = Math.max(doc.y, top + PIC);
      doc.y += 6;
      rule(doc.y);
    }
    doc.y += 10;
  }
  return finish();
}
