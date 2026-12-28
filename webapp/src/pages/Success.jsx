import Icon from '../components/Icon.jsx';
import { insideTelegram, tg } from '../lib/telegram.js';
import { t } from '../i18n/index.js';
import { useShop } from '../store.jsx';

export default function Success() {
  const { lastOrderId, lastBotUrl, go } = useShop();
  return (
    <div className="container">
      <div className="success">
        <div className="success__icon">
          <Icon name="check" />
        </div>
        <h2>{t('thanks')}</h2>
        <p>{t(insideTelegram() ? 'thanksText' : 'thanksWebText')}</p>
        {lastOrderId ? <div className="order-no">{t('orderNo', lastOrderId)}</div> : <div style={{ height: 18 }} />}
        {lastBotUrl && (
          <a className="btn btn--grad btn--block btn--lg" style={{ marginBottom: 10 }} href={lastBotUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="telegram" /> {t('trackInTelegram')}
          </a>
        )}
        <button type="button" className={`btn ${lastBotUrl ? 'btn--soft' : 'btn--grad'} btn--block btn--lg`} onClick={() => go('history')}>
          <Icon name="clock" /> {t('trackOrder')}
        </button>
        <button type="button" className="btn btn--soft btn--block" style={{ marginTop: 10 }} onClick={() => go('home')}>
          {t('continueShopping')}
        </button>
        {insideTelegram() && (
          <button type="button" className="btn btn--ghost btn--block" style={{ marginTop: 10 }} onClick={() => tg.close()}>
            {t('close')}
          </button>
        )}
      </div>
    </div>
  );
}
