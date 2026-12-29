import { useEffect, useMemo, useState } from 'react';
import Chips from './Chips.jsx';
import Icon from './Icon.jsx';
import StoryViewer from './StoryViewer.jsx';
import { imgSrc } from '../lib/format.js';
import { storage } from '../lib/storage.js';
import { haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

const DAY = 24 * 3600000;

/** «3 soat oldin» — storis yuklangandan beri o'tgan vaqt */
export function storyAge(until) {
  const min = Math.max(0, Math.floor((DAY - (until - Date.now())) / 60000));
  return min < 1 ? t('story.now') : min < 60 ? t('story.min', min) : t('story.hour', Math.floor(min / 60));
}

/** Muddati o'tmagan storislar; vaqti kelganda sahifa yangilanmasdan ham yo'qoladi */
export function useLiveStories(stories) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => stories.filter((s) => s.until > Math.max(now, Date.now())), [stories, now]);
}

/** Qidiruv tepasidagi dumaloq videolar */
export default function Stories() {
  const { stories, sheet, openSheet, closeSheet } = useShop();
  const list = useLiveStories(stories);
  const [seen, setSeen] = useState(() => storage.get('storiesSeen', []));
  const [start, setStart] = useState(0);

  const markSeen = (id) =>
    setSeen((old) => {
      if (old.includes(id)) return old;
      const next = [...old, id].filter((x) => stories.some((s) => s.id === x)); // eskilari yig'ilib qolmasin
      storage.set('storiesSeen', next);
      return next;
    });

  return (
    <>
      {list.length > 0 && (
        <section className="finder__stories" aria-label={t('stories')}>
          <Chips className="stories">
            {list.map((s, i) => (
              <button
                key={s.id}
                type="button"
                title={storyAge(s.until)}
                className={`story ${seen.includes(s.id) ? 'is-seen' : ''}`}
                aria-label={[t('story.open'), storyAge(s.until), !seen.includes(s.id) && t('story.new')].filter(Boolean).join(', ')}
                onClick={() => {
                  haptic('light');
                  setStart(i);
                  openSheet('story');
                }}
              >
                <span className="story__ring">
                  <span className="story__img">
                    {s.poster ? <img src={imgSrc(s.poster)} alt="" draggable={false} /> : <Icon name="play" />}
                  </span>
                  {!seen.includes(s.id) && <b className="story__new">{t('story.new')}</b>}
                </span>
                <small>{storyAge(s.until)}</small>
              </button>
            ))}
          </Chips>
        </section>
      )}
      {sheet === 'story' && list.length > 0 && <StoryViewer items={list} start={start} onSeen={markSeen} onClose={closeSheet} />}
    </>
  );
}
