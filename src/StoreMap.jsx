import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from './Icons';
import { CITY, DEFAULT_CENTER, GOOGLE_MAP_ID, insideCity, loadGoogle, googleAuthFailed, cityBoundsLiteral, hasCoords, fmtKm, directionsLink, mapsLink, getBrowserLocation, geocodeAddress, geoError } from './geo';

// Los marcadores son HTML creado por código: llevan estilos en línea para no depender de Tailwind.
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const html = (str) => { const d = document.createElement('div'); d.innerHTML = str.trim(); return d.firstElementChild; };

// Los marcadores de Google se anclan en el centro de la base del elemento.
function storePin(store) {
  const name = store.name.length > 18 ? store.name.slice(0, 17) + '…' : store.name;
  return html(`<div style="padding-bottom:6px"><div style="display:flex;align-items:center;gap:6px;padding:6px 10px 6px 8px;border-radius:999px;font:800 12px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.3);border:2px solid #fff;background:${store.open ? '#FF5A36' : '#6b7280'};white-space:nowrap;width:max-content"><span style="font-size:14px">${store.open ? '🍽️' : '⏸️'}</span><span>${esc(name)}</span></div></div>`);
}
const youPin = () => html('<div style="transform:translateY(50%);width:18px;height:18px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,.25)"></div>');
const dropPin = () => html('<div style="font-size:38px;line-height:1;filter:drop-shadow(0 4px 4px rgba(0,0,0,.35));cursor:grab">📍</div>');
const dotPin = (color, emoji) => html(`<div style="transform:translateY(50%);width:34px;height:34px;border-radius:50%;background:${color};border:4px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:15px">${emoji}</div>`);
const ll = (p) => (typeof p.lat === 'function' ? { lat: p.lat(), lng: p.lng() } : { lat: p.lat, lng: p.lng });

function MapError({ text }) {
  return (
    <div className="grid h-full min-h-[260px] place-items-center rounded-xl bg-white/70 p-6 text-center text-sm font-semibold text-gray-600">
      <p>{text}</p>
    </div>
  );
}

const BASE_KEY = 'kl_base';
const readBase = (fallback) => { try { return localStorage.getItem(BASE_KEY) || fallback; } catch { return fallback; } };

/** Botones "Mapa | Satélite" que se pone sobre el mapa. */
function BaseToggle({ base, onChange }) {
  return (
    <div className="absolute right-3 top-3 z-[5] flex gap-1 rounded-full bg-white/95 p-1 shadow-[0_6px_18px_rgba(0,0,0,0.25)]" role="group" aria-label="Tipo de mapa">
      {[['calles', 'Mapa'], ['satelite', 'Satélite']].map(([v, l]) => (
        <button key={v} type="button" aria-pressed={base === v} onClick={() => onChange(v)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${base === v ? 'bg-brand-charcoal text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{l}</button>
      ))}
    </div>
  );
}

/** Crea el mapa de Google dentro de `box` (carga la librería solo cuando se necesita). */
function useGoogleMap(box, options, defaultBase = 'calles') {
  const state = useRef({ g: null, map: null });
  const [base, setBaseState] = useState(() => readBase(defaultBase));
  const setBase = (v) => { setBaseState(v); try { localStorage.setItem(BASE_KEY, v); } catch { /* sin almacenamiento */ } };
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    const onAuth = () => alive && setErr('Google rechazó la clave del mapa. Revisa que las APIs estén habilitadas, la facturación activa y que este sitio esté permitido en la clave.');
    window.addEventListener('kl-gm-auth', onAuth);
    if (googleAuthFailed()) onAuth();
    loadGoogle()
      .then((g) => {
        if (!alive || !box.current) return;
        const map = new g.Map(box.current, {
          mapId: GOOGLE_MAP_ID,
          mapTypeId: base === 'satelite' ? 'hybrid' : 'roadmap', // "hybrid" = satélite con nombres de calles y colonias
          restriction: { latLngBounds: cityBoundsLiteral(), strictBounds: false },
          minZoom: 11, disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy', clickableIcons: false,
          ...options,
        });
        state.current = { g, map };
        setReady(true);
      })
      .catch((e) => alive && setErr(e?.code === 'app/no-key' ? 'Falta la clave de Google Maps (VITE_GOOGLE_MAPS_KEY).' : 'No se pudo cargar el mapa. Revisa tu conexión.'));
    return () => { alive = false; window.removeEventListener('kl-gm-auth', onAuth); state.current = { g: null, map: null }; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cambia entre calles y satélite.
  useEffect(() => {
    if (ready) state.current.map.setMapTypeId(base === 'satelite' ? 'hybrid' : 'roadmap');
  }, [ready, base]);

  return { state, ready, err, base, setBase };
}

const addMarker = (g, map, { position, content, title, draggable = false, zIndex }) =>
  new g.marker.AdvancedMarkerElement({ map, position, content, title, gmpDraggable: draggable, gmpClickable: true, zIndex });
const removeAll = (list) => { list.forEach((m) => { m.map = null; }); list.length = 0; };

/* ---------- Mapa de locales (cliente) ---------- */
export function StoreMap({ stores, userPos, onOpen }) {
  const box = useRef(null);
  const markers = useRef([]);
  const latest = useRef(stores);
  latest.current = stores;
  const [sel, setSel] = useState(null);
  const { state, ready, err, base, setBase } = useGoogleMap(box, { center: DEFAULT_CENTER, zoom: 13 });

  const located = stores.filter(hasCoords);
  // Solo se redibuja cuando cambian los puntos, no en cada render.
  const sig = located.map((s) => `${s.id}:${s.lat}:${s.lng}:${s.open}`).join('|');

  useEffect(() => {
    if (!ready) return;
    const { g, map } = state.current;
    removeAll(markers.current);
    const bounds = new g.LatLngBounds();
    let n = 0;
    latest.current.filter(hasCoords).forEach((s) => {
      const el = storePin(s);
      el.addEventListener('click', () => setSel(s.id));
      markers.current.push(addMarker(g, map, { position: { lat: s.lat, lng: s.lng }, content: el, title: s.name }));
      bounds.extend({ lat: s.lat, lng: s.lng }); n++;
    });
    const here = userPos && insideCity(userPos) ? userPos : null; // si estás fuera de la ciudad, el mapa se centra en los locales
    if (here) {
      markers.current.push(addMarker(g, map, { position: { lat: here.lat, lng: here.lng }, content: youPin(), title: 'Tú', zIndex: 1000 }));
      bounds.extend({ lat: here.lat, lng: here.lng }); n++;
    }
    if (n > 1) {
      map.fitBounds(bounds, 60);
      g.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 16) map.setZoom(16); });
    } else if (n === 1) { map.setCenter(bounds.getCenter()); map.setZoom(15); }
    else { map.setCenter(DEFAULT_CENTER); map.setZoom(13); }
    return () => removeAll(markers.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, sig, userPos?.lat, userPos?.lng]);

  const store = sel && stores.find((s) => s.id === sel);

  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-white/80 bg-white/60 shadow-card">
      <div className="h-[68vh] min-h-[420px]">
        {err ? <MapError text={err} /> : <div ref={box} className="h-full w-full" />}
      </div>
      {!err && <BaseToggle base={base} onChange={setBase} />}

      {!err && ready && located.length === 0 && (
        <p className="pointer-events-none absolute inset-x-4 top-4 z-[5] rounded-2xl bg-white/90 px-4 py-3 text-center text-sm font-semibold text-gray-600 shadow">Todavía ningún local de esta búsqueda marcó su ubicación en el mapa.</p>
      )}

      {store && (
        <div className="absolute inset-x-3 bottom-8 z-[5] flex items-center gap-4 rounded-xl border border-white/80 bg-white/90 p-3 shadow-card backdrop-blur-xl sm:inset-x-auto sm:left-4 sm:w-[420px]">
          {store.image
            ? <img src={store.image} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
            : <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-brand-coralLight text-3xl">🍽️</span>}
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-extrabold text-brand-charcoal">{store.name}</p>
            <p className="text-xs font-semibold text-gray-500">
              <span className={store.open ? 'text-emerald-600' : 'text-gray-500'}>{store.open ? '● Abierto' : 'Cerrado'}</span>
              {store.dist != null && <> · {fmtKm(store.dist)}</>} · {store.categoryLabel}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => onOpen(store.id)} className="rounded-xl bg-brand-coral px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-brand-coralDark">Ver menú</button>
              <a href={directionsLink(store)} target="_blank" rel="noreferrer" className="rounded-xl border border-gray-200 bg-white px-3.5 py-1.5 text-xs font-bold text-brand-charcoal transition hover:border-brand-coral/50">Cómo llegar</a>
            </div>
          </div>
          <button type="button" aria-label="Cerrar" onClick={() => setSel(null)} className="absolute right-3 top-2 text-lg font-bold text-gray-400 hover:text-gray-700">×</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Mapa con pin movible (toca, arrastra o cambia el punto desde fuera) ---------- */
export function PinMap({ value, onChange, className = 'h-72', defaultBase = 'calles' }) {
  const box = useRef(null);
  const marker = useRef(null);
  const { state, ready, err, base, setBase } = useGoogleMap(box, { center: value ? { lat: value.lat, lng: value.lng } : DEFAULT_CENTER, zoom: value ? 17 : 13 }, defaultBase);
  const change = useRef(onChange);
  change.current = onChange;

  // Crea o mueve el pin cuando cambia el punto.
  useEffect(() => {
    if (!ready) return;
    const { g, map } = state.current;
    if (!value) { if (marker.current) { marker.current.map = null; marker.current = null; } return; }
    const pos = { lat: value.lat, lng: value.lng };
    if (!marker.current) {
      marker.current = addMarker(g, map, { position: pos, content: dropPin(), title: 'Arrastra para ajustar', draggable: true });
      marker.current.addListener('dragend', () => { const p = ll(marker.current.position); change.current({ lat: p.lat, lng: p.lng }); });
    } else marker.current.position = pos;
    map.panTo(pos);
    if ((map.getZoom() || 0) < 16) map.setZoom(16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, value?.lat, value?.lng]);

  // Un toque en el mapa mueve el pin.
  useEffect(() => {
    if (!ready) return;
    const { g, map } = state.current;
    const h = map.addListener('click', (e) => change.current({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
    return () => g.event.removeListener(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => () => { if (marker.current) { marker.current.map = null; marker.current = null; } }, []);

  return (
    <div className={`relative isolate overflow-hidden rounded-xl border-2 border-gray-200 bg-gray-100 ${className}`}>
      {err ? <MapError text={err} /> : <div ref={box} className="h-full w-full" />}
      {!err && <BaseToggle base={base} onChange={setBase} />}
    </div>
  );
}

/* ---------- Ruta local → domicilio (seguimiento del pedido) ---------- */
export function RouteMap({ from, to, className = 'h-full' }) {
  const box = useRef(null);
  const { state, ready, err, base, setBase } = useGoogleMap(box, { center: { lat: to.lat, lng: to.lng }, zoom: 15, zoomControl: false }, 'calles');
  useEffect(() => {
    if (!ready) return;
    const { g, map } = state.current;
    const a = { lat: from.lat, lng: from.lng }, b = { lat: to.lat, lng: to.lng };
    const line = new g.Polyline({
      map, path: [a, b], strokeOpacity: 0,
      icons: [{ icon: { path: g.SymbolPath.CIRCLE, scale: 3, fillColor: '#FF5A36', fillOpacity: 1, strokeOpacity: 0 }, offset: '0', repeat: '14px' }],
    });
    const m1 = addMarker(g, map, { position: a, content: dotPin('#141416', '🏪'), title: 'Local' });
    const m2 = addMarker(g, map, { position: b, content: dotPin('#10B981', '🏠'), title: 'Tu domicilio' });
    const fit = () => { g.event.trigger(map, 'resize'); const bb = new g.LatLngBounds(); bb.extend(a); bb.extend(b); map.fitBounds(bb, 60); };
    fit();
    const t = setTimeout(fit, 350); // por si la ventana aún se está animando
    return () => { clearTimeout(t); line.setMap(null); m1.map = null; m2.map = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, from.lat, from.lng, to.lat, to.lng]);
  return (
    <div className={`relative isolate overflow-hidden bg-gray-100 ${className}`}>
      {err ? <MapError text={err} /> : <div ref={box} className="h-full w-full" />}
      {!err && <BaseToggle base={base} onChange={setBase} />}
    </div>
  );
}

/* ---------- Selector de ubicación (negocio) ---------- */
export function LocationPicker({ value, onChange, address = '' }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  async function useMine() {
    setBusy('gps'); setMsg('');
    try { const p = await getBrowserLocation(); onChange({ lat: p.lat, lng: p.lng }); setMsg('Ubicación actual marcada. Ajusta el pin si hace falta.'); }
    catch (e) { setMsg(geoError(e)); } finally { setBusy(''); }
  }
  async function fromAddress() {
    setBusy('addr'); setMsg('');
    try { const p = await geocodeAddress(address); onChange({ lat: p.lat, lng: p.lng }); setMsg('Encontramos la dirección. Arrastra el pin para afinar.'); }
    catch (e) { setMsg(geoError(e)); } finally { setBusy(''); }
  }

  const btn = 'rounded-2xl border-2 border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-brand-charcoal transition hover:border-brand-coral/60 disabled:opacity-60';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={useMine} disabled={!!busy}>{busy === 'gps' ? 'Buscando…' : '📍 Usar mi ubicación actual'}</button>
        <button type="button" className={btn} onClick={fromAddress} disabled={!!busy || address.trim().length < 5}>{busy === 'addr' ? 'Buscando…' : '🔎 Buscar la dirección escrita'}</button>
        {value && <button type="button" className="px-3 py-2.5 text-sm font-bold text-red-600 hover:underline" onClick={() => { onChange(null); setMsg(''); }}>Quitar ubicación</button>}
      </div>

      <PinMap value={value} onChange={onChange} defaultBase="satelite" />

      {msg && <p role="status" className="text-sm font-semibold text-brand-coral">{msg}</p>}
      {value && !insideCity(value) && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">Esta ubicación está fuera de Chilpancingo. Los clientes de la ciudad no verán tu local cerca.</p>}
      {value
        ? <p className="flex flex-wrap items-center gap-2 text-sm text-gray-500"><MapPin aria-hidden="true" className="h-4 w-4 text-brand-coral" />Ubicación guardada: {value.lat.toFixed(5)}, {value.lng.toFixed(5)} · <a className="font-bold text-brand-coral underline" href={mapsLink(value)} target="_blank" rel="noreferrer">verla en el mapa</a></p>
        : <p className="text-sm text-gray-500">Aún no marcas tu ubicación: los clientes no podrán ver qué tan cerca estás. Toca el mapa o usa los botones.</p>}
    </div>
  );
}