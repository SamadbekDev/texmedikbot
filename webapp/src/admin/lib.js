import { API_BASE } from '../lib/format.js';
import { storage } from '../lib/storage.js';
import { tg } from '../lib/telegram.js';
import { getLang, getLocale, t } from '../i18n/index.js';

/** Xatoda server matni bilan Error tashlaydi */
async function request(name, body) {
  let r;
  try {
    r = await fetch(`${API_BASE}/api/admin/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: tg?.initData || '', session: storage.get('adminSession', '') || undefined, lang: getLang(), ...body }),
    });
  } catch {
    throw new Error(t('loadFailedText'));
  }
  if (r.status === 401 && storage.get('adminSession', '')) {
    // sessiya tugagan yoki bekor qilingan — kirish oynasiga
    storage.set('adminSession', '');
    location.reload();
  }
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || t('error'));
  return r;
}

/** Admin API so'rovi */
export async function adminApi(name, body = {}) {
  const j = await (await request(name, body)).json().catch(() => null);
  if (!j) throw new Error(t('error'));
  return j;
}

/** Hisobot, mahsulotlar yoki zaxirani yuklab olish (katta zaxira bir nechta fayl bo'ladi) */
export async function downloadFile(kind) {
  let parts = 1;
  for (let part = 0; part < parts; part++) {
    const r = await request('file', { kind, part });
    parts = Number(r.headers.get('X-File-Parts')) || 1;
    const url = URL.createObjectURL(await r.blob().catch(() => { throw new Error(t('loadFailedText')); }));
    const a = document.createElement('a');
    a.href = url;
    a.download = decodeURIComponent(r.headers.get('X-File-Name'));
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

export const nameIn = (v) => v?.[getLang()] || v?.uz || '';

/** 12 500 000 → «12,5 mln» (grafik o'qi uchun) */
export function compact(n) {
  const abs = Math.abs(n);
  const [div, unit] = abs >= 1e9 ? [1e9, 'adm.bln'] : abs >= 1e6 ? [1e6, 'adm.mln'] : abs >= 1e3 ? [1e3, 'adm.k'] : [1, ''];
  const v = Math.round((n / div) * 10) / 10;
  const s = String(v).replace('.', getLang() === 'en' ? '.' : ',').replace('-', '−');
  return unit ? `${s} ${t(unit)}` : s;
}

/** '2026-12-24T16' → «16:00»; '2026-12-24' → «24.12»; '2026-12' → «12.2026» */
export const shortKey = (key) => (key.length > 10 ? `${key.slice(11)}:00` : key.length > 7 ? `${key.slice(8)}.${key.slice(5, 7)}` : `${key.slice(5)}.${key.slice(0, 4)}`);

export const percent = (part, whole) =>
  new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(whole ? (part / whole) * 100 : 0);

/** Rasmni yuklashdan oldin kichraytirish (telefon suratlari 5–10 MB bo'ladi) → base64 JPEG */
export async function imageToBase64(file, max = 1200) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // shaffof PNG qora bo'lib qolmasin
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}
