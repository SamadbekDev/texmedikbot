import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { API_BASE } from '../lib/format.js';
import { storage } from '../lib/storage.js';
import { getLang, t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

/** Brauzerdan kirish: bot bergan bir martalik kod (qo'lda yoki havoladagi #code= orqali) */
export default function Login() {
  const { setIsAdmin } = useShop();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signIn = useCallback(async (value) => {
    setBusy(true);
    setError('');
    try {
      const r = await fetch(API_BASE + '/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: value, lang: getLang() }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.session) throw new Error(j?.error || t('error'));
      storage.set('adminSession', j.session);
      setIsAdmin(true);
    } catch (e) {
      setError(e instanceof TypeError ? t('loadFailedText') : e.message);
      setBusy(false);
    }
  }, [setIsAdmin]);

  const linkUsed = useRef(false);
  useEffect(() => {
    const m = location.hash.match(/[#&]code=(\d{8})/);
    if (!m || linkUsed.current) return;
    linkUsed.current = true;
    history.replaceState(null, '', location.pathname + location.search);
    signIn(m[1]);
  }, [signIn]);

  return (
    <div className="container admin">
      <form
        className="card-block login"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 8 && !busy) signIn(code);
        }}
      >
        <span className="empty__icon"><Icon name="user" /></span>
        <h2>{t('adm.login')}</h2>
        <p>{t('adm.loginText')}</p>
        <div className={`field ${error ? 'has-error' : ''}`}>
          <label htmlFor="a-code">{t('adm.code')}</label>
          <input id="a-code" className="input" inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="00000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} />
          <span className="field__err" role="alert">{error}</span>
        </div>
        <button type="submit" className="btn btn--grad btn--lg btn--block" disabled={busy || code.length !== 8}>
          {busy && <span className="spinner" />} {t('adm.signIn')}
        </button>
      </form>
    </div>
  );
}
