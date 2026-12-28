import { useState } from 'react';

// Rasmlar har xil: oq fonli, xona fonida, tik, yotiq. Hech narsa kesilmaydi —
// bo'sh qolgan joy rasmning o'z chet ranglari bilan to'ldiriladi; oq fonlilar atrofida esa oq joy qoldiriladi.
const cache = new Map(); // src → { white, fill }

function analyse(img) {
  const N = 8;
  const tiny = document.createElement('canvas');
  tiny.width = tiny.height = N;
  const c = tiny.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff';
  c.fillRect(0, 0, N, N);
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, N, N);
  const px = c.getImageData(0, 0, N, N).data;
  // Mahsulotning o'zi chetga tegib turishi mumkin, shuning uchun chetning yarmidan ko'pi oq bo'lsa yetarli
  let edges = 0;
  let whites = 0;
  for (let i = 0; i < N * N; i++) {
    const edge = i < N || i >= N * (N - 1) || i % N === 0 || i % N === N - 1;
    if (!edge) continue;
    edges++;
    if (Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) >= 240) whites++;
  }
  if (whites / edges > 0.55) return { white: true };
  // chet ranglari yumshoq o'tishi uchun 3 nuqtagacha soddalashtiriladi
  const soft = document.createElement('canvas');
  const wide = img.naturalWidth >= img.naturalHeight;
  soft.width = wide ? 3 : 2;
  soft.height = wide ? 2 : 3;
  const s = soft.getContext('2d');
  s.imageSmoothingQuality = 'high';
  if (wide) {
    s.drawImage(tiny, 0, 0, N, 1, 0, 0, 3, 1);
    s.drawImage(tiny, 0, N - 1, N, 1, 0, 1, 3, 1);
  } else {
    s.drawImage(tiny, 0, 0, 1, N, 0, 0, 1, 3);
    s.drawImage(tiny, N - 1, 0, 1, N, 1, 0, 1, 3);
  }
  const out = document.createElement('canvas');
  out.width = out.height = 64;
  const o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  if (wide) {
    o.drawImage(soft, 0, 0, 3, 1, 0, 0, 64, 32);
    o.drawImage(soft, 0, 1, 3, 1, 0, 32, 64, 32);
  } else {
    o.drawImage(soft, 0, 0, 1, 3, 0, 0, 32, 64);
    o.drawImage(soft, 1, 0, 1, 3, 32, 0, 32, 64);
  }
  return { white: false, fill: `url(${out.toDataURL('image/jpeg', 0.8)})` };
}

export default function ProductImg({ src = 'img/icon.svg', alt, onRatio }) {
  const [look, setLook] = useState(() => cache.get(src));
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`pimg ${look ? 'is-loaded' : ''} ${look?.white ? 'is-white' : ''}`}
      style={look?.fill ? { backgroundImage: look.fill } : undefined}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        style={failed ? { opacity: 0.25 } : undefined}
        onLoad={(e) => {
          let next = { white: true };
          try {
            next = analyse(e.currentTarget);
          } catch {} // rasm boshqa domenda bo'lsa ranglarni o'qib bo'lmaydi
          cache.set(src, next);
          setLook(next);
          onRatio?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight);
        }}
        onError={() => {
          setFailed(true);
          setLook({ white: true });
          onRatio?.(1);
        }}
      />
    </span>
  );
}
