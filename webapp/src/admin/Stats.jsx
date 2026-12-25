import { useEffect, useState } from 'react';
import Chips from '../components/Chips.jsx';
import Icon from '../components/Icon.jsx';
import { Empty } from '../components/ui.jsx';
import { fmt, moneyTxt } from '../lib/format.js';
import { storage } from '../lib/storage.js';
import { haptic } from '../lib/telegram.js';
import { getLang, t } from '../i18n/index.js';
import { adminApi, compact, percent, shortKey } from './lib.js';

const PERIODS = ['today', 'week', 'month', 'year', 'all'];
const TOP = 10;
const savedPeriod = storage.get('adminPeriod', 'month');
const memo = { period: PERIODS.includes(savedPeriod) ? savedPeriod : 'month' };
const signed = (n) => (n < 0 ? '−' : '') + moneyTxt(Math.abs(n));

export default function Stats({ onFillCosts }) {
  const [period, setPeriod] = useState(memo.period);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const lang = getLang();
  memo.period = period;

  useEffect(() => {
    let alive = true;
    setError('');
    adminApi('stats', { period }).then(
      (s) => alive && setStats(s),
      (e) => alive && setError(e.message)
    );
    return () => {
      alive = false;
    };
  }, [period, attempt, lang]);

  return (
    <>
      <Chips>
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            className={`chip ${p === period ? 'is-active' : ''}`}
            aria-pressed={p === period}
            onClick={() => {
              haptic('select');
              storage.set('adminPeriod', p);
              setPeriod(p);
            }}
          >
            {t('adm.p.' + p)}
          </button>
        ))}
      </Chips>
      {error ? (
        <Empty icon="info" title={t('loadFailed')} text={error} action={t('retry')} onAction={() => setAttempt((n) => n + 1)} />
      ) : !stats ? (
        <div className="admin-loading"><span className="spinner" /></div>
      ) : (
        <div className={`report ${stats.period === period ? '' : 'is-stale'}`}>
          <Report s={stats} onFillCosts={onFillCosts} />
        </div>
      )}
    </>
  );
}

function Report({ s, onFillCosts }) {
  const openNote = s.open.count > 0 && (
    <div className="note"><Icon name="clock" /><span>{t('adm.open', s.open.count, moneyTxt(s.open.total))}</span></div>
  );
  if (!s.orders) {
    return (
      <>
        <Empty icon="chart" title={t('adm.noSales')} text={t('adm.noSalesText')} />
        {openNote}
      </>
    );
  }
  const knownRevenue = s.revenue - s.unknownRevenue;
  return (
    <>
      <section className="card-block profit">
        <small>{t(s.profit < 0 ? 'adm.netLoss' : 'adm.profit')}</small>
        <strong className={s.profit < 0 ? 'is-loss' : ''}>{knownRevenue > 0 ? signed(s.profit) : '—'}</strong>
        <span>
          {knownRevenue > 0 && `${t('adm.margin', percent(s.profit, knownRevenue))} · `}
          {t('adm.ordersUnits', s.orders, fmt(s.units))}
        </span>
      </section>
      <div className="tiles">
        <Tile label={t('adm.revenue')} value={moneyTxt(s.revenue)} />
        <Tile label={t('adm.cost')} value={knownRevenue > 0 ? moneyTxt(s.cost) : '—'} />
        {s.loss > 0 && <Tile label={t('adm.soldAtLoss')} value={'−' + moneyTxt(s.loss)} loss />}
      </div>
      {s.unknownRevenue > 0 && (
        <div className="warn">
          <Icon name="info" />
          <div>
            <p>{t('adm.unknown', moneyTxt(s.unknownRevenue))}</p>
            <button type="button" onClick={onFillCosts}>{t('adm.fillCosts')}</button>
          </div>
        </div>
      )}
      <Chart key={s.period} series={s.series} />
      <TopProducts products={s.products} />
      {openNote}
    </>
  );
}

function Tile({ label, value, loss }) {
  return (
    <div className="tile">
      <small>{label}</small>
      <strong className={loss ? 'is-loss' : ''}>{value}</strong>
    </div>
  );
}

/** Ustunli grafik: foyda yoki savdo. Ustun ustiga borilsa/bosilsa — o'sha kun raqamlari tepada chiqadi */
function Chart({ series }) {
  const [metric, setMetric] = useState('profit');
  const [active, setActive] = useState(() => series.reduce((last, x, i) => (x.revenue ? i : last), 0));
  const max = Math.max(0, ...series.map((x) => x[metric]));
  const min = Math.min(0, ...series.map((x) => x[metric]));
  const span = max - min || 1;
  const cur = series[active];
  const pct = (v) => `${(v / span) * 100}%`;
  const labels = [...new Set([0, Math.floor((series.length - 1) / 2), series.length - 1])];

  return (
    <section className="card-block">
      <div className="chart__head">
        <h3>{t(series[0].key.length > 10 ? 'adm.byHour' : series[0].key.length > 7 ? 'adm.byDay' : 'adm.byMonth')}</h3>
        <Toggle value={metric} onChange={setMetric} options={[['profit', t('adm.profit')], ['revenue', t('adm.revenue')]]} />
      </div>
      <div className="chart__info" aria-live="polite">
        <b>{shortKey(cur.key)}</b>
        <span>{t('adm.revenue')} <b>{fmt(cur.revenue)}</b></span>
        <span>{t('adm.cost')} <b>{fmt(cur.cost)}</b></span>
        <span>{t('adm.profit')} <b>{(cur.profit < 0 ? '−' : '') + fmt(Math.abs(cur.profit))}</b></span>
      </div>
      <div className="chart">
        <div className="chart__axis" aria-hidden="true">
          {max > 0 && <span style={{ top: 0 }}>{compact(max)}</span>}
          <span style={{ top: pct(max) }}>0</span>
          {min < 0 && <span style={{ top: '100%' }}>{compact(min)}</span>}
        </div>
        <div className="chart__plot">
          {max > 0 && <i className="chart__line" style={{ top: 0 }} />}
          <i className="chart__line is-zero" style={{ top: pct(max) }} />
          {series.map((x, i) => {
            const v = x[metric];
            return (
              <button
                key={x.key}
                type="button"
                className={`chart__col ${i === active ? 'is-active' : ''}`}
                aria-label={`${shortKey(x.key)}: ${signed(v)}`}
                onClick={() => setActive(i)}
                onFocus={() => setActive(i)}
                onPointerEnter={() => setActive(i)}
              >
                {v !== 0 && (
                  <i className={v < 0 ? 'is-loss' : 'bar-' + metric} style={{ top: pct(max - Math.max(v, 0)), height: pct(Math.abs(v)) }} />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="chart__labels" aria-hidden="true">
        {labels.map((i, n) => <span key={n}>{shortKey(series[i].key)}</span>)}
      </div>
    </section>
  );
}

function TopProducts({ products }) {
  const [by, setBy] = useState('qty');
  const [all, setAll] = useState(false);
  // tan narxi noma'lumlar foyda bo'yicha saralashda oxirida turadi
  const rank = (p) => (by === 'qty' ? p.qty : p.unknown ? -Infinity : p.profit);
  const sorted = [...products].sort((a, b) => rank(b) - rank(a) || b.revenue - a.revenue);
  const max = Math.max(1, ...products.map((p) => Math.abs(by === 'qty' ? p.qty : p.profit)));
  return (
    <section className="card-block">
      <div className="chart__head">
        <h3>{t('adm.topProducts')}</h3>
        <Toggle value={by} onChange={setBy} options={[['qty', t('adm.byQty')], ['profit', t('adm.byProfit')]]} />
      </div>
      <ol className="top">
        {(all ? sorted : sorted.slice(0, TOP)).map((p) => {
          const v = by === 'qty' ? p.qty : p.unknown ? 0 : p.profit;
          return (
            <li key={p.id}>
              <div className="top__name">{p.name}</div>
              <div className="top__qty">{t('adm.pcs', fmt(p.qty))}</div>
              <div className="top__bar"><i className={v < 0 ? 'is-loss' : 'bar-' + by} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div>
              <div className="top__money">
                <span>{t('adm.revenue')}: {moneyTxt(p.revenue)}</span>
                {p.unknown ? (
                  <span>{t('adm.noCost')}</span>
                ) : (
                  <span className={p.profit < 0 ? 'is-loss' : 'is-gain'}>
                    {t(p.profit < 0 ? 'adm.netLoss' : 'adm.profit')}: {moneyTxt(Math.abs(p.profit))}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {!all && sorted.length > TOP && (
        <button type="button" className="btn btn--ghost btn--block" onClick={() => setAll(true)}>{t('adm.showAll', sorted.length)}</button>
      )}
    </section>
  );
}

function Toggle({ value, onChange, options }) {
  return (
    <div className="toggle">
      {options.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={id === value} className={id === value ? 'is-active' : ''} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
