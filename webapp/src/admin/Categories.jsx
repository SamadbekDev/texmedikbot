import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useToast } from '../store.jsx';
import { adminApi, nameIn } from './lib.js';
import { LangInputs } from './ProductForm.jsx';

export default function Categories({ data, onChanged }) {
  const { categories, products } = data;
  const toast = useToast();
  const [form, setForm] = useState(null); // { id?, name } — ochiq forma
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null); // sudrash paytidagi vaqtinchalik tartib (id lar)
  const [dragId, setDragId] = useState(null);
  const rows = useRef(new Map());
  const shown = order ? order.map((id) => categories.find((c) => c.id === id)).filter(Boolean) : categories;

  async function run(name, body, message) {
    if (busy) return;
    setBusy(true);
    try {
      onChanged(await adminApi(name, body));
      haptic('success');
      if (message) toast(message);
      setForm(null);
    } catch (e) {
      haptic('error');
      alertDialog(e.message);
    } finally {
      setBusy(false);
      setOrder(null);
    }
  }

  const saveOrder = (ids) => {
    setOrder(ids);
    run('category/order', { ids });
  };
  const step = (i, dir) => {
    const ids = categories.map((c) => c.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    saveOrder(ids);
  };

  // Sudrash: sichqonchada butun qatordan, sensorda ⠿ belgisidan (ro'yxatni aylantirish buzilmasin)
  function startDrag(e, id) {
    if (busy || form || e.button !== 0) return;
    if (e.target.closest('button')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.crow__grip')) return;
    e.preventDefault();
    haptic('light');
    setOrder(categories.map((c) => c.id));
    setDragId(id);
  }
  const latest = useRef(null);
  latest.current = { order, categories, saveOrder };
  useEffect(() => {
    if (dragId == null) return;
    const onMove = (e) => {
      const others = latest.current.order.filter((id) => id !== dragId);
      const index = others.filter((id) => {
        const r = rows.current.get(id).getBoundingClientRect();
        return r.top + r.height / 2 < e.clientY;
      }).length;
      const next = [...others.slice(0, index), dragId, ...others.slice(index)];
      if (next.join() !== latest.current.order.join()) setOrder(next);
      if (e.clientY < 90) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
    };
    const onEnd = (e) => {
      setDragId(null);
      const { order: ids, categories: old, saveOrder: save } = latest.current;
      if (e.type === 'pointerup' && ids.join() !== old.map((c) => c.id).join()) save(ids);
      else setOrder(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [dragId]);

  const editor = form && (
    <form
      className="card-block cat-form"
      onSubmit={(e) => {
        e.preventDefault();
        run('category/save', { category: form }, t('adm.saved'));
      }}
    >
      <LangInputs id="cat" label={t('adm.name')} value={form.name} maxLength={60} onChange={(name) => setForm({ ...form, name })} />
      <div className="grid-2">
        <button type="button" className="btn btn--ghost" onClick={() => setForm(null)}>{t('adm.cancel')}</button>
        <button type="submit" className="btn btn--primary" disabled={busy || !form.name.uz?.trim()}>{t('adm.save')}</button>
      </div>
    </form>
  );

  return (
    <>
      {form && form.id == null ? (
        editor
      ) : (
        <button type="button" className="btn btn--grad btn--lg btn--block" onClick={() => setForm({ name: {} })}>
          <Icon name="plus" /> {t('adm.addCategory')}
        </button>
      )}
      <p className="admin__hint">{t('adm.categoriesHint')}</p>
      <div className="list list--one">
        {shown.map((c, i) => {
          if (form?.id === c.id) return <div key={c.id}>{editor}</div>;
          const count = products.filter((p) => p.categoryId === c.id).length;
          return (
            <div
              className={`crow is-sortable ${dragId === c.id ? 'is-dragged' : ''}`}
              key={c.id}
              ref={(el) => {
                if (el) rows.current.set(c.id, el);
                else rows.current.delete(c.id);
              }}
              onPointerDown={(e) => startDrag(e, c.id)}
            >
              <span className="crow__grip" aria-hidden="true"><Icon name="grip" /></span>
              <div className="crow__name">
                <strong>{nameIn(c.name)}</strong>
                <small>{t('nItems', count)}</small>
              </div>
              <button type="button" disabled={busy || i === 0} aria-label={t('adm.up')} onClick={() => step(i, -1)}>
                <Icon name="chevron" style={{ transform: 'rotate(180deg)' }} />
              </button>
              <button type="button" disabled={busy || i === categories.length - 1} aria-label={t('adm.down')} onClick={() => step(i, 1)}>
                <Icon name="chevron" />
              </button>
              <button type="button" aria-label={t('adm.edit')} onClick={() => setForm({ id: c.id, name: c.name })}>
                <Icon name="edit" />
              </button>
              <button
                type="button"
                className="is-danger"
                aria-label={t('remove')}
                disabled={busy}
                onClick={async () => {
                  if (await confirmDialog(t('adm.deleteCategoryConfirm', nameIn(c.name)))) run('category/delete', { id: c.id }, t('adm.deleted'));
                }}
              >
                <Icon name="trash" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
