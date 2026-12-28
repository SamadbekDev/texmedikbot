import { haptic } from '../lib/telegram.js';
import { DESIGNS, setDesign, useDesign } from '../lib/design.js';
import { t } from '../i18n/index.js';

/** Bosh menyu dizaynini tanlash: 1 · 2 · 3 · 4 · 5 */
export default function DesignSwitch() {
  const design = useDesign();
  return (
    <div className="designs" role="group" aria-label={t('design')}>
      <span className="designs__label">{t('design')}</span>
      {DESIGNS.map(({ id, studio }) => (
        <button
          key={id}
          type="button"
          className={`designs__btn ${id === design.id ? 'is-active' : ''} ${studio ? 'is-flagship' : ''}`}
          aria-pressed={id === design.id}
          aria-label={`${t('design')} ${id}: ${t('design.' + id)}`}
          title={t('design.' + id)}
          onClick={() => {
            haptic('select');
            setDesign(id);
          }}
        >
          {id}
        </button>
      ))}
    </div>
  );
}
