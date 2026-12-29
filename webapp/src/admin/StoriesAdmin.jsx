import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import StoryViewer from '../components/StoryViewer.jsx';
import { storyAge, useLiveStories } from '../components/Stories.jsx';
import { Empty } from '../components/ui.jsx';
import { imgSrc } from '../lib/format.js';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop, useToast, withUntil } from '../store.jsx';
import { adminApi, uploadStory } from './lib.js';

const MAX_MB = 90; // stories.js dagi bilan bir xil

/** Video storislar: yuklash, ko'rish, muddatidan oldin o'chirish */
export default function StoriesAdmin() {
  const { sheet, openSheet, closeSheet, loadCatalog } = useShop();
  const toast = useToast();
  const [stories, setStories] = useState(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null); // null — yuklanmayapti, 0..1
  const [start, setStart] = useState(0);
  const upload = useRef(null);
  const list = useLiveStories(stories || []);

  const show = (r) => setStories(withUntil(r.stories));
  const load = () => {
    setError('');
    adminApi('stories').then(show, (e) => setError(e.message));
  };
  useEffect(() => {
    load();
    return () => upload.current?.abort(); // bo'limdan chiqilsa yuklash to'xtaydi
  }, []);

  async function add(file) {
    if (!file || progress != null) return;
    if (file.size > MAX_MB * 1024 * 1024) return alertDialog(t('adm.storyTooBig', MAX_MB));
    const ctrl = (upload.current = new AbortController());
    setProgress(0);
    try {
      show(await uploadStory(file, setProgress, ctrl.signal));
      loadCatalog();
      haptic('success');
      toast(t('adm.storyDone'));
    } catch (e) {
      if (ctrl.signal.aborted) return;
      haptic('error');
      alertDialog(e.message);
    } finally {
      setProgress(null);
    }
  }

  async function remove(id) {
    if (!(await confirmDialog(t('adm.storyDelete')))) return;
    try {
      show(await adminApi('story/delete', { id }));
      loadCatalog();
      toast(t('adm.deleted'));
    } catch (e) {
      alertDialog(e.message);
    }
  }

  if (error) return <Empty icon="info" title={t('loadFailed')} text={error} action={t('retry')} onAction={load} />;
  if (!stories) return <div className="admin-loading"><span className="spinner" /></div>;

  const busy = progress != null;
  return (
    <>
      <section className="card-block">
        <label className={`btn btn--primary btn--block file-btn ${busy ? 'is-busy' : ''}`}>
          {busy ? <span className="spinner" /> : <Icon name="plus" />}
          {busy ? (progress < 1 ? t('adm.storyUploading', Math.round(progress * 100)) : t('adm.storyChecking')) : t('adm.storyAdd')}
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/*"
            disabled={busy}
            onChange={(e) => {
              add(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </label>
        {busy && (
          <>
            <div className="upload-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <i style={{ width: `${progress * 100}%` }} />
            </div>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => upload.current.abort()}>{t('adm.cancel')}</button>
          </>
        )}
        <p className="admin__hint">{t('adm.storyHint', MAX_MB)}</p>
      </section>

      {!list.length && !busy && <Empty icon="video" title={t('adm.noStories')} text={t('adm.noStoriesText')} />}
      <div className="list">
        {list.map((s, i) => (
          <div className="crow is-person" key={s.id}>
            <button
              type="button"
              className="story-thumb"
              aria-label={t('story.open')}
              onClick={() => {
                setStart(i);
                openSheet('story');
              }}
            >
              {s.poster ? <img src={imgSrc(s.poster)} alt="" /> : <Icon name="play" />}
            </button>
            <div className="crow__name">
              <strong>{storyAge(s.until)}</strong>
              <small>{leftText(s.until - Date.now())}</small>
            </div>
            <button type="button" className="is-danger" aria-label={t('remove')} onClick={() => remove(s.id)}>
              <Icon name="trash" />
            </button>
          </div>
        ))}
      </div>
      {sheet === 'story' && list.length > 0 && <StoryViewer items={list} start={start} onClose={closeSheet} />}
    </>
  );
}

const leftText = (ms) => {
  const min = Math.max(1, Math.ceil(ms / 60000));
  return t('adm.storyLeft', Math.floor(min / 60), min % 60);
};
