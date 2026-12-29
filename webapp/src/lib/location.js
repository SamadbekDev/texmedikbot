import { alertDialog, supports, tg } from './telegram.js';
import { t } from '../i18n/index.js';

const point = (lat, lon) => ({ lat: +lat.toFixed(6), lon: +lon.toFixed(6) });

/** Qurilma turgan joy → { lat, lon } yoki null (ruxsat berilmagan yoki aniqlanmagan) */
export function currentLocation() {
  return new Promise((resolve) => {
    const lm = supports('8.0') && tg?.LocationManager;
    if (lm) {
      const get = () =>
        lm.getLocation((loc) => {
          if (loc) return resolve(point(loc.latitude, loc.longitude));
          if (lm.isAccessRequested && !lm.isAccessGranted) {
            alertDialog(t('locationDenied'));
            lm.openSettings?.();
          }
          resolve(null);
        });
      if (lm.isInited) get();
      else lm.init(get);
      return;
    }
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(point(p.coords.latitude, p.coords.longitude)),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });
}
