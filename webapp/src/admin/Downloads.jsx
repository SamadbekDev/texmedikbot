import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { alertDialog } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { adminApi, downloadFile } from './lib.js';

const ICONS = { stats: 'chart', products: 'box', backup: 'folder' };

/** Brauzerda fayllarni kompyuterga yuklab olish. Zaxirani server faqat asosiy adminga ko'rsatadi. */
export default function Downloads() {
  const [kinds, setKinds] = useState([]);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    let alive = true;
    // ro'yxat kelmasa tugmalar chiqmaydi, xatoni shu sahifadagi hisob-kitob ko'rsatadi
    adminApi('files').then((d) => alive && setKinds(d.kinds), () => {});
    return () => { alive = false; };
  }, []);

  const get = async (kind) => {
    if (busy) return;
    setBusy(kind);
    try {
      await downloadFile(kind);
    } catch (e) {
      alertDialog(e.message);
    } finally {
      setBusy('');
    }
  };

  if (!kinds.length) return null;
  return (
    <section className="card-block downloads" aria-label={t('adm.download')}>
      <h3>{t('adm.download')}</h3>
      <div className="downloads__list">
        {kinds.map((kind) => (
          <button key={kind} type="button" className="btn btn--soft" disabled={!!busy} onClick={() => get(kind)}>
            {busy === kind ? <span className="spinner" /> : <Icon name={ICONS[kind]} />}
            {t('adm.file.' + kind)}
          </button>
        ))}
      </div>
      {kinds.includes('backup') && <p>{t('adm.backupHint')}</p>}
    </section>
  );
}
