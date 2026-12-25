// Hisob-kitob: savdo, tan narx, foyda/zarar va eng ko'p sotilgan mahsulotlar.
// Savdo deb yetkazilgan (done) va mijoz tasdiqlagan (received) buyurtmalar olinadi, sana — yetkazilgan kun.
const DAY = 86400000;
const TASHKENT = 5 * 3600000; // UTC+5, yozgi vaqt yo'q
export const PERIODS = ['today', 'week', 'month', 'year', 'all'];

/** Toshkent vaqti: '2026-12-24T16:05:00' — boshidan kesib soat, kun yoki oy kaliti olinadi */
const stamp = (ms) => new Date(ms + TASHKENT).toISOString().slice(0, 19);
const dayKey = (ms) => stamp(ms).slice(0, 10);
const isSold = (o) => o.status === 'done' || o.status === 'received';
const soldAt = (o) => Date.parse(
  (o.history || []).find((x) => x.status === 'done' || x.status === 'received')?.at || o.receivedAt || o.updatedAt || o.createdAt
);

/** Grafik ustunlari: bugun — soatlar, hafta/oy — kunlar, yil/hammasi — oylar */
function buckets(period, now, firstSale) {
  if (period === 'today') return Array.from({ length: 24 }, (_, h) => `${dayKey(now)}T${String(h).padStart(2, '0')}`);
  if (period === 'week' || period === 'month') {
    const n = period === 'week' ? 7 : 30;
    return Array.from({ length: n }, (_, i) => dayKey(now - (n - 1 - i) * DAY));
  }
  const [y, m] = dayKey(now).split('-').map(Number);
  const [fy, fm] = dayKey(firstSale).split('-').map(Number);
  const n = period === 'year' ? 12 : (y - fy) * 12 + (m - fm) + 1;
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - n + i, 1)).toISOString().slice(0, 7));
}

/**
 * Buyurtmada sotilgan paytdagi tan narx saqlanadi. Tan narx kiritilishidan oldingi buyurtmalar uchun
 * hozirgisi (costOf) olinadi; u ham bo'lmasa savdo foydaga qo'shilmaydi va unknownRevenue da ko'rsatiladi.
 */
export function computeStats(orders, { period, costOf, nameOf, now = Date.now() }) {
  const sales = orders.filter(isSold).map((o) => ({ o, at: soldAt(o) }));
  const keys = buckets(period, now, Math.min(now, ...sales.map((s) => s.at)));
  const from = keys[0];
  const inPeriod = sales.filter((s) => stamp(s.at).slice(0, from.length) >= from);

  const zero = () => ({ revenue: 0, cost: 0, profit: 0 });
  const sum = { ...zero(), loss: 0, orders: inPeriod.length, units: 0, unknownRevenue: 0 };
  const series = new Map(keys.map((key) => [key, { key, ...zero() }]));
  const products = new Map();

  for (const { o, at } of inPeriod) {
    const bucket = series.get(stamp(at).slice(0, from.length));
    for (const x of o.items) {
      let p = products.get(x.id);
      if (!p) products.set(x.id, (p = { id: x.id, name: nameOf(x.id, x.name), qty: 0, unknown: false, ...zero() }));
      const groups = [sum, p, bucket].filter(Boolean);
      const unit = x.cost ?? costOf(x.id);
      p.qty += x.qty;
      sum.units += x.qty;
      for (const g of groups) g.revenue += x.sum;
      if (unit == null) {
        p.unknown = true;
        sum.unknownRevenue += x.sum;
        continue;
      }
      const profit = x.sum - unit * x.qty;
      for (const g of groups) {
        g.cost += unit * x.qty;
        g.profit += profit;
      }
      if (profit < 0) sum.loss -= profit;
    }
  }

  const open = orders.filter((o) => ['new', 'accepted', 'delivering'].includes(o.status));
  return {
    period,
    ...sum,
    open: { count: open.length, total: open.reduce((s, o) => s + o.total, 0) },
    series: [...series.values()],
    products: [...products.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue),
  };
}
