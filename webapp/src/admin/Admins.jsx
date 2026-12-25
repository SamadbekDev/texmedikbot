import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Empty } from '../components/ui.jsx';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useToast } from '../store.jsx';
import { adminApi } from './lib.js';

export default function Admins() {
  const toast = useToast();
  const [admins, setAdmins] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    adminApi('admins').then((r) => setAdmins(r.admins), (e) => setError(e.message));
  };
  useEffect(load, []);

  async function run(name, body, message) {
    if (busy) return;
    setBusy(true);
    try {
      setAdmins((await adminApi(name, body)).admins);
      setQuery('');
      haptic('success');
      toast(message);
    } catch (e) {
      haptic('error');
      alertDialog(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <Empty icon="info" title={t('loadFailed')} text={error} action={t('retry')} onAction={load} />;
  if (!admins) return <div className="admin-loading"><span className="spinner" /></div>;

  return (
    <>
      <form
        className="card-block"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) run('admins/add', { query }, t('adm.adminDone'));
        }}
      >
        <div className="field">
          <label htmlFor="a-admin">{t('adm.adminQuery')}</label>
          <input id="a-admin" className="input" placeholder="@username" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={64} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <p className="admin__hint">{t('adm.adminHint')}</p>
        <button type="submit" className="btn btn--primary btn--block" disabled={busy || !query.trim()}>
          <Icon name="plus" /> {t('adm.addAdmin')}
        </button>
        <p className="admin__hint">{t('adm.adminRights')}</p>
      </form>
      <div className="list">
        {admins.map((a) => {
          const name = a.group ? t('adm.group') : a.name || (a.username ? '@' + a.username : a.id);
          return (
            <div className="crow is-person" key={a.id}>
              <div className="crow__name">
                <strong>{name}</strong>
                <small>{[a.username && '@' + a.username, 'ID ' + a.id].filter(Boolean).join(' · ')}</small>
              </div>
              {a.me && <span className="admin__tag">{t('adm.you')}</span>}
              {a.owner && <span className="admin__tag">{t('adm.owner')}</span>}
              {!a.owner && !a.me && (
                <button
                  type="button"
                  className="is-danger"
                  aria-label={`${t('remove')}: ${name}`}
                  disabled={busy}
                  onClick={async () => {
                    if (await confirmDialog(t('adm.removeAdminConfirm', name))) run('admins/remove', { id: a.id }, t('adm.deleted'));
                  }}
                >
                  <Icon name="trash" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
