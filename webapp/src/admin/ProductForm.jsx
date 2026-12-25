import { useEffect, useRef, useState } from 'react';
import './texts.js';
import './admin.css';
import Icon from '../components/Icon.jsx';
import { BottomBar } from '../components/ui.jsx';
import { fmt, imgSrc, moneyTxt } from '../lib/format.js';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram.js';
import { LANGS, getLang, t } from '../i18n/index.js';
import { useShop, useToast } from '../store.jsx';
import { adminApi, imageToBase64, nameIn, percent } from './lib.js';

const MAX_IMAGES = 8;
const EMPTY = { name: {}, description: {}, categoryId: '', cost: null, price: null, hidden: false, images: [] };

/** Mahsulot qo'shish va tahrirlash. modal — brauzerda admin sahifasi ustidagi oyna */
export default function ProductForm({ modal = false }) {
  const { editing, go, backGuard, loadCatalog } = useShop();
  const toast = useToast();
  const [f, setF] = useState(editing || EMPTY);
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [dropping, setDropping] = useState(false);
  const formRef = useRef(null);
  const dirty = useRef(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!modal) return;
    if (!dialogRef.current.open) dialogRef.current.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [modal]);

  const patch = (p) => {
    dirty.current = true;
    setF((x) => ({ ...x, ...p }));
    setErrors((er) => ({ ...er, ...Object.fromEntries(Object.keys(p).map((k) => [k, false])) }));
  };

  useEffect(() => {
    adminApi('catalog').then((d) => setCategories(d.categories), (e) => alertDialog(e.message));
  }, []);

  // Saqlanmagan o'zgarish bilan chiqib ketmaslik uchun
  const leave = async () => {
    if (!dirty.current || (await confirmDialog(t('adm.discard')))) go('admin', { keepScroll: modal });
  };
  useEffect(() => {
    backGuard.current = leave;
    return () => {
      backGuard.current = null;
    };
  });

  // Yangi rasm asosiy bo'ladi — do'konda darhol shu ko'rinadi
  async function addImages(files) {
    if (uploading) return;
    const list = [...files].filter((x) => x.type.startsWith('image/')).slice(0, MAX_IMAGES - f.images.length);
    const added = [];
    setUploading(list.length);
    for (const file of list) {
      try {
        const data = await imageToBase64(file).catch(() => {
          throw new Error(t('adm.imageFailed'));
        });
        const { image } = await adminApi('upload', { data });
        dirty.current = true;
        added.push(image);
        setF((x) => ({ ...x, images: [...added, ...x.images.filter((s) => !added.includes(s))] }));
      } catch (e) {
        haptic('error');
        alertDialog(e.message);
      }
      setUploading((n) => n - 1);
    }
  }

  async function submit(e) {
    e?.preventDefault();
    if (busy || uploading) return;
    const er = { name: !f.name.uz?.trim(), categoryId: !f.categoryId, cost: f.cost == null, price: !f.price };
    setErrors(er);
    const first = ['name', 'categoryId', 'cost', 'price'].find((k) => er[k]);
    if (first) {
      haptic('error');
      formRef.current.querySelector(`[data-f="${first}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    await run(() => adminApi('product/save', { product: f }), t('adm.saved'));
  }

  async function run(action, message) {
    setBusy(true);
    try {
      await action();
      await loadCatalog();
      haptic('success');
      toast(message);
      go('admin', { keepScroll: modal });
    } catch (e) {
      setBusy(false);
      haptic('error');
      alertDialog(e.message);
    }
  }

  const title = editing ? nameIn(editing.name) : t('adm.newProduct');
  const saveButton = (
    <button type="button" className="btn btn--grad btn--lg" disabled={busy || uploading > 0} onClick={submit}>
      {busy ? <span className="spinner" /> : <Icon name="check" />} {t('adm.save')}
    </button>
  );
  const margin = f.price && f.cost != null ? f.price - f.cost : null;

  const form = (
        <form ref={formRef} onSubmit={submit} noValidate>
          {!modal && (
            <button type="button" className="admin__back" onClick={leave}>
              <Icon name="chevron" style={{ transform: 'rotate(90deg)' }} />
              {title}
            </button>
          )}

          <section
            className={`card-block ${dropping ? 'is-drop' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDropping(true);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDropping(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDropping(false);
              addImages(e.dataTransfer.files);
            }}
          >
            <h3 className="card-block__title"><span className="ic"><Icon name="image" /></span>{t('adm.images')}</h3>
            <div className="photos">
              {f.images.map((src, i) => (
                <div className={`photo ${i === 0 ? 'is-main' : ''}`} key={src}>
                  <button type="button" onClick={() => i && patch({ images: [src, ...f.images.filter((x) => x !== src)] })} aria-label={`${t('adm.images')} ${i + 1}`}>
                    <img src={imgSrc(src)} alt="" />
                  </button>
                  {i === 0 && <span className="photo__main">{t('adm.mainImage')}</span>}
                  <button type="button" className="photo__del" aria-label={t('remove')} onClick={() => patch({ images: f.images.filter((x) => x !== src) })}>
                    <Icon name="close" />
                  </button>
                </div>
              ))}
              {uploading > 0 && <div className="photo photo--add"><span className="spinner" /></div>}
              {!uploading && f.images.length < MAX_IMAGES && (
                <label className={`photo photo--add ${f.images.length ? '' : 'is-wide'}`}>
                  <Icon name="image" />
                  <span>{t('adm.addImage')}</span>
                  {!f.images.length && <small>{t('adm.imageTypes')}</small>}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      addImages(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
            {f.images.length > 1 && <p className="admin__hint">{t('adm.imagesHint')}</p>}
          </section>

          <section className="card-block">
            <h3 className="card-block__title"><span className="ic"><Icon name="box" /></span>{t('title.adminEdit')}</h3>
            <LangInputs id="name" label={t('adm.name')} value={f.name} maxLength={200} error={errors.name} onChange={(name) => patch({ name })} />
            <div className={`field ${errors.categoryId ? 'has-error' : ''}`} data-f="categoryId">
              <label htmlFor="a-cat">{t('adm.category')} <b>*</b></label>
              <select id="a-cat" className="input" value={f.categoryId} onChange={(e) => patch({ categoryId: Number(e.target.value) || '' })}>
                <option value="">{t('adm.choose')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{nameIn(c.name)}</option>)}
              </select>
              <span className="field__err">{t('adm.required')}</span>
            </div>
            <LangInputs id="desc" label={t('adm.desc')} value={f.description} maxLength={2000} multiline onChange={(description) => patch({ description })} />
            <p className="admin__hint">{t('adm.translateHint')}</p>
          </section>

          <section className="card-block">
            <h3 className="card-block__title"><span className="ic"><Icon name="cash" /></span>{t('adm.prices')}</h3>
            <div className="grid-2">
              <MoneyInput id="cost" label={t('adm.costPrice')} value={f.cost} error={errors.cost} onChange={(cost) => patch({ cost })} />
              <MoneyInput id="price" label={t('adm.sellPrice')} value={f.price} error={errors.price} onChange={(price) => patch({ price })} />
            </div>
            {margin != null && (
              <p className={`unit-profit ${margin < 0 ? 'is-loss' : ''}`}>
                {margin < 0 ? t('adm.unitLoss', moneyTxt(-margin)) : t('adm.unitProfit', moneyTxt(margin), percent(margin, f.price))}
              </p>
            )}
          </section>

          <section className="card-block">
            <Switch title={t('adm.visible')} sub={t('adm.visibleSub')} checked={!f.hidden} onChange={(v) => patch({ hidden: !v })} />
          </section>

          {editing && (
            <button
              type="button"
              className="btn btn--block admin__delete"
              disabled={busy}
              onClick={async () => {
                if (await confirmDialog(t('adm.deleteProductConfirm'))) run(() => adminApi('product/delete', { id: editing.id }), t('adm.deleted'));
              }}
            >
              <Icon name="trash" /> {t('adm.deleteProduct')}
            </button>
          )}
        </form>
  );

  if (modal) {
    return (
      <dialog
        ref={dialogRef}
        className="modal"
        aria-label={title}
        onCancel={(e) => e.preventDefault()}
        // Escape'ni App.jsx dagi umumiy ishlovchi yopadi (saqlanmagan o'zgarishni so'rab)
        onKeyDown={(e) => e.key === 'Escape' && e.preventDefault()}
        onMouseDown={(e) => e.target === dialogRef.current && leave()}
      >
        <div className="modal__panel admin">
          <header className="modal__head">
            <h2>{title}</h2>
            <button type="button" className="options__close" onClick={leave} aria-label={t('close')}>
              <Icon name="close" />
            </button>
          </header>
          <div className="modal__body">{form}</div>
          <footer className="modal__foot">
            <button type="button" className="btn btn--ghost btn--lg" onClick={leave}>{t('adm.cancel')}</button>
            {saveButton}
          </footer>
        </div>
      </dialog>
    );
  }
  return (
    <>
      <div className="container checkout admin">{form}</div>
      <BottomBar label={t('adm.sellPrice')} total={f.price ? moneyTxt(f.price) : '—'} noTabbar>
        {saveButton}
      </BottomBar>
    </>
  );
}

function MoneyInput({ id, label, value, error, onChange }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`} data-f={id}>
      <label htmlFor={`a-${id}`}>{label}, {t('currency')} <b>*</b></label>
      <input
        id={`a-${id}`}
        className="input"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value == null ? '' : fmt(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
          onChange(digits ? Number(digits) : null);
        }}
      />
      <span className="field__err">{t('adm.required')}</span>
    </div>
  );
}

function Switch({ title, sub, checked, onChange }) {
  return (
    <label className="switch">
      <span><strong>{title}</strong><small>{sub}</small></span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}

/** Uch tilli maydon: o'zbekchasi majburiy, qolganlari ixtiyoriy */
export function LangInputs({ id, label, value, maxLength, multiline, error, onChange }) {
  const [lang, setLang] = useState(error ? 'uz' : getLang());
  useEffect(() => {
    if (error) setLang('uz');
  }, [error]);
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <div className={`field ${error ? 'has-error' : ''}`} data-f={id}>
      <div className="lang-tabs">
        <label htmlFor={`a-${id}`}>{label} {!multiline && lang === 'uz' && <b>*</b>}</label>
        {LANGS.map((l) => (
          <button key={l.id} type="button" aria-pressed={l.id === lang} aria-label={`${label}: ${l.name}`} className={`${l.id === lang ? 'is-active' : ''} ${value[l.id]?.trim() ? 'is-filled' : ''}`} onClick={() => setLang(l.id)}>
            {l.id.toUpperCase()}
          </button>
        ))}
      </div>
      <Tag
        id={`a-${id}`}
        className="input"
        lang={lang}
        maxLength={maxLength}
        rows={multiline ? 4 : undefined}
        placeholder={lang === 'uz' ? '' : value.uz || ''}
        value={value[lang] || ''}
        onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
      />
      <span className="field__err">{t('adm.required')}</span>
    </div>
  );
}
