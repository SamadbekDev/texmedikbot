import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { storyAge } from './Stories.jsx';
import { imgSrc } from '../lib/format.js';
import { t } from '../i18n/index.js';

const HOLD_MS = 300; // bundan uzoq bosish — pauza, qisqasi — keyingi/oldingi
const CLOSE_PX = 90;

/**
 * Storisni to'liq ko'rish (Instagram/Telegram'dagidek): o'ng tomonni bosish — keyingisi, chap — oldingisi,
 * ushlab turish — pauza, pastga surish yoki × — yopish. Video tugasa keyingisi o'zi ochiladi.
 */
export default function StoryViewer({ items, start = 0, onSeen, onClose }) {
  const [list] = useState(items); // ko'rish paytida muddati o'tgani ro'yxatni surib yubormasin
  const [index, setIndex] = useState(Math.min(start, items.length - 1));
  const [muted, setMuted] = useState(false);
  const [state, setState] = useState('loading'); // loading | playing | error
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);
  const boxRef = useRef(null);
  const closeRef = useRef(null);
  const press = useRef(null);
  const item = list[index];

  const show = (i) => {
    setProgress(0);
    setState('loading');
    setIndex(i);
  };
  const next = () => (index + 1 < list.length ? show(index + 1) : onClose());
  const prev = () => {
    if (index > 0) return show(index - 1);
    videoRef.current.currentTime = 0;
    play();
  };
  function play() {
    const v = videoRef.current;
    v?.play()?.catch((e) => {
      // Ovoz bilan o'zi boshlashga ruxsat yo'q — ovozsiz boshlaymiz, ovozni tugma bilan yoqadi
      if (e.name !== 'NotAllowedError' || v.muted) return;
      v.muted = true;
      setMuted(true);
      v.play()?.catch(() => {});
    });
  }

  // useLayoutEffect: play() bosish hodisasining o'zida chaqirilishi kerak, aks holda iPhone ovozga ruxsat bermaydi
  useLayoutEffect(play, [index]);
  useEffect(() => onSeen?.(item.id), [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const nav = useRef({});
  nav.current = { next, prev };
  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'ArrowRight') nav.current.next();
      else if (e.key === 'ArrowLeft') nav.current.prev();
      else if (e.key === 'Tab') {
        // fokus oynadan chiqib ketmasin
        const all = [...boxRef.current.querySelectorAll('button')].filter((b) => b.offsetParent);
        const edge = e.shiftKey ? all[0] : all[all.length - 1];
        if (document.activeElement !== edge) return;
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0]).focus();
      }
    };
    const onVisible = () => (document.hidden ? videoRef.current?.pause() : play());
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const drag = (y) => {
    boxRef.current.style.transform = y ? `translateY(${y}px)` : '';
  };
  const gestures = {
    onPointerDown: (e) => {
      if (e.button) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      press.current = { x: e.clientX, y: e.clientY, at: Date.now() };
      videoRef.current.pause();
    },
    onPointerMove: (e) => press.current && drag(Math.max(0, e.clientY - press.current.y - 10)),
    onPointerUp: (e) => {
      const p = press.current;
      press.current = null;
      if (!p) return;
      drag(0);
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (dy > CLOSE_PX) return onClose();
      if (Math.abs(dx) > 50) return dx < 0 ? next() : prev();
      if (Date.now() - p.at > HOLD_MS || Math.abs(dy) > 15) return play();
      const box = e.currentTarget.getBoundingClientRect();
      if (e.clientX - box.left < box.width / 3) prev();
      else next();
    },
    onPointerCancel: () => {
      press.current = null;
      drag(0);
      play();
    },
    onContextMenu: (e) => e.preventDefault(), // uzoq bosganda brauzer menyusi chiqmasin
  };

  return createPortal(
    <div className="viewer" role="dialog" aria-modal="true" aria-label={t('stories')} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="viewer__box" ref={boxRef}>
        <video
          ref={videoRef}
          src={imgSrc(item.video)}
          poster={item.poster ? imgSrc(item.poster) : undefined}
          muted={muted}
          playsInline
          preload="auto"
          onPlaying={() => setState('playing')}
          onWaiting={() => setState('loading')}
          onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / e.currentTarget.duration || 0)}
          onEnded={next}
          onError={() => setState('error')}
        />
        <div className="viewer__touch" {...gestures} />
        {state === 'loading' && <span className="spinner viewer__wait" />}
        {state === 'error' && <p className="viewer__error">{t('story.failed')}</p>}
        <div className="viewer__top">
          <div className="viewer__bars" aria-hidden="true">
            {list.map((s, i) => (
              <i key={s.id}><b style={{ transform: `scaleX(${i < index ? 1 : i === index ? progress : 0})` }} /></i>
            ))}
          </div>
          <div className="viewer__head">
            <span>TexMedik <small>{storyAge(item.until)}</small></span>
            <button type="button" aria-label={t(muted ? 'story.unmute' : 'story.mute')} onClick={() => setMuted(!muted)}>
              <Icon name={muted ? 'soundOff' : 'sound'} />
            </button>
            <button type="button" aria-label={t('close')} onClick={onClose} ref={closeRef}>
              <Icon name="close" />
            </button>
          </div>
        </div>
      </div>
      {index > 0 && (
        <button type="button" className="viewer__nav is-prev" aria-label={t('story.prev')} onClick={prev}><Icon name="chevron" /></button>
      )}
      {index + 1 < list.length && (
        <button type="button" className="viewer__nav is-next" aria-label={t('story.next')} onClick={next}><Icon name="chevron" /></button>
      )}
    </div>,
    document.body
  );
}
