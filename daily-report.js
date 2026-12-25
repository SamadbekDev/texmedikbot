// Har kuni belgilangan soatda (Toshkent vaqti) fayllarni barcha adminlarga yuboradi.
// Yuborilganlari eslab qolinadi: qayta ishga tushsa takrorlanmaydi, server o'chiq bo'lgan bo'lsa yonganda yuboradi.
const HOUR = 3600000;
const RETRY = 5 * 60000;

/** Oxirgi yuborilishi kerak bo'lgan kun: soat kelmagan bo'lsa — kecha */
export const dueDay = (now, hour) => new Date(now + (5 - hour) * HOUR).toISOString().slice(0, 10);

/**
 * kinds(chatId) — shu chatga yuboriladigan fayllar.
 * send(chatId, kind) — bitta faylni yuboradi; xatosida code 400/403 bo'lsa (bot bloklangan) qayta urinilmaydi.
 * state: { day, sent: ["<chat>:<fayl>"], done }
 */
export function createDailyReport({ hour, kinds, chats, send, state, save, clock = Date.now }) {
  let busy = false;
  let retryAt = 0;
  return async function tick() {
    const now = clock();
    const day = dueDay(now, hour);
    if (busy || (state?.day === day && (state.done || now < retryAt))) return;
    busy = true;
    try {
      // birinchi marta yoqilganda — keyingi belgilangan soatni kutadi
      if (state?.day !== day) state = { day, sent: [], done: !state };
      let failed = false;
      for (const chat of state.done ? [] : chats()) {
        for (const kind of kinds(chat)) {
          const key = `${chat}:${kind}`;
          if (state.sent.includes(key)) continue;
          try {
            await send(chat, kind);
          } catch (e) {
            console.warn('⚠️ Kunlik hisobot:', e.message);
            if (e.code !== 400 && e.code !== 403) {
              failed = true;
              continue;
            }
          }
          state.sent.push(key);
          await save(state);
        }
      }
      state.done = !failed;
      retryAt = now + RETRY;
      await save(state);
    } finally {
      busy = false;
    }
  };
}
