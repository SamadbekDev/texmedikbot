// Yozilayotgan maydon ekran klaviaturasi ortida qolmasligi uchun.
// Qurilmalar uch xil ishlaydi: oyna kichrayadi; klaviatura sahifa ustiga chiqadi (visualViewport yoki
// Telegram aytadi); yoki hech kim hech narsa aytmaydi — bunda balandlik taxmin qilinadi.
//   --kb       sahifaning pastdan klaviatura yopgan qismi
//   --kb-top   ekran klaviatura sabab pastga surilgan bo'lsa (iOS) — tepadan ko'rinmay qolgan qismi
//   .kb-lift   klaviatura ochiq (aniq yoki taxminan)
//   .kb-open   aniq ochiq: pastki panellar yashiriladi, joy maydonga qoladi
import { tg } from './telegram.js';

const GAP = 12; // maydon bilan klaviatura orasi
const MIN_KEYBOARD = 120; // bundan kichik o'zgarish — brauzer paneli
const GUESS = 0.45; // qurilma xabar bermasa — ekranning shuncha qismi
const NOT_TEXT = ['checkbox', 'radio', 'file', 'button', 'submit', 'range', 'color', 'time'];

const isField = (el) => el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && !NOT_TEXT.includes(el.type));

export function initKeyboard() {
  const touch = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.matchMedia?.('(pointer: coarse)').matches;
  if (!touch) return;

  const root = document.documentElement;
  const vv = window.visualViewport;
  // position: fixed elementlar joylashadigan haqiqiy maydon
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1';
  document.body.append(probe);

  let field = null;
  let full = { width: 0 }; // klaviaturasiz o'lchamlar
  let signaled = false; // qurilma klaviatura haqida xabar bera oladi
  let guessing = false;
  let touchedAt = 0;
  let timers = [];
  let view = { top: 0, bottom: 0 }; // ko'rinib turgan qism

  function measure() {
    if (vv && vv.scale > 1.05) return; // sahifa kattalashtirilgan — o'lchamlar klaviaturaga bog'liq emas
    const page = probe.getBoundingClientRect();
    const height = vv?.height ?? page.height;
    const tgHeight = tg?.viewportHeight || 0;
    if (full.width !== page.width) full = { width: page.width, height: 0, page: 0, tg: 0 };
    full.height = Math.max(full.height, height);
    full.page = Math.max(full.page, page.height);
    full.tg = Math.max(full.tg, tgHeight);

    const top = vv?.offsetTop ?? 0;
    let covered = 0;
    let open = false;
    if (field) {
      const byView = page.height - top - height;
      const byTelegram = full.tg - tgHeight - (full.page - page.height);
      covered = Math.max(byView, byTelegram);
      if (covered < MIN_KEYBOARD) covered = Math.max(0, byView);
      open = covered >= MIN_KEYBOARD || full.height - height >= MIN_KEYBOARD;
      if (open) {
        signaled = true;
        guessing = false;
      } else if (guessing) covered = page.height * GUESS;
    }
    view = { top, bottom: page.height - covered };
    root.style.setProperty('--kb', `${Math.round(covered)}px`);
    root.style.setProperty('--kb-top', `${open ? Math.round(top) : 0}px`);
    root.classList.toggle('kb-open', open);
    root.classList.toggle('kb-lift', open || guessing);
  }

  /** Maydonni (sig'sa — sarlavhasi bilan) ko'rinadigan qismga surish */
  function reveal() {
    if (!field?.isConnected || !root.classList.contains('kb-lift')) return;
    const overlay = field.closest('.sheet, .modal');
    const shift = (top, bottom) => {
      let box = (field.closest('.field') || field).getBoundingClientRect();
      if (box.height > bottom - top) box = field.getBoundingClientRect();
      if (box.bottom > bottom) return Math.min(box.bottom - bottom, Math.max(0, box.top - top));
      return box.top < top ? box.top - top : 0;
    };
    for (let el = field.parentElement; el && el !== document.body; el = el.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      const box = el.getBoundingClientRect();
      el.scrollTop += shift(Math.max(view.top, box.top) + GAP, Math.min(view.bottom, box.bottom) - GAP);
    }
    if (overlay) return;
    const header = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
    const y = shift(Math.max(view.top, header) + GAP, view.bottom - GAP);
    if (Math.abs(y) > 1) window.scrollBy({ top: y, behavior: 'instant' });
  }

  const update = () => {
    measure();
    reveal();
  };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const stopTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  document.addEventListener('touchstart', () => (touchedAt = Date.now()), { passive: true, capture: true });
  document.addEventListener('focusin', (e) => {
    if (!isField(e.target)) return;
    stopTimers();
    field = e.target;
    update();
    // klaviatura asta chiqadi, ayrim qurilmalar esa oxirgi o'lchamni xabar qilmaydi
    for (const ms of [150, 350, 600]) later(update, ms);
    later(() => {
      if (!signaled && Date.now() - touchedAt < 2500) guessing = true;
      update();
    }, 900);
  });
  document.addEventListener('focusout', () => {
    stopTimers();
    // darhol emas: bosilayotgan tugma barmoq ostidan surilib ketmasin
    later(() => {
      if (isField(document.activeElement)) return;
      field = null;
      guessing = false;
      measure();
    }, 250);
  });
  document.addEventListener('input', () => field && update());
  vv?.addEventListener('resize', update);
  vv?.addEventListener('scroll', measure); // foydalanuvchi o'zi surayotganda qaytarib yubormaymiz
  window.addEventListener('resize', update);
  try { tg?.onEvent?.('viewportChanged', update); } catch {}
  measure();
}
