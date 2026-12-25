import { API_BASE } from './format.js';
import { storage } from './storage.js';
import { tg } from './telegram.js';

const post = (path, body) =>
  fetch(API_BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData: tg.initData, ...body }),
  });

/** Serverda saqlangan telefon, ism va til */
export async function apiProfile() {
  if (!tg?.initData) return null;
  try {
    const r = await post('/api/profile');
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Brauzerda saqlangan admin sessiyasi hali amal qiladimi */
export async function checkAdminSession() {
  const session = storage.get('adminSession', '');
  if (!session) return false;
  try {
    const r = await fetch(API_BASE + '/api/admin/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session }) });
    if (r.status === 401 || r.status === 403) storage.set('adminSession', '');
    return r.ok;
  } catch {
    return false;
  }
}

/** Brauzerdagi admin sessiyasini serverda ham, shu yerda ham yopish */
export async function logoutAdmin() {
  const session = storage.get('adminSession', '');
  storage.set('adminSession', '');
  storage.set('adminOpen', false);
  if (!session) return;
  await fetch(API_BASE + '/api/admin/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session }) }).catch(() => {});
}

/** Tanlangan tilni saqlash — bot xabarlari ham shu tilda keladi */
export function saveLang(lang) {
  if (tg?.initData) post('/api/lang', { lang }).catch(() => {});
}
