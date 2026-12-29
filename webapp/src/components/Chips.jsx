import { useEffect, useRef } from 'react';

/** Gorizontal tugmalar qatori: sensorda barmoq, kompyuterda chap tugma bilan surish yoki g'ildirak */
export default function Chips({ children, className = '' }) {
  const ref = useRef(null);
  const dragged = useRef(false);

  useEffect(() => {
    const el = ref.current;
    const onWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const before = el.scrollLeft;
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
      // chetiga yetganda sahifaning o'zi aylanaveradi
      if (el.scrollLeft !== before) e.preventDefault();
    };
    let start = null;
    const onDown = (e) => {
      dragged.current = false;
      if (e.pointerType === 'mouse' && e.button === 0) start = { x: e.clientX, left: el.scrollLeft };
    };
    const onMove = (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (!dragged.current && Math.abs(dx) < 6) return;
      dragged.current = true;
      el.classList.add('is-dragging');
      el.scrollLeft = start.left - dx;
    };
    const onUp = () => {
      start = null;
      el.classList.remove('is-dragging');
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <div
      className={`chips ${className}`}
      ref={ref}
      onClickCapture={(e) => {
        // surib bo'lgandan keyingi "bosish" tugmani bosib yubormasin
        if (!dragged.current) return;
        dragged.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      {children}
    </div>
  );
}
