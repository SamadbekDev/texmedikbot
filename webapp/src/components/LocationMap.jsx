import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const pinIcon = L.divIcon({
  className: 'map-pin',
  html: '<span></span>',
  iconSize: [34, 44],
  iconAnchor: [17, 42],
});

/**
 * Mini xarita: belgini surib yoki xaritaga bosib aniq joyni tanlash mumkin.
 * onChange({ lat, lon }) — foydalanuvchi joyni o'zgartirganda chaqiriladi.
 */
export default function LocationMap({ lat, lon, onChange }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const map = L.map(boxRef.current, {
      center: [lat, lon],
      zoom: 16,
      scrollWheelZoom: false,
      attributionControl: true,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map);
    map.attributionControl.setPrefix(false);

    const marker = L.marker([lat, lon], { draggable: true, icon: pinIcon, autoPan: true }).addTo(map);
    const emit = (ll) => onChangeRef.current?.({ lat: +ll.lat.toFixed(6), lon: +ll.lng.toFixed(6) });
    marker.on('dragend', () => emit(marker.getLatLng()));
    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      emit(e.latlng);
    });

    mapRef.current = map;
    markerRef.current = marker;
    // konteyner o'lchami animatsiyadan keyin aniq bo'ladi
    const t = setTimeout(() => map.invalidateSize(), 250);
    return () => {
      clearTimeout(t);
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tashqaridan koordinata o'zgarsa (masalan, qayta aniqlanganda) — belgini ko'chiramiz
  useEffect(() => {
    const m = markerRef.current;
    if (!m) return;
    const cur = m.getLatLng();
    if (Math.abs(cur.lat - lat) > 1e-6 || Math.abs(cur.lng - lon) > 1e-6) {
      m.setLatLng([lat, lon]);
      mapRef.current.setView([lat, lon], Math.max(mapRef.current.getZoom(), 16));
    }
  }, [lat, lon]);

  return <div className="map-box" ref={boxRef} />;
}
