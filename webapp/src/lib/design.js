// Bosh menyu dizayni (1–5): kartochka turi va gradientlar.
// 3 va 4-dizayn gradientlari designs.css da, tanlov shu qurilmada saqlanadi.
import { useSyncExternalStore } from 'react';
import { storage } from './storage.js';
import { applyTheme } from './telegram.js';

// poster — afisha kartochka: tavsifi rasmning o'zida. 3 va 4 — 1 va 2 ning boshqa gradientdagi ko'rinishi
export const DESIGNS = [
  { id: 1, poster: false },
  { id: 2, poster: true },
  { id: 3, poster: false },
  { id: 4, poster: true },
  { id: 5, poster: false, studio: true }, // «MedTech Studio» — design5.css
];

const saved = storage.get('design', 1);
let design = DESIGNS.find((d) => d.id === saved) || DESIGNS[0];
const listeners = new Set();

const applyDesign = () => {
  document.documentElement.dataset.design = design.id;
};
applyDesign();

export function setDesign(id) {
  const next = DESIGNS.find((d) => d.id === id);
  if (!next || next === design) return;
  design = next;
  storage.set('design', id);
  applyDesign();
  applyTheme(); // Telegram sarlavhasi ham yangi fon rangini oladi
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const useDesign = () => useSyncExternalStore(subscribe, () => design);
