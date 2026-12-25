import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';

/** Oynani pastga surib yopish. canDrag(e) false qaytarsa — surish boshlanmaydi. */
export function useDragClose(panelRef, close, canDrag) {
  const canDragRef = useRef(canDrag);
  canDragRef.current = canDrag;
  useEffect(() => {
    const panel = panelRef.current;
    let y0 = null;
    let dy = 0;
    const start = (e) => {
      if (canDragRef.current && !canDragRef.current(e)) return (y0 = null);
      y0 = e.touches[0].clientY;
      dy = 0;
    };
    const move = (e) => {
      if (y0 == null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      if (dy > 0) {
        panel.style.transition = 'none';
        panel.style.transform = `translateY(${dy}px)`;
      }
    };
    const end = () => {
      if (y0 == null) return;
      panel.style.transition = '';
      panel.style.transform = '';
      // kichik oynada to'rtdan birini, kattasida 110px surish yetarli
      if (dy > Math.min(110, panel.offsetHeight / 4)) close();
      y0 = null;
    };
    panel.addEventListener('touchstart', start, { passive: true });
    panel.addEventListener('touchmove', move, { passive: true });
    panel.addEventListener('touchend', end);
    panel.addEventListener('touchcancel', end);
    return () => {
      panel.removeEventListener('touchstart', start);
      panel.removeEventListener('touchmove', move);
      panel.removeEventListener('touchend', end);
      panel.removeEventListener('touchcancel', end);
    };
  }, [panelRef, close]);
}

/** Pastdan chiqadigan oyna: sarlavha, yopish tugmasi va ichidagi tarkib */
export function Sheet({ open, title, onClose, children }) {
  const panelRef = useRef(null);
  const bodyRef = useRef(null);
  useDragClose(panelRef, onClose, () => bodyRef.current.scrollTop <= 0);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    panelRef.current.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  return (
    <div className={`sheet ${open ? 'is-open' : ''}`} inert={!open}>
      <div className="sheet__backdrop" onClick={onClose} />
      <div className="sheet__panel options" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panelRef}>
        <span className="options__grip" aria-hidden="true" />
        <header className="options__head">
          <h2>{title}</h2>
          <button type="button" className="options__close" onClick={onClose} aria-label={t('close')}>
            <Icon name="close" />
          </button>
        </header>
        <div className="options__list" ref={bodyRef}>{children}</div>
      </div>
    </div>
  );
}

/**
 * Tanlov oynasi (saralash).
 * options: [{ id, title, sub, icon }]
 */
export default function OptionSheet({ open, title, options, value, onSelect, onClose }) {
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), [open]);

  const pick = (id) => {
    haptic('select');
    if (id !== value) onSelect(id);
    // belgi yangi qatorga o'tgani ko'rinib ulgursin
    clearTimeout(timer.current);
    timer.current = setTimeout(onClose, 180);
  };

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button key={o.id} type="button" className={`option ${on ? 'is-active' : ''}`} aria-pressed={on} onClick={() => pick(o.id)}>
            <span className="option__ic"><Icon name={o.icon} /></span>
            <span className="option__text">
              <strong>{o.title}</strong>
              {o.sub && <small>{o.sub}</small>}
            </span>
            <span className="option__check">
              <Icon name="check" />
            </span>
          </button>
        );
      })}
    </Sheet>
  );
}
