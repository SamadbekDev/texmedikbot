// Admin panelga brauzerdan (kompyuterdan) kirish.
// Bot adminga bir martalik kod beradi → sayt uni 30 kunlik sessiyaga almashtiradi.
// Diskda sessiyaning o'zi emas, faqat xeshi saqlanadi.
import crypto from 'node:crypto';

const CODE_TTL = 5 * 60000;
const SESSION_TTL = 30 * 86400000;
const TRY_WINDOW = 10 * 60000;
const MAX_TRIES_IP = 10;
const MAX_TRIES_ALL = 300;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

export function createBrowserLogin({ sessions, save }) {
  const codes = new Map(); // kod → { userId, until }
  let tries = []; // noto'g'ri urinishlar: { ip, at }

  return {
    /** Yangi kod — shu odamning oldingi kodi bekor bo'ladi */
    issueCode(userId) {
      for (const [c, v] of codes) if (v.userId === userId || v.until < Date.now()) codes.delete(c);
      let code;
      do code = String(crypto.randomInt(1e8)).padStart(8, '0'); while (codes.has(code));
      codes.set(code, { userId, until: Date.now() + CODE_TTL });
      return code;
    },
    /** → { token } | { error: 'code' | 'limit' } */
    async login(input, ip) {
      const now = Date.now();
      tries = tries.filter((x) => now - x.at < TRY_WINDOW);
      if (tries.length >= MAX_TRIES_ALL || tries.filter((x) => x.ip === ip).length >= MAX_TRIES_IP) return { error: 'limit' };
      const code = String(input ?? '').replace(/\D/g, '');
      const hit = codes.get(code);
      if (!hit || hit.until < now) {
        tries.push({ ip, at: now });
        return { error: 'code' };
      }
      codes.delete(code);
      const token = crypto.randomBytes(32).toString('base64url');
      for (const [k, s] of Object.entries(sessions)) if (s.until < now) delete sessions[k];
      sessions[sha(token)] = { userId: hit.userId, until: now + SESSION_TTL };
      await save(sessions);
      return { token };
    },
    userId(token) {
      const s = token && Object.hasOwn(sessions, sha(token)) ? sessions[sha(token)] : null;
      return s && s.until > Date.now() ? s.userId : null;
    },
    async logout(token) {
      if (delete sessions[sha(token)]) await save(sessions);
    },
    async logoutUser(userId) {
      for (const [c, v] of codes) if (String(v.userId) === String(userId)) codes.delete(c);
      for (const [k, s] of Object.entries(sessions)) if (String(s.userId) === String(userId)) delete sessions[k];
      await save(sessions);
    },
  };
}
