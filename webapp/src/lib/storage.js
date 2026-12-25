export const storage = {
  get(k, d) {
    try {
      const v = localStorage.getItem('tm_' + k);
      return v ? JSON.parse(v) : d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('tm_' + k, JSON.stringify(v));
    } catch {}
  },
};
