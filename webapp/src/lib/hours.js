import { useEffect, useState } from 'react';

/** Hozir (Toshkent vaqti bilan) ochiqmi */
function isOpen(hours) {
  const now = new Date(Date.now() + 5 * 3600000); // UTC+5
  const day = now.getUTCDay() || 7;
  const time = now.toISOString().slice(11, 16);
  return hours.some((x) => x.from <= day && day <= x.to && x.open <= time && time < x.close);
}

/** Do'kon ochiq-yopiqligi — har 30 soniyada yangilanadi */
export function useOpenNow(hours) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);
  return isOpen(hours);
}
