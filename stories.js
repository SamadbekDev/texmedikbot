// Video storislar: admin yuklaydi, 24 soat ko'rinadi, keyin fayli bilan birga o'chadi.
// Fayllar data/stories/ da, ro'yxat bazada (state jadvali). Zaxiraga kirmaydi — baribir bir kunda eskiradi.
import crypto from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, open, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { imageExt } from './catalog.js';
import { t } from './server-i18n.js';

const LIFETIME = 24 * 3600000;
export const MAX_MB = 90; // Cloudflare bitta so'rovda 100 MB gacha o'tkazadi
const MAX_STORIES = 30;
const TICKET_TTL = 10 * 60000;
const MAX_MOOV = 32 * 1024 * 1024;

const fail = (lang, key, status = 400, ...args) => Object.assign(new Error(t(lang, key, ...args)), { status });

/** Fayl boshqa qurilmalarda ham ochiladigan MP4/MOV (H.264) ekanini tekshiradi → null yoki xato matni kaliti */
async function checkVideo(file) {
  const fh = await open(file);
  try {
    const { size } = await fh.stat();
    const head = Buffer.alloc(16);
    for (let pos = 0; pos + 8 <= size; ) {
      await fh.read(head, 0, 16, pos);
      const type = head.toString('latin1', 4, 8);
      if (pos === 0 && !['ftyp', 'wide', 'moov', 'mdat', 'free', 'skip'].includes(type)) break;
      let length = head.readUInt32BE(0);
      if (length === 1) length = Number(head.readBigUInt64BE(8));
      else if (length === 0) length = size - pos;
      if (length < 8 || pos + length > size) break; // buzilgan yoki chala fayl
      if (type === 'moov') {
        if (length > MAX_MOOV) break;
        const moov = Buffer.alloc(length);
        await fh.read(moov, 0, length, pos);
        // HEVC ko'p Android va kompyuterlarda ochilmaydi
        if (['hvc1', 'hev1', 'dvh1', 'dvhe'].some((x) => moov.includes(x))) return 'adm.storyHevc';
        return ['avc1', 'avc3'].some((x) => moov.includes(x)) ? null : 'adm.storyFormat';
      }
      pos += length;
    }
    return 'adm.storyFormat';
  } finally {
    await fh.close();
  }
}

export async function createStories({ dir, saved, save }) {
  let list = saved; // [{ id, video, poster, createdAt }] — yangisi birinchi
  const tickets = new Map(); // bir martalik yuklash ruxsatlari: token → { poster, until }
  const active = new Set(); // hozir yuklanayotganlari — tozalashda tegilmaydi
  const left = (s) => s.createdAt + LIFETIME - Date.now();
  const live = () => list.filter((s) => left(s) > 0);
  const files = (s) => [s.video, s.poster].filter(Boolean);
  const store = (next) => {
    save(next);
    list = next;
  };

  await mkdir(dir, { recursive: true });
  // Zaxiradan tiklangan yoki fayli yo'qolgan yozuvlar ochilmaydigan dumaloqcha bo'lib qolmasin
  const present = new Set(await readdir(dir));
  if (list.some((s) => !present.has(s.video))) store(list.filter((s) => present.has(s.video)));

  /** Muddati o'tganlarini va egasiz fayllarni o'chirish */
  async function sweep() {
    if (list.some((s) => left(s) <= 0)) store(live());
    const keep = new Set(list.flatMap(files));
    for (const name of await readdir(dir)) {
      if (keep.has(name) || active.has(name.split('.')[0])) continue;
      await rm(path.join(dir, name), { force: true }).catch(() => {}); // band bo'lsa — keyingi safar
    }
  }
  await sweep();
  setInterval(() => sweep().catch((e) => console.error('Storis tozalash:', e.message)), 60000).unref();

  return {
    /** O'zgarganini mijoz ilovasi shu satrdan biladi */
    version: () => live().map((s) => s.id).join(),
    // left — qolgan vaqt: mijoz qurilmasining soati noto'g'ri bo'lsa ham o'z vaqtida yo'qoladi
    list: () => live().map((s) => ({ id: s.id, video: `stories/${s.video}`, poster: s.poster ? `stories/${s.poster}` : null, left: left(s) })),

    /** So'ralgan fayl hali amal qilayotgan bo'lsa → { file, left } */
    file(name) {
      const s = live().find((x) => files(x).includes(name));
      return s ? { file: path.join(dir, name), left: left(s) } : null;
    },

    /** 1-qadam (admin API): muqova rasmi qabul qilinadi, video yuklash uchun bir martalik ruxsat beriladi */
    start({ poster, size }, lang) {
      if (!(size > 0) || size > MAX_MB * 1024 * 1024) throw fail(lang, 'adm.storyTooBig', 400, MAX_MB);
      if (live().length >= MAX_STORIES) throw fail(lang, 'adm.storyLimit', 400, MAX_STORIES);
      for (const [k, v] of tickets) if (v.until < Date.now()) tickets.delete(k);
      const buf = Buffer.from(typeof poster === 'string' ? poster : '', 'base64');
      const token = crypto.randomBytes(24).toString('base64url');
      tickets.set(token, { poster: imageExt(buf) ? buf : null, until: Date.now() + TICKET_TTL });
      return { token };
    },

    /** 2-qadam: videoning o'zi. Xotiraga yig'ilmaydi — to'g'ridan-to'g'ri diskka yoziladi */
    async upload(token, req, lang) {
      const ticket = tickets.get(token);
      tickets.delete(token);
      if (!ticket || ticket.until < Date.now()) throw fail(lang, 'adm.storyRetry', 403);
      const id = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      const part = path.join(dir, `${id}.part`);
      active.add(id);
      try {
        let size = 0;
        await pipeline(
          req,
          new Transform({
            transform(chunk, _, done) {
              size += chunk.length;
              done(size > MAX_MB * 1024 * 1024 ? fail(lang, 'adm.storyTooBig', 413, MAX_MB) : null, chunk);
            },
          }),
          createWriteStream(part)
        );
        const problem = await checkVideo(part);
        if (problem) throw fail(lang, problem);
        const story = { id, video: `${id}.mp4`, poster: null, createdAt: Date.now() };
        if (ticket.poster) {
          story.poster = `${id}.${imageExt(ticket.poster)}`;
          await writeFile(path.join(dir, story.poster), ticket.poster);
        }
        await rename(part, path.join(dir, story.video));
        store([story, ...live()]);
      } finally {
        active.delete(id);
        await sweep().catch(() => {});
      }
    },

    async remove(id) {
      store(list.filter((s) => s.id !== id));
      await sweep().catch(() => {});
    },
  };
}
