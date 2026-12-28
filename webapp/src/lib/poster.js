// Tavsifi rasmning o'zida chiqadigan kartochkalar (2 va 4-dizayn) uchun umumiy qism
import { useState } from 'react';

const ratios = new Map(); // src → eni / bo'yi

/**
 * Admin yuklagan tik rasm — matni o'zida yozilgan tayyor afisha: ustiga hech narsa yozilmaydi.
 * Rasm yuklanguncha o'lchami noma'lum, shuning uchun yuklangan rasm avval afisha deb olinadi.
 */
export function useReadyPoster(src) {
  const [, setRatio] = useState(null);
  const onRatio = (r) => {
    ratios.set(src, r);
    setRatio(r);
  };
  return [!!src?.includes('img/uploads/') && (ratios.get(src) ?? 0) <= 0.85, onRatio];
}

/** Tavsif → { points: ro'yxat bandlari (4 tagacha), text: oddiy matn } */
export function parseDescription(description) {
  const lines = (description || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const bullet = /^[•\-–—]\s*/;
  const points = lines.filter((s) => bullet.test(s)).map((s) => s.replace(bullet, ''));
  return { points: points.slice(0, 4), text: lines.join(' ') };
}
