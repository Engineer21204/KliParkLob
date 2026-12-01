import React, { useEffect, useRef, useState } from 'react';
import { PinMap } from './StoreMap';
import { lockScroll } from './MarketView';
import { CITY, TIPOS_LUGAR, tipoLugar, insideCity, getBrowserLocation, searchPlaces, reverseGeocode, geoError } from './geo';

const INPUT = 'w-full rounded-2xl border-2 border-gray-200 bg-white px-4 py-3 text-sm font-medium text-brand-charcoal outline-none transition placeholder:text-gray-400 focus:border-brand-coral focus:ring-4 focus:ring-brand-coral/10';
const LABEL = 'mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-gray-500';

const KIND = { calle: { icon: '🛣️', label: 'Calle' }, colonia: { icon: '🏘️', label: 'Colonia' }, direccion: { icon: '🏠', label: 'Dirección' }, lugar: { icon: '📍', label: 'Lugar' }, zona: { icon: '🗺️', label: 'Zona' } };

const fromProfile = (a) => ({
  point: a?.ubicacion && typeof a.ubicacion.lat === 'number' ? { lat: a.ubicacion.lat, lng: a.ubicacion.lng } : null,
  direccion: a?.direccion || '',
  colonia: a?.dirColonia || '',
  cp: a?.dirCP || '',
  tipo: a?.dirTipo || 'casa',
  detalle: a?.dirDetalle || '',
  referencias: a?.dirReferencias || '',
});

/**
 * Ventana para elegir la dirección de entrega: mapa con pin, relleno automático de la calle,
 * tipo de lugar (casa, departamento, hotel…) y referencias.
 * initial = datos actuales del usuario · onSave({direccion,lat,lng,dirTipo,dirDetalle,dirReferencias}) debe lanzar error si falla.
 */
export default function AddressModal({ open, initial, onSave, onClose }) {
  const [f, setF] = useState(() => fromProfile(initial));
  const [search, setSearch] = useState('');
  const [results, setResults] = useState(null);   // resultados de la búsqueda (null = no se ha buscado)
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');      // 'gps' | 'search' | 'save'
  const [filling, setFilling] = useState(false);
  const touched = useRef({ calle: false, colonia: false }); // campos que el usuario escribió a mano
  const auto = useRef(null);                 // última sugerencia del mapa {calleNum, colonia, cp}
  const seq = useRef(0);

  // Al abrir: parte de la dirección guardada y bloquea el scroll de la página.
  useEffect(() => {
    if (!open) return;
    const start = fromProfile(initial);
    setF(start); setSearch(''); setResults(null); setMsg(''); setBusy(''); touched.current = { calle: false, colonia: false }; auto.current = null;
    const unlock = lockScroll();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { unlock(); window.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Cuando el usuario mueve el pin (toque, arrastre, GPS o búsqueda) se rellena la dirección.
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function fillFrom(point, opts = {}) {
    const mine = ++seq.current;
    clearTimeout(timer.current);
    setFilling(true);
    timer.current = setTimeout(async () => {
      const r = await reverseGeocode(point.lat, point.lng);
      if (mine !== seq.current) return;
      setFilling(false);
      if (!r) return;
      auto.current = r;
      setF((prev) => ({
        ...prev,
        direccion: opts.skipCalle || (touched.current.calle && prev.direccion.trim()) ? prev.direccion : (r.calleNum || prev.direccion),
        colonia: touched.current.colonia && prev.colonia.trim() ? prev.colonia : (r.colonia || prev.colonia),
        cp: prev.cp && touched.current.colonia ? prev.cp : (r.cp || prev.cp),
      }));
    }, 500);
  }

  if (!open) return null;

  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const movePin = (point) => { setMsg(''); setF((p) => ({ ...p, point })); fillFrom(point); };
  const tipo = tipoLugar(f.tipo);
  const outside = f.point && !insideCity(f.point);

  async function useGps() {
    setBusy('gps'); setMsg('');
    try { const p = await getBrowserLocation(); touched.current = { calle: false, colonia: false }; movePin({ lat: p.lat, lng: p.lng }); }
    catch (e) { setMsg(geoError(e)); } finally { setBusy(''); }
  }
  async function doSearch(e) {
    e?.preventDefault();
    if (search.trim().length < 3) return setMsg('Escribe al menos 3 letras: una calle, avenida, colonia o lugar.');
    setBusy('search'); setMsg(''); setResults(null);
    try { setResults(await searchPlaces(search)); }
    catch (ex) { setResults([]); setMsg(geoError(ex)); } finally { setBusy(''); }
  }

  // Cada resultado rellena solo lo que es: una colonia va en Colonia, una calle en Calle, etc.
  function pick(r) {
    setResults(null); setMsg('');
    const t = touched.current;
    const hotel = r.lugarTipo && r.lugarTipo !== 'apartment' ? 'hotel' : r.lugarTipo === 'apartment' ? 'departamento' : '';
    setF((p) => ({
      ...p,
      point: { lat: r.lat, lng: r.lng },
      direccion: r.kind === 'colonia' || r.kind === 'zona' ? (t.calle ? p.direccion : '') : (r.calleNum || (t.calle ? p.direccion : '')),
      colonia: r.colonia || (r.kind === 'zona' || t.colonia ? p.colonia : ''),
      cp: r.kind === 'zona' ? p.cp : (r.cp || ''),
      tipo: hotel || p.tipo,
      detalle: hotel === 'hotel' && r.name && !p.detalle ? r.name : p.detalle,
      referencias: r.kind === 'lugar' && !hotel && r.name && !p.referencias ? `En ${r.name}` : p.referencias,
    }));
    if (r.kind === 'colonia') setMsg(`Colonia ${r.colonia}. Ahora toca el mapa donde está tu casa para marcar el pin y la calle.`);
    else if (r.kind === 'calle') setMsg('Calle encontrada. Agrega el número y mueve el pin hasta tu puerta.');
    else if (r.kind === 'zona') setMsg('Acércate en el mapa y toca el punto exacto.');
    // Si el resultado no trae colonia, se busca solo la colonia del punto (sin tocar la calle).
    if (!r.colonia && r.kind !== 'zona') fillFrom({ lat: r.lat, lng: r.lng }, { skipCalle: true });
  }

  const problem =
    !f.point ? 'Toca el mapa o arrastra el pin para marcar dónde estás.'
    : outside ? `Por ahora solo entregamos en ${CITY.name}. Mueve el pin dentro de la ciudad.`
    : f.direccion.trim().length < 3 ? 'Escribe la calle y el número.'
    : f.colonia.trim().length < 2 ? 'Escribe la colonia.'
    : tipo?.obligatorio && !f.detalle.trim() ? `Agrega: ${tipo.detalle.toLowerCase()}.`
    : '';

  async function save() {
    if (problem) return setMsg(problem);
    setBusy('save'); setMsg('');
    try {
      await onSave({ direccion: f.direccion, dirColonia: f.colonia, dirCP: f.cp, lat: f.point.lat, lng: f.point.lng, dirTipo: f.tipo, dirDetalle: f.detalle, dirReferencias: f.referencias });
    } catch {
      setMsg('No se pudo guardar la dirección. Revisa tu conexión e inténtalo de nuevo.');
      setBusy('');
    }
  }

  const btn = 'rounded-2xl border-2 border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-brand-charcoal transition hover:border-brand-coral/60 disabled:opacity-60';

  return (
    <div className="mv-root fixed inset-0 z-[120] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Dirección de entrega" className="flex max-h-[96vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]">
        <header className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-brand-charcoal">¿Dónde te lo entregamos?</h2>
            <p className="mt-0.5 text-sm text-gray-500">Marca el punto en el mapa y completamos la dirección por ti.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gray-100 text-xl font-bold text-gray-500 transition hover:bg-gray-200">×</button>
        </header>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          {/* Buscar / GPS */}
          <div>
            <form onSubmit={doSearch} className="flex flex-wrap gap-2">
              <input value={search} onChange={(e) => { setSearch(e.target.value); setResults(null); }} placeholder="Busca una calle, avenida, colonia o lugar" aria-label="Buscar dirección" className={`${INPUT} min-w-0 flex-1 basis-56`} />
              <button type="submit" className={btn} disabled={!!busy}>{busy === 'search' ? 'Buscando…' : '🔎 Buscar'}</button>
              <button type="button" className={btn} onClick={useGps} disabled={!!busy}>{busy === 'gps' ? 'Ubicando…' : '📍 Mi ubicación'}</button>
            </form>
            {results && results.length > 0 && (
              <ul className="mt-2 divide-y divide-gray-100 overflow-hidden rounded-2xl border-2 border-gray-200 bg-white" aria-label="Resultados de la búsqueda">
                {results.map((r, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => pick(r)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-brand-coralLight">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gray-100 text-lg" aria-hidden="true">{KIND[r.kind]?.icon || '📍'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-brand-charcoal">{r.label}</span>
                        <span className="block truncate text-xs text-gray-500">{r.secondary}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-extrabold text-gray-600">{KIND[r.kind]?.label || 'Lugar'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Mapa */}
          <PinMap value={f.point} onChange={movePin} defaultBase="satelite" className="h-[320px] sm:h-[400px]" />
          <p className="-mt-2 text-xs font-semibold text-gray-500">Toca el mapa para poner el pin, o arrástralo hasta tu puerta. Con “Satélite” ves las casas y los techos.</p>

          {/* Dirección autocompletada */}
          <div className="space-y-3 rounded-2xl bg-gray-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Tu dirección {filling && <span className="ml-1 normal-case tracking-normal text-brand-coral">· buscando…</span>}</span>
              {auto.current && (
                <button type="button" onClick={() => { touched.current = { calle: false, colonia: false }; setF((p) => ({ ...p, direccion: auto.current.calleNum || p.direccion, colonia: auto.current.colonia || p.colonia, cp: auto.current.cp || p.cp })); }} className="text-xs font-bold text-brand-coral underline">↻ Rellenar desde el pin</button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_110px]">
              <div>
                <label className={LABEL} htmlFor="addr-text">Calle y número</label>
                <input id="addr-text" maxLength={120} value={f.direccion} onChange={(e) => { touched.current = { ...touched.current, calle: e.target.value.trim() !== '' }; set('direccion')(e.target.value); }} placeholder="Se rellena con el pin" className={INPUT} />
              </div>
              <div>
                <label className={LABEL} htmlFor="addr-col">Colonia</label>
                <input id="addr-col" maxLength={80} value={f.colonia} onChange={(e) => { touched.current = { ...touched.current, colonia: e.target.value.trim() !== '' }; set('colonia')(e.target.value); }} placeholder="Ej. Centro" className={INPUT} />
              </div>
              <div>
                <label className={LABEL} htmlFor="addr-cp">C.P.</label>
                <input id="addr-cp" inputMode="numeric" maxLength={5} value={f.cp} onChange={(e) => set('cp')(e.target.value.replace(/\D/g, '').slice(0, 5))} placeholder="39000" className={INPUT} />
              </div>
            </div>
            {f.point && !f.colonia.trim() && !filling && <p className="text-xs font-semibold text-amber-700">El mapa no encontró la colonia de este punto. Escríbela para que el repartidor llegue bien.</p>}
          </div>

          {/* Tipo de lugar */}
          <div>
            <span className={LABEL}>¿Qué tipo de lugar es?</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Tipo de lugar">
              {TIPOS_LUGAR.map((t) => (
                <button key={t.id} type="button" aria-pressed={f.tipo === t.id} onClick={() => set('tipo')(t.id)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-xs font-extrabold transition ${f.tipo === t.id ? 'border-brand-coral bg-brand-coralLight text-brand-coral' : 'border-gray-200 bg-white text-gray-600 hover:border-brand-coral/50'}`}>
                  <span className="text-2xl" aria-hidden="true">{t.icon}</span>{t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL} htmlFor="addr-det">{tipo?.detalle || 'Detalles'}{tipo?.obligatorio ? ' *' : ' (opcional)'}</label>
              <input id="addr-det" maxLength={120} value={f.detalle} onChange={(e) => set('detalle')(e.target.value)} placeholder={tipo?.ejemplo} className={INPUT} />
            </div>
            <div>
              <label className={LABEL} htmlFor="addr-ref">Referencias para el repartidor (opcional)</label>
              <input id="addr-ref" maxLength={200} value={f.referencias} onChange={(e) => set('referencias')(e.target.value)} placeholder="Entre qué calles, qué hay cerca…" className={INPUT} />
            </div>
          </div>

          {outside && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">Ese punto está fuera de {CITY.name}. Por ahora solo entregamos dentro de la ciudad.</p>}
          {msg && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{msg}</p>}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/80 px-6 py-4">
          <p className="min-w-0 flex-1 truncate text-sm text-gray-500">{problem || 'Todo listo para guardar.'}</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-2xl px-5 py-3 text-sm font-bold text-gray-600 transition hover:bg-gray-200">Cancelar</button>
            <button type="button" onClick={save} disabled={busy === 'save' || !!problem}
              className="rounded-2xl bg-brand-coral px-6 py-3 font-display text-sm font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(255,90,54,0.5)] transition hover:bg-brand-coralDark active:scale-[0.98] disabled:opacity-50 disabled:shadow-none">
              {busy === 'save' ? 'Guardando…' : 'Guardar dirección'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}