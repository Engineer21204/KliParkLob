import React, { useState, useEffect, useRef } from 'react';
import { useNow, fmtHour } from './OrdersBoard';
import { StoreMap, RouteMap } from './StoreMap';
import { hasMaps, fmtKm, hasCoords, distanceKm, directionsLink } from './geo';
import { Utensils, Coffee, CakeSlice, Grid2X2, Search, MapPin, ArrowRight, Bike, Store, ShoppingBag, User, Package } from './Icons';

// Bloqueo del scroll con contador: varias ventanas abiertas a la vez no se pisan al cerrarse
let scrollLocks = 0;
export function lockScroll() {
  scrollLocks += 1;
  document.body.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    scrollLocks = Math.max(0, scrollLocks - 1);
    if (scrollLocks === 0) document.body.style.overflow = '';
  };
}

const money2 = v => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(v);
const money = v => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(v);

const DAYS = [['lunes', 'Lunes'], ['martes', 'Martes'], ['miercoles', 'Miércoles'], ['jueves', 'Jueves'], ['viernes', 'Viernes'], ['sabado', 'Sábado'], ['domingo', 'Domingo']];

const CATEGORIES = [
  ['Todo', Grid2X2],
  ['Comida', Utensils],
  ['Bebidas', Coffee],
  ['Postres', CakeSlice],
];

/* ---------- Categorías (tarjetas de colores) ---------- */
const CAT_STYLE = {
  Todo: { bg: 'bg-[#000000]', text: 'text-white' },
  Comida: { bg: 'bg-[#AC1A08]', text: 'text-white' },
  Bebidas: { bg: 'bg-[#A73E14]', text: 'text-white' },
  Postres: { bg: 'bg-[#F88601]', text: 'text-white' },
};
export function CategoryBar({ category, onCategory, onlyOpen = false, onToggleOpen, counts = {} }) {
  return (
    <section aria-label="Categorías" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold text-brand-charcoal">Categorías <span className="font-semibold text-brand-charcoal/60">populares</span></h2>
        {onToggleOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            aria-pressed={onlyOpen}
            className={`flex shrink-0 items-center gap-2 rounded-full border-2 px-4 py-2 text-xs font-extrabold transition active:scale-95 ${
              onlyOpen ? 'border-brand-night bg-brand-night text-white' : 'border-brand-night/80 bg-white/50 text-brand-night hover:bg-white'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${onlyOpen ? 'bg-brand-mint' : 'bg-brand-night/40'}`} />
            <span>Abierto ahora</span>
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {CATEGORIES.map(([label, Icon]) => {
          const active = category === label;
          const st = CAT_STYLE[label] || CAT_STYLE.Todo;
          const n = counts[label];
          return (
            <button
              key={label}
              type="button"
              onClick={() => onCategory(label)}
              aria-pressed={active}
              className={`group relative h-20 overflow-hidden rounded-2xl p-3 text-left shadow-card transition active:scale-[0.97] sm:h-[88px] ${st.bg} ${st.text} ${active ? 'ring-4 ring-brand-night ring-offset-2 ring-offset-brand-mustard' : 'hover:-translate-y-0.5'}`}
            >
              <Icon aria-hidden="true" className="absolute -bottom-2 -right-2 h-16 w-16 opacity-25 transition group-hover:scale-110 group-hover:rotate-6" />
              {n != null && (
                <span className="absolute right-2.5 top-2.5 text-right leading-none">
                  <span className="block font-display text-lg font-extrabold">{n}</span>
                  <span className="block text-[9px] font-bold uppercase tracking-wide opacity-70">locales</span>
                </span>
              )}
              <span className="absolute bottom-2.5 left-3 font-display text-base font-extrabold tracking-tight sm:text-lg">{label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Tarjeta de local (horizontal: foto a la izquierda; nombre, datos y acciones a la derecha) ---------- */
function Spec({ icon: SpecIcon, label, value }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <SpecIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-gray-400" />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[10px] font-medium text-gray-400">{label}</p>
        <p className="truncate text-xs font-extrabold text-brand-charcoal">{value}</p>
      </div>
    </div>
  );
}

export function StoreCard({ store, onOpen, highlight = false }) {
  const Icon = store.Icon || Store;
  const stop = e => e.stopPropagation();
  return (
    <article
      onClick={() => onOpen(store.id)}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onOpen(store.id)}
      tabIndex={0}
      role="button"
      className="group grid min-h-[200px] cursor-pointer grid-cols-[36%_1fr] overflow-hidden rounded-xl bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_40px_-12px_rgba(20,20,22,0.45)] focus-visible:outline-2 focus-visible:outline-brand-night sm:grid-cols-[40%_1fr]"
    >
      {/* Foto */}
      <div className="relative bg-gray-100">
        {store.image
          ? <img src={store.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          : <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-brand-coral to-orange-400 text-white/90"><Icon aria-hidden="true" className="h-12 w-12" /></div>}
        {highlight && <span className="absolute bottom-2.5 left-2.5 grid h-7 w-7 place-items-center rounded-full bg-white text-xs text-brand-coral shadow" title="Favorito">★</span>}
      </div>

      {/* Datos */}
      <div className="relative flex min-w-0 flex-col gap-3 p-4 sm:p-5">
        <span className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${store.open ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${store.open ? 'bg-emerald-500' : 'bg-gray-400'}`} />{store.open ? 'Abierto' : 'Cerrado'}
            </span>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 pr-20">
            <h3 className="truncate font-display text-lg font-extrabold leading-tight text-brand-charcoal">{store.name}</h3>
            <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-gray-500">{store.description || store.categoryLabel}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
          {store.dist != null && <Spec icon={MapPin} label="Distancia" value={fmtKm(store.dist)} />}
          {store.time && <Spec icon={Bike} label="Entrega" value={store.time} />}
          <Spec icon={Store} label="Tipo" value={store.categoryLabel} />
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          {hasCoords(store)
            ? <a href={directionsLink(store)} target="_blank" rel="noreferrer" onClick={stop} className="text-xs font-extrabold text-brand-charcoal underline-offset-4 hover:underline">Cómo llegar</a>
            : <span />}
          <span className="rounded-lg bg-brand-coral px-4 py-2 font-display text-xs font-extrabold text-white shadow-[0_8px_18px_-8px_rgba(255,90,54,0.8)] transition group-hover:bg-brand-coralDark">Ver menú</span>
        </div>
      </div>
    </article>
  );
}

/* ---------- Carrusel de platillos (cinta curva en 3D con cristal; avanza sola) ---------- */
const CARD_H = 350;
const GAP = 26;                           // espacio entre tarjetas (px). Más número = más separadas
const SCALES = [0.72, 0.8, 0.9, 1, 1];   // tamaño según la distancia al centro: las orillas son más grandes
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function DishCard({ d, onOpen, style, className = '', compact = false }) {
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(d.storeId)}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onOpen(d.storeId)}
      style={style}
      className={`group cursor-pointer overflow-hidden rounded-xl bg-brand-charcoal text-white shadow-card ${className}`}
    >
      {d.image
        ? <img src={d.image} alt={d.name} loading="lazy" draggable="false" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        : <div className="absolute inset-0 bg-gradient-to-br from-brand-coral to-orange-400" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/15" />
      {!d.open && <span className="absolute left-2.5 top-2.5 rounded-full border border-white/30 bg-black/45 px-2.5 py-0.5 text-[10px] font-extrabold backdrop-blur-md">Cerrado</span>}

      {/* Panel de cristal con el platillo */}
      <div className="absolute inset-x-2 bottom-2 rounded-lg border border-white/40 bg-white/20 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.3)] backdrop-blur-xl">
        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-white/85">{d.storeName}</p>
        <h3 className="mt-0.5 truncate font-display text-base font-extrabold leading-tight drop-shadow">{d.name}</h3>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="font-display text-base font-extrabold">{money2(d.price)}</span>
          <span className={`inline-flex items-center justify-center rounded-full bg-brand-coral text-white shadow-[0_8px_18px_-6px_rgba(255,90,54,0.7)] transition group-hover:bg-brand-coralDark ${compact ? 'h-8 w-8' : 'gap-1.5 px-3.5 py-1.5 font-display text-xs font-bold'}`}>
            {!compact && 'Pedir'} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

function DishCarousel({ dishes, onOpen }) {
  const box = useRef(null);
  const [W, setW] = useState(1100);
  const [pos, setPos] = useState(0);
  const [paused, setPaused] = useState(false);
  const flat = dishes.length < 3;          // con 1 o 2 platillos no hay cinta: solo se muestran las tarjetas

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    setW(el.clientWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Para que la cinta siempre tenga tarjetas a ambos lados, la lista se repite hasta tener al menos 9.
  const ring = [];
  if (!flat) { let k = 0; while (ring.length < 9) { ring.push({ ...dishes[k % dishes.length], key: `${dishes[k % dishes.length].id}-${k}` }); k++; } }
  const N = ring.length;

  useEffect(() => {
    if (flat || paused || reducedMotion()) return;
    const t = setInterval(() => setPos(p => p + 1), 2500);
    return () => clearInterval(t);
  }, [flat, paused]);

  // Posición horizontal acumulada de cada nivel (0 = centro, 1, 2, 3, 4…), según el ancho de cada tarjeta.
  const base = Math.max(140, Math.min(196, W / 6.4));
  const widthAt = k => base * SCALES[Math.min(k, SCALES.length - 1)];
  const xs = [0];
  for (let k = 1; k <= 5; k++) xs[k] = xs[k - 1] + (widthAt(k - 1) + widthAt(k)) / 2 + GAP;

  const arrow = 'absolute top-1/2 z-[200] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/70 text-xl font-bold text-brand-charcoal shadow-lg backdrop-blur-md transition hover:bg-white';

  return (
    <div
      className="relative rounded-2xl border border-white/60 bg-white/35 p-3 shadow-card backdrop-blur-xl lg:col-span-12"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="rounded-full border border-white/60 bg-white/50 px-3 py-1 text-xs font-extrabold text-brand-charcoal backdrop-blur">🔥 Platillos destacados</span>
      </div>

      {flat ? (
        <div className="flex justify-center gap-4 py-2">
          {dishes.map(d => <DishCard key={d.id} d={d} onOpen={onOpen} className="relative w-[78%] max-w-[300px]" style={{ height: CARD_H }} />)}
        </div>
      ) : (
        <>
          <div ref={box} className="relative overflow-hidden" style={{ height: CARD_H + 24, perspective: 1100 }}>
            {ring.map((d, i) => {
              let o = (((i - pos) % N) + N) % N;
              if (o > N / 2) o -= N;                       // distancia con signo al centro: …-2, -1, 0, 1, 2…
              const k = Math.abs(o), s = Math.sign(o);
              const hidden = k > 4;
              const scale = SCALES[Math.min(k, SCALES.length - 1)];
              const x = s * xs[Math.min(k, 5)];
              const rot = s * -Math.min(k, 3) * 9;         // las orillas giran hacia el centro
              return (
                <DishCard
                  key={d.key}
                  d={d}
                  onOpen={onOpen}
                  compact={k < 2}
                  className="absolute left-1/2 top-3 transition-[transform,opacity] duration-700 ease-out will-change-transform"
                  style={{
                    width: base,
                    height: CARD_H,
                    zIndex: 10 + k,
                    opacity: hidden ? 0 : 1,
                    pointerEvents: hidden ? 'none' : 'auto',
                    transform: `translateX(calc(-50% + ${x}px)) rotateY(${rot}deg) scale(${scale})`,
                  }}
                />
              );
            })}
          </div>
          <button type="button" aria-label="Anterior" onClick={() => setPos(p => p - 1)} className={`${arrow} left-2`}>‹</button>
          <button type="button" aria-label="Siguiente" onClick={() => setPos(p => p + 1)} className={`${arrow} right-2`}>›</button>
        </>
      )}
    </div>
  );
}

/* ---------- Banners ---------- */
function Banners({ stores, dishes = [], onOpen }) {
  const hero = stores.find(s => s.image) || stores[0];
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {dishes.length > 0 && <DishCarousel dishes={dishes} onOpen={onOpen} />}
      {dishes.length === 0 && <div
        onClick={() => hero && onOpen(hero.id)}
        className={`lg:col-span-12 relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#141416] via-[#232329] to-[#2E2522] text-white p-7 sm:p-9 flex flex-col justify-between min-h-[250px] group ${hero ? 'cursor-pointer' : ''}`}
      >
        {hero?.image && <img src={hero.image} alt="" className="absolute right-0 top-0 h-full w-full sm:w-3/5 object-cover opacity-55 group-hover:scale-105 transition duration-700" />}
        <div className="absolute inset-0 bg-gradient-to-r from-[#141416] via-[#141416]/90 to-transparent" />
        <div className="relative z-10 max-w-lg space-y-3">
          <span className="inline-flex px-3 py-1 rounded-full bg-brand-coral/20 border border-brand-coral/40 text-brand-coral text-xs font-bold">🔥 Apoya el comercio local</span>
          <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight leading-tight text-white">
            Pide directo a los <span className="text-brand-coral">negocios que te encantan</span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-300 leading-relaxed max-w-md">
            Cocinas y tiendas independientes, sin intermediarios. Paga en efectivo al recibir.
          </p>
        </div>
        {hero && (
          <div className="relative z-10 pt-5 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 bg-brand-coral group-hover:bg-brand-coralDark text-white font-display font-bold text-xs sm:text-sm px-5 py-3 rounded-2xl shadow-[0_12px_28px_-6px_rgba(255,90,54,0.5)] transition">
              Explorar {hero.name} <ArrowRight aria-hidden="true" className="w-4 h-4" />
            </span>
          </div>
        )}
      </div>}

    </div>
  );
}

/* ---------- Pantalla Explorar completa ---------- */
const RADIUS = [[0, 'Todos'], [1, '1 km'], [3, '3 km'], [5, '5 km'], [10, '10 km']];

function LocationBar({ loc, onAddress, radius, onRadius, view, onView, total, located }) {
  const ok = !!loc.pos;
  const fromAddr = loc.source === 'address';
  const btn = 'rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-extrabold text-brand-charcoal transition hover:border-brand-coral/60 disabled:opacity-60';
  const primary = '!border-brand-coral !bg-brand-coral !text-white';
  const chip = on => `rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${on ? 'bg-brand-charcoal text-white' : 'bg-white text-gray-600 hover:bg-gray-100'}`;
  return (
    <div className="space-y-3 rounded-xl border border-white/80 bg-white/70 p-4 shadow-card backdrop-blur-xl">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-coralLight text-brand-coral"><MapPin aria-hidden="true" className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1 text-sm">
          {loc.status === 'asking'
            ? <b className="text-brand-charcoal">Buscando tu ubicación…</b>
            : fromAddr
              ? <><b className="text-brand-charcoal">Locales cerca de tu dirección</b><span className="block truncate text-xs text-gray-500">{loc.addrLabel}</span></>
              : ok
                ? <><b className="text-brand-charcoal">Locales cerca de tu ubicación actual</b><span className="block text-xs text-gray-500">{located} de {total} ya marcaron su ubicación en el mapa</span></>
                : <><b className="text-brand-charcoal">Agrega tu dirección</b><span className="block text-xs text-gray-500">Marca tu casa en el mapa y te mostramos los locales más cercanos.</span></>}
          {loc.error && <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{loc.error}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${btn} ${fromAddr ? '' : primary}`} onClick={onAddress}>{fromAddr ? 'Cambiar dirección' : loc.hasAddress ? 'Editar dirección' : '📍 Agregar dirección'}</button>
          {fromAddr
            ? <button type="button" className={btn} disabled={loc.status === 'asking'} onClick={loc.useGps}>Usar mi ubicación actual</button>
            : loc.hasAddress
              ? <button type="button" className={btn} onClick={loc.useAddress}>Usar mi dirección</button>
              : <button type="button" className={btn} disabled={loc.status === 'asking'} onClick={loc.request}>{ok ? 'Actualizar ubicación' : 'Usar mi ubicación'}</button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {ok
          ? <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Distancia máxima">
              <span className="mr-1 text-xs font-bold text-gray-500">Hasta</span>
              {RADIUS.map(([v, l]) => <button key={v} type="button" aria-pressed={radius === v} onClick={() => onRadius(v)} className={chip(radius === v)}>{l}</button>)}
            </div>
          : <span />}
        {hasMaps && (
          <div className="flex gap-1 rounded-full bg-gray-100/80 p-1" role="group" aria-label="Vista">
            {[['lista', 'Lista'], ['mapa', 'Mapa']].map(([v, l]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => onView(v)} className={chip(view === v)}>{l}</button>)}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductHit({ p, onOpen }) {
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(p.storeId)}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onOpen(p.storeId)}
      className="group flex cursor-pointer gap-3 overflow-hidden rounded-xl bg-white p-3 shadow-card transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-brand-night"
    >
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100">
        {p.image
          ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <div className="grid h-full w-full place-items-center bg-gradient-to-br from-brand-coral to-orange-400 text-white/90"><Utensils aria-hidden="true" className="h-8 w-8" /></div>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="truncate font-display text-base font-extrabold leading-tight text-brand-charcoal">{p.name}</h3>
        <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">{p.description || 'Sin descripción'}</p>
        <p className="mt-1 flex items-center gap-1.5 truncate text-[11px] font-semibold text-gray-500">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.open ? 'bg-emerald-500' : 'bg-gray-400'}`} />
          <span className="truncate">{p.storeName}{p.dist != null ? ` · ${fmtKm(p.dist)}` : ''}</span>
        </p>
        <div className="mt-auto flex items-center justify-between pt-1.5">
          <span className="font-display text-base font-extrabold text-brand-charcoal">{money(p.price)}</span>
          <span className="rounded-lg bg-brand-coral px-3 py-1.5 font-display text-[11px] font-extrabold text-white transition group-hover:bg-brand-coralDark">Pedir</span>
        </div>
      </div>
    </article>
  );
}

export function MarketHome({ stores: allStores, loading, greeting, address, query, onQuery, category, onCategory, onOpen, showSearch = true, dishes = [], productHits = [], userLoc, onAddress }) {
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [radius, setRadius] = useState(0);
  const [view, setView] = useState('lista');
  const loc = userLoc || { pos: null, status: 'idle', error: '', request: () => {}, fromAddress: () => {} };
  const near = !!loc.pos;
  let stores = onlyOpen ? allStores.filter(s => s.open) : allStores;
  if (near && radius > 0) stores = stores.filter(s => s.dist != null && s.dist <= radius);
  if (near) stores = [...stores].sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9));
  const mapView = view === 'mapa' && hasMaps;
  const filtering = category !== 'Todo' || query.trim() !== '' || onlyOpen || (near && radius > 0);
  const featured = stores.filter(s => s.featured).length ? stores.filter(s => s.featured) : stores.slice(0, 3);

  return (
    <div className="space-y-10">
      {/* Saludo + buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-brand-charcoal">{greeting}</h2>
          {onAddress
            ? <button type="button" onClick={onAddress} className="mt-1 flex max-w-full items-center gap-1.5 text-left text-sm font-medium text-brand-charcoal/75 transition hover:text-brand-coral">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-coral" /><span className="truncate underline decoration-dotted underline-offset-4">{address}</span>
              </button>
            : <p className="flex items-center gap-1.5 mt-1 text-sm font-medium text-brand-charcoal/75">
                <MapPin aria-hidden="true" className="w-4 h-4 text-brand-coral" />{address}
              </p>}
        </div>
        {showSearch && <label className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            aria-label="Buscar negocios o comida"
            value={query}
            onChange={e => onQuery(e.target.value)}
            placeholder="Busca un negocio o un platillo"
            className="w-full bg-white text-sm font-medium pl-11 pr-4 py-3 rounded-2xl border border-gray-200 focus:border-brand-coral/50 focus:ring-4 focus:ring-brand-coral/10 focus:outline-none transition"
          />
        </label>}
      </div>

      {userLoc && <LocationBar loc={loc} onAddress={onAddress} radius={radius} onRadius={setRadius} view={view} onView={setView} total={allStores.length} located={allStores.filter(s => s.lat != null).length} />}

      {!filtering && !mapView && <Banners stores={allStores} dishes={dishes} onOpen={onOpen} />}

      <CategoryBar category={category} onCategory={onCategory} onlyOpen={onlyOpen} onToggleOpen={() => setOnlyOpen(o => !o)} counts={{ Todo: allStores.length, ...Object.fromEntries(CATEGORIES.slice(1).map(([l]) => [l, allStores.filter(s => s.categoryLabel === l).length])) }} />

      {loading && <p className="text-sm font-medium text-brand-charcoal/75">Cargando negocios…</p>}

      {query.trim() !== '' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display font-extrabold text-2xl tracking-tight text-brand-charcoal">Platillos y productos</h2>
            <p className="text-sm text-brand-charcoal/70">{productHits.length === 0 ? 'Ningún producto coincide con tu búsqueda.' : `${productHits.length} ${productHits.length === 1 ? 'resultado' : 'resultados'} para “${query.trim()}”`}</p>
          </div>
          {productHits.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {productHits.map(p => <ProductHit key={`${p.storeId}-${p.id}`} p={p} onOpen={onOpen} />)}
            </div>
          )}
        </section>
      )}

      {!filtering && !mapView && featured.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-extrabold text-2xl tracking-tight text-brand-charcoal">Favoritos locales</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-brand-coralLight text-brand-coral text-xs font-extrabold">Top locales</span>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {featured.map(s => <StoreCard key={s.id} store={s} onOpen={onOpen} highlight />)}
          </div>
        </section>
      )}

      <section className="space-y-5">
        <div className={filtering ? '' : 'border-t border-gray-200 pt-8'}>
          <h2 className="font-display font-extrabold text-2xl tracking-tight text-brand-charcoal">
            {filtering ? 'Resultados' : near ? 'Locales más cercanos a ti' : 'Todos los locales'}
          </h2>
          <p className="text-sm text-gray-500">
            {stores.length} {stores.length === 1 ? 'local disponible' : 'locales disponibles'}
          </p>
        </div>

        {!loading && stores.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center space-y-3">
            <h3 className="font-display font-extrabold text-lg text-brand-charcoal">No encontramos locales con esos filtros</h3>
            <p className="text-sm font-medium text-brand-charcoal/75">Prueba con otra búsqueda o categoría.</p>
            <button type="button" onClick={() => { onQuery(''); onCategory('Todo'); setOnlyOpen(false); setRadius(0); }} className="mt-2 bg-brand-coral text-white font-display font-bold text-xs px-5 py-2.5 rounded-xl">
              Mostrar todos
            </button>
          </div>
        ) : mapView ? (
          <StoreMap stores={stores} userPos={loc.pos} onOpen={onOpen} />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {stores.map(s => <StoreCard key={s.id} store={s} onOpen={onOpen} />)}
          </div>
        )}
      </section>
    </div>
  );
}


/* ---------- Barra superior estilo MesaLocal ---------- */
export function TopBar({ address, query, onQuery, onHome, onAddress, onOrders, onProfile, onCart, onLogout, activeOrders = 0, cartCount = 0, initials = 'CL', name = '', guest = false }) {
  return (
    <header className="mv-root sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <div className="mx-auto w-full max-w-[1800px] rounded-2xl border border-white/10 bg-brand-night shadow-[0_12px_32px_rgba(20,20,22,0.35)]">
      <div className="h-20 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 shrink-0">
          <button type="button" onClick={onHome} className="flex items-center gap-2.5 group text-left">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-coral to-orange-500 text-white flex items-center justify-center shadow-md group-hover:rotate-3 transition">
              <Store aria-hidden="true" className="w-5 h-5" />
            </span>
            <span className="flex flex-col">
              <span className="font-display font-extrabold text-xl tracking-tight leading-none text-white">Klipark<span className="text-brand-sun">Lob</span></span>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-white/50 mt-0.5">Comida local</span>
            </span>
          </button>

          <div className="hidden md:block h-7 w-px bg-white/15" />

          <button type="button" onClick={onAddress} className="hidden md:flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 transition text-left max-w-[260px]">
            <span className="w-8 h-8 rounded-xl bg-brand-sun text-brand-charcoal flex items-center justify-center shadow-sm shrink-0">
              <MapPin aria-hidden="true" className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-medium text-white/60">Entregar en</span>
              <span className="block text-xs font-bold text-white truncate">{address}</span>
            </span>
          </button>
        </div>

        <div className="flex-1 max-w-xl hidden sm:block">
          <label className="relative block group">
            <Search aria-hidden="true" className="w-4 h-4 text-gray-400 group-focus-within:text-brand-coral absolute left-4 top-1/2 -translate-y-1/2 transition" />
            <input
              aria-label="Buscar negocios o comida"
              value={query}
              onChange={e => onQuery(e.target.value)}
              placeholder="Buscar negocios, comida o bebidas..."
              className="w-full bg-white text-brand-charcoal text-sm font-medium pl-11 pr-4 py-3 rounded-2xl border border-transparent focus:border-brand-sun focus:ring-4 focus:ring-brand-sun/30 focus:outline-none transition placeholder:text-gray-400"
            />
          </label>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {!guest && (
            <button type="button" onClick={onOrders} className="hidden lg:flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-brand-sun hover:brightness-95 text-brand-charcoal text-xs font-bold transition">
              {activeOrders > 0 && <span className="w-2 h-2 rounded-full bg-brand-mint animate-ping" />}
              <Package aria-hidden="true" className="w-4 h-4" />
              <span>{activeOrders > 0 ? `${activeOrders} pedido${activeOrders > 1 ? 's' : ''} en curso` : 'Mis pedidos'}</span>
            </button>
          )}

          {!guest && (
            <button type="button" onClick={onProfile} aria-label="Mi perfil" className="flex items-center gap-2 px-3 py-2 rounded-2xl hover:bg-white/20 transition border border-white/10 bg-white/10">
              <span className="w-8 h-8 rounded-xl bg-brand-sun text-brand-charcoal font-display font-bold text-xs flex items-center justify-center">{initials}</span>
              <span className="hidden xl:inline text-xs font-bold text-white max-w-[90px] truncate">{name}</span>
            </button>
          )}

          <button type="button" onClick={onCart} className="relative flex items-center gap-2.5 bg-brand-coral hover:bg-brand-coralDark text-white px-4 py-2.5 rounded-2xl shadow-[0_12px_28px_-6px_rgba(255,90,54,0.4)] active:scale-95 transition font-display font-bold text-sm">
            <ShoppingBag aria-hidden="true" className="w-4 h-4" />
            <span className="hidden sm:inline">Carrito</span>
            <span className="bg-white text-brand-coral text-xs font-extrabold px-2 py-0.5 rounded-xl min-w-[24px] text-center">{cartCount}</span>
          </button>

          <button type="button" onClick={onLogout} className="hidden sm:block text-xs font-semibold text-white/70 hover:text-brand-sun underline underline-offset-2">
            {guest ? 'Salir' : 'Cerrar sesión'}
          </button>
        </div>
      </div>

      <div className="sm:hidden px-4 pb-3">
        <label className="relative block">
          <Search aria-hidden="true" className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input aria-label="Buscar negocios o comida" value={query} onChange={e => onQuery(e.target.value)} placeholder="Buscar negocio o comida..." className="w-full bg-white text-brand-charcoal text-xs font-medium pl-10 pr-4 py-2.5 rounded-xl focus:outline-none border border-transparent focus:border-brand-sun" />
        </label>
      </div>
      </div>
    </header>
  );
}


/* ---------- Ventana grande con el menú del local (estilo MesaLocal) ---------- */
export function StoreModal({ store, products, loading, cartItems = [], cartCount = 0, cartTotal = 0, canOrder = true, notice = '', onAdd, onChange, onClose, onCart }) {
  const [section, setSection] = useState('Todos');
  const [slide, setSlide] = useState(0);
  const [configuring, setConfiguring] = useState(null);
  const gallery = [...new Set([store.image, ...products.map(p => p.imagen)].filter(Boolean))].slice(0, 5);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (gallery.length < 2) return;
    const t = setInterval(() => setSlide(s => s + 1), 3500);
    return () => clearInterval(t);
  }, [gallery.length]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => { document.removeEventListener('keydown', onKey); unlock(); };
  }, []);

  const Icon = store.Icon || Store;
  const sections = [...new Set(products.map(p => p.seccion || p.categoria).filter(Boolean))];
  const shown = section === 'Todos' ? products : products.filter(p => (p.seccion || p.categoria) === section);
  const qtyOf = id => cartItems.filter(i => i.id === id).reduce((s, i) => s + i.quantity, 0);
  const initials = (store.name || '?').slice(0, 2).toUpperCase();
  const todayId = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'][new Date().getDay()];

  return (
    <div className="mv-root fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 lg:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={store.name}
        onClick={e => e.stopPropagation()}
        className="relative flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[90vh] sm:rounded-lg"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-xl leading-none text-brand-charcoal shadow-lg transition hover:scale-105 hover:bg-white"
        >
          ✕
        </button>

        <div className="flex-1 overflow-y-auto [scrollbar-width:none]">
          {/* ---------- Banner (estilo cafetería: foto grande, título ancho y letra cursiva) ---------- */}
          <div className="relative h-72 shrink-0 bg-drk-brown sm:h-[26rem]">
            {gallery.length
              ? gallery.map((src, k) => (
                  <img key={src} src={src} alt="" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${k === slide % gallery.length ? 'opacity-100' : 'opacity-0'}`} />
                ))
              : <div className="grid h-full w-full place-items-center bg-drk-tan text-white/80"><Icon aria-hidden="true" className="h-16 w-16" /></div>}
            <div className="absolute inset-0 bg-gradient-to-t from-drk-ink/80 via-drk-ink/25 to-drk-ink/10" />

            {gallery.length > 1 && (
              <div className="absolute left-6 top-5 z-10 flex gap-1.5">
                {gallery.map((_, k) => <span key={k} className={`h-1.5 rounded-full bg-white transition-all ${k === slide % gallery.length ? 'w-6' : 'w-1.5 opacity-50'}`} />)}
              </div>
            )}

            <div className="absolute inset-x-6 bottom-6 text-white sm:inset-x-10 sm:bottom-9">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white font-display text-sm font-extrabold text-drk-brown shadow-lg">
                  {store.logo ? <img src={store.logo} alt="" className="h-full w-full object-cover" /> : initials}
                </div>
                <span className={`rounded-full px-3 py-1 text-[11px] font-bold text-white ${store.open ? 'bg-brand-mint' : 'bg-brand-coral'}`}>
                  {store.open ? 'Abierto' : 'Cerrado temporalmente'}
                </span>
                {store.schedule && <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold backdrop-blur">{store.schedule}</span>}
                <span className="rounded-full bg-drk-tan px-3 py-1 text-[11px] font-bold">{store.categoryLabel}{store.time ? ` · ${store.time}` : ''}</span>
              </div>
              <h2 className="font-wide text-4xl font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.35)] sm:text-6xl">{store.name}</h2>
              <p className="mt-1 text-right font-script text-2xl italic text-white/95 sm:text-4xl">Bienvenido</p>
              {store.description && <p className="mt-1 line-clamp-1 max-w-xl text-xs text-white/80 sm:text-sm">{store.description}</p>}
            </div>
          </div>

          {/* ---------- Cuerpo: menú + información ---------- */}
          <div className="grid items-start gap-8 bg-white p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section>
              <div className="mb-6 flex items-end justify-between gap-3">
                <div className="leading-none">
                  <h3 className="font-wide text-4xl font-black tracking-tight text-drk-brown sm:text-5xl">Menú</h3>
                  <p className="ml-12 -mt-1 font-script text-2xl italic text-drk-ink sm:ml-16 sm:text-3xl">{(store.categoryLabel || 'local').toLowerCase()}</p>
                </div>
                <p className="pb-1 text-xs font-bold text-drk-ink">{loading ? 'Cargando…' : `${products.length} producto${products.length === 1 ? '' : 's'}`}</p>
              </div>

              {sections.length > 1 && (
                <div className="mb-6 flex items-center gap-2 overflow-x-auto [scrollbar-width:none]">
                  {['Todos', ...sections].map(sec => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSection(sec)}
                      aria-pressed={section === sec}
                      className={`shrink-0 rounded-full px-5 py-2 text-xs font-extrabold text-white transition active:scale-95 ${
                        section === sec ? 'bg-drk-brown' : 'bg-drk-tan hover:brightness-95'
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                {!loading && shown.length === 0 && (
                  <div className="col-span-full rounded-md border border-dashed border-drk-tan bg-drk-beige/50 p-8 text-center text-sm text-drk-ink">Este local aún no tiene productos.</div>
                )}

                {shown.map(p => {
                  const qty = qtyOf(p.id);
                  const blocked = !canOrder || p.soldOut;
                  const hasOpts = Array.isArray(p.opciones) && p.opciones.length > 0;
                  return (
                    <div key={p.id} className="flex flex-col rounded-md bg-[#DDBB9C] p-2.5 text-black shadow-card transition hover:-translate-y-0.5">
                      <div className="relative aspect-square w-full overflow-hidden rounded-sm bg-white">
                        {p.imagen
                          ? <img src={p.imagen} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                          : <div className="grid h-full w-full place-items-center text-drk-tan"><Icon aria-hidden="true" className="h-10 w-10" /></div>}
                        {p.soldOut && <span className="absolute inset-0 grid place-items-center bg-drk-ink/60 text-xs font-extrabold uppercase tracking-wider text-white">Agotado</span>}
                        {p.low && !p.soldOut && <span className="absolute left-1.5 top-1.5 rounded-full bg-brand-coral px-2 py-0.5 text-[10px] font-bold text-white">¡Quedan {p.stock}!</span>}
                      </div>

                      <div className="flex flex-1 flex-col px-1 pb-0.5 pt-2.5">
                        <h4 className="font-display text-sm font-extrabold leading-tight text-black">{p.name}</h4>
                        {p.description && <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-black/80">{p.description}</p>}
                        {hasOpts && <span className="mt-1 w-fit rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold text-black">Personalizable{qty > 0 ? ` · ${qty} en tu pedido` : ''}</span>}

                        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                          <span className="font-display text-base font-extrabold text-black">{money2(p.price)}</span>
                          {!p.soldOut && (qty === 0 || hasOpts) && (
                            <button
                              type="button"
                              onClick={() => hasOpts ? setConfiguring(p) : onAdd(p)}
                              disabled={blocked}
                              aria-label={`Agregar ${p.name}`}
                              className="rounded-full bg-drk-tan px-3.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-drk-brown active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Agregar
                            </button>
                          )}
                          {!p.soldOut && qty > 0 && !hasOpts && (
                            <div className="flex items-center gap-1 rounded-full bg-drk-brown px-1.5 py-1 text-white">
                              <button type="button" onClick={() => onChange(p.id, -1)} aria-label={`Quitar ${p.name}`} className="flex h-6 w-6 items-center justify-center text-base font-bold hover:text-drk-pink">−</button>
                              <span className="min-w-[1ch] text-xs font-extrabold">{qty}</span>
                              <button type="button" onClick={() => onAdd(p)} aria-label={`Agregar otro ${p.name}`} className="flex h-6 w-6 items-center justify-center text-base font-bold hover:text-drk-pink">+</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <aside className="space-y-5 rounded-md bg-drk-pink p-5 text-drk-brown shadow-card lg:sticky lg:top-0">
              <div>
                <h4 className="mb-3 font-wide text-sm font-black uppercase tracking-wide">Horario</h4>
                {store.horario && typeof store.horario === 'object' ? (
                  <ul className="space-y-1 text-sm">
                    {DAYS.map(([id, label]) => {
                      const d = store.horario[id];
                      const on = d?.activo && d?.apertura && d?.cierre;
                      return (
                        <li key={id} className={`flex justify-between rounded-md px-2 py-1.5 ${id === todayId ? 'bg-white shadow-sm' : ''}`}>
                          <span className={id === todayId ? 'font-extrabold text-drk-ink' : 'font-bold text-drk-ink'}>{label}</span>
                          <span className={on ? 'font-extrabold text-drk-ink' : 'font-bold text-drk-ink/80'}>{on ? `${d.apertura} - ${d.cierre}` : 'Cerrado'}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="text-sm text-drk-ink">Horario no configurado.</p>}
              </div>

              <div className="border-t border-drk-brown/15 pt-5">
                <h4 className="mb-3 font-wide text-sm font-black uppercase tracking-wide">Entrega y pago</h4>
                <ul className="space-y-3 text-sm font-medium text-drk-ink">
                  <li className="flex items-start gap-3"><Bike aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-drk-brown" /><span>Envío a domicilio por <strong className="text-drk-brown">{money(store.deliveryFee)}</strong></span></li>
                  <li className="flex items-start gap-3"><Store aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-drk-brown" /><span>Recoger en el local <strong className="text-drk-brown">sin costo</strong></span></li>
                  <li className="flex items-start gap-3"><ShoppingBag aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-drk-brown" /><span>Pago <strong className="text-drk-brown">en efectivo</strong> al recibir</span></li>
                  {store.telefono && <li className="flex items-start gap-3"><User aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-drk-brown" /><span>Teléfono: <strong className="text-drk-brown">{store.telefono}</strong></span></li>}
                </ul>
              </div>
            </aside>
          </div>
        </div>

        {notice && (
          <div role="status" className="pointer-events-none absolute bottom-24 left-1/2 z-40 max-w-[90%] -translate-x-1/2 rounded-2xl bg-brand-charcoal px-5 py-3 text-center text-xs font-semibold text-white shadow-xl">
            {notice}
          </div>
        )}

        {cartCount > 0 && (
          <div className="flex shrink-0 items-center justify-between gap-4 border-t border-drk-beige bg-white px-6 py-4">
            <div>
              <p className="text-xs font-medium text-drk-tan">Tu pedido actual</p>
              <p className="font-display text-base font-extrabold text-drk-brown">
                {cartCount} producto{cartCount > 1 ? 's' : ''} • {money2(cartTotal)} MXN
              </p>
            </div>
            <button
              type="button"
              onClick={onCart}
              className="flex items-center gap-2 rounded-full bg-drk-tan px-7 py-3 font-display text-sm font-extrabold text-white shadow-card transition hover:bg-drk-brown active:scale-95"
            >
              <span>Ir al carrito</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      {configuring && (
        <ProductOptionsModal
          product={configuring}
          onClose={() => setConfiguring(null)}
          onConfirm={cfg => { onAdd(configuring, cfg); setConfiguring(null); }}
        />
      )}
    </div>
  );
}


/* ---------- Ventana para personalizar un producto (ingredientes, extras, tamaño…) ---------- */
export function ProductOptionsModal({ product, onClose, onConfirm }) {
  const groups = (product.opciones || []).filter(g => g?.items?.length);
  const [sel, setSel] = useState(() => {
    const init = {};
    groups.forEach(g => { init[g.id] = g.tipo === 'una' && g.obligatorio ? [g.items[0].nombre] : []; });
    return init;
  });
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const toggle = (g, nombre) => setSel(prev => {
    const cur = prev[g.id] || [];
    if (g.tipo === 'una') return { ...prev, [g.id]: cur[0] === nombre && !g.obligatorio ? [] : [nombre] };
    return { ...prev, [g.id]: cur.includes(nombre) ? cur.filter(n => n !== nombre) : [...cur, nombre] };
  });

  const extraOf = g => (sel[g.id] || []).reduce((sum, n) => sum + (Number(g.items.find(i => i.nombre === n)?.extra) || 0), 0);
  const extras = groups.reduce((sum, g) => sum + extraOf(g), 0);
  const unit = (Number(product.price) || 0) + extras;
  const missing = groups.filter(g => g.obligatorio && !(sel[g.id] || []).length);

  const confirm = () => {
    if (missing.length) return;
    const detalle = groups
      .filter(g => (sel[g.id] || []).length)
      .map(g => g.quitar ? `Sin ${sel[g.id].join(', ')}` : `${g.titulo}: ${sel[g.id].join(', ')}`);
    const key = `${product.id}|${groups.map(g => [...(sel[g.id] || [])].sort().join('+')).join('|')}|${note.trim()}`;
    onConfirm({ key, price: unit, detalle, nota: note.trim(), qty });
  };

  return (
    <div className="mv-root fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={e => { e.stopPropagation(); onClose(); }}>
      <div role="dialog" aria-label={`Personalizar ${product.name}`} onClick={e => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-2xl">
        <div className="relative h-44 shrink-0 bg-brand-coralLight">
          {product.imagen
            ? <img src={product.imagen} alt={product.name} className="h-full w-full object-cover" />
            : <div className="grid h-full w-full place-items-center text-brand-coral"><Utensils className="h-14 w-14" /></div>}
          <button type="button" onClick={onClose} aria-label="Cerrar" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-700 shadow-lg">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <h3 className="font-display text-2xl font-extrabold text-brand-charcoal">{product.name}</h3>
          {product.description && <p className="mt-1 text-sm text-gray-500">{product.description}</p>}
          <p className="mt-2 font-display font-extrabold text-brand-coral">{money2(product.price)}</p>

          {groups.map(g => (
            <section key={g.id}>
              <h4 className="mb-2 mt-6 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-gray-500">
                {g.titulo}
                {g.obligatorio
                  ? <span className="rounded-full bg-brand-coralLight px-2 py-0.5 text-[10px] text-brand-coral">Obligatorio</span>
                  : <span className="text-[11px] font-semibold normal-case tracking-normal text-gray-400">Opcional</span>}
              </h4>
              <div className="space-y-2">
                {g.items.map(it => {
                  const on = (sel[g.id] || []).includes(it.nombre);
                  const extra = Number(it.extra) || 0;
                  return (
                    <button key={it.nombre} type="button" aria-pressed={on} onClick={() => toggle(g, it.nombre)}
                      className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm font-semibold transition ${on ? 'border-brand-coral bg-brand-coralLight' : 'border-gray-200 hover:border-gray-300'}`}>
                      <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center border-2 text-[13px] text-white ${g.tipo === 'una' ? 'rounded-full' : 'rounded-md'} ${on ? 'border-brand-coral bg-brand-coral' : 'border-gray-300'}`}>{on ? '✓' : ''}</span>
                      <span className="flex-1">{g.quitar ? `Sin ${it.nombre}` : it.nombre}</span>
                      <span className={`text-[13px] font-bold ${on ? 'text-brand-coral' : 'text-gray-400'}`}>{extra > 0 ? `+${money2(extra)}` : ''}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          <h4 className="mb-2 mt-6 text-xs font-extrabold uppercase tracking-wider text-gray-500">Nota para el local</h4>
          <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={140} placeholder="Ej. Salsa aparte, poco picante…" className="h-20 w-full resize-none rounded-2xl border-2 border-gray-200 p-3 text-sm outline-none focus:border-brand-coral" />
        </div>

        <div className="flex items-center gap-3 border-t border-gray-100 px-6 pb-5 pt-4">
          <div className="flex items-center rounded-full border border-gray-200">
            <button type="button" aria-label="Menos" onClick={() => setQty(q => Math.max(1, q - 1))} className="flex h-10 w-10 items-center justify-center text-xl font-bold text-gray-600">−</button>
            <span className="w-6 text-center font-extrabold">{qty}</span>
            <button type="button" aria-label="Más" onClick={() => setQty(q => q + 1)} className="flex h-10 w-10 items-center justify-center text-xl font-bold text-brand-coral">+</button>
          </div>
          <button type="button" onClick={confirm} disabled={missing.length > 0}
            className="flex-1 rounded-2xl bg-brand-coral py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-orange-500/30 transition hover:bg-brand-coralDark disabled:cursor-not-allowed disabled:opacity-50">
            {missing.length ? `Elige: ${missing[0].titulo}` : `Agregar ${money2(unit * qty)}`}
          </button>
        </div>
      </div>
    </div>
  );
}


/* ---------- Carrito lateral (panel que entra desde la derecha) ---------- */
export function CartDrawer({ open, cart, subtotal = 0, fee = 0, total = 0, pickup = false, onPickup, freeFrom = 0, sending = false, guest = false, address = '', notice = '', onChange, onClear, onConfirm, onClose, onLogin, onAddAddress }) {
  useEffect(() => {
    if (!open) return;
    const unlock = lockScroll();
    const onKey = e => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => { unlock(); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const items = cart?.items || [];
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const showBar = freeFrom > 0 && !pickup && items.length > 0;
  const missing = Math.max(0, freeFrom - subtotal);
  const pct = freeFrom > 0 ? Math.min(100, Math.round((subtotal / freeFrom) * 100)) : 0;
  const needsAddress = !pickup && !guest && !address;

  return (
    <div className={`mv-root fixed inset-0 z-[70] ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
      <aside role="dialog" aria-label="Tu pedido" className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Encabezado */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-6 py-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-coralLight text-brand-coral"><ShoppingBag className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold text-brand-charcoal">Tu pedido</h2>
              <p className="truncate text-sm text-gray-500">{cart?.storeName || 'Aún no agregas nada'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar carrito" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200">✕</button>
        </div>

        {/* Barra de envío gratis */}
        {showBar && (
          <div className="border-b border-gray-100 bg-orange-50/40 px-6 py-4">
            <div className="mb-2 flex items-center justify-between text-sm font-bold text-brand-charcoal">
              <span className="flex items-center gap-2"><Bike className="h-4 w-4 text-brand-coral" />{missing > 0 ? `¡Te faltan ${money(missing)} para envío gratis!` : '¡Tienes envío gratis!'}</span>
              <span className={missing > 0 ? 'text-brand-coral' : 'text-brand-mint'}>{pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-200">
              <div className="h-full rounded-full bg-gradient-to-r from-brand-coral to-brand-mint transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {/* Productos */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {notice && <div role="status" className="mb-4 rounded-xl bg-brand-mintLight px-4 py-2.5 text-sm font-semibold text-emerald-800">{notice}</div>}
          {!items.length ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 text-gray-400"><ShoppingBag className="h-9 w-9" /></span>
              <p className="font-display text-lg font-extrabold text-brand-charcoal">Tu carrito está vacío</p>
              <p className="max-w-[16rem] text-sm text-gray-500">Explora los negocios locales y agrega lo que se te antoje.</p>
              <button type="button" onClick={onClose} className="mt-2 rounded-2xl bg-brand-coral px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-coralDark">Explorar locales</button>
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                {items.map(item => { const lk = item.key || item.id; return (
                  <li key={lk} className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-gray-50/60 p-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-200">
                      {item.image
                        ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                        : <div className="flex h-full w-full items-center justify-center text-gray-400"><Utensils className="h-6 w-6" /></div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[15px] font-bold text-brand-charcoal">{item.name}</p>
                      {item.detalle?.length > 0 && <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-gray-500">{item.detalle.join(' · ')}</p>}
                      {item.nota && <p className="mt-0.5 line-clamp-1 text-xs italic text-gray-400">“{item.nota}”</p>}
                      <p className="mt-0.5 text-sm font-extrabold text-brand-coral">{money2(item.price * item.quantity)}</p>
                    </div>
                    <div className="flex shrink-0 items-center rounded-full border border-gray-200 bg-white">
                      <button type="button" aria-label={`Quitar una unidad de ${item.name}`} onClick={() => onChange(lk, -1)} className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-gray-600 transition hover:bg-gray-100">−</button>
                      <span className="w-6 text-center text-sm font-extrabold">{item.quantity}</span>
                      <button type="button" aria-label={`Agregar una unidad de ${item.name}`} onClick={() => onChange(lk, 1)} className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-brand-coral transition hover:bg-brand-coralLight">+</button>
                    </div>
                  </li>
                ); })}
              </ul>

              {/* Forma de entrega */}
              <h3 className="mb-3 mt-7 font-display text-sm font-extrabold uppercase tracking-wide text-gray-500">Forma de entrega</h3>
              <div className="grid grid-cols-2 gap-3">
                {[[false, 'A domicilio', Bike], [true, 'Recoger', Store]].map(([value, label, Ico]) => (
                  <button key={label} type="button" aria-pressed={pickup === value} onClick={() => onPickup(value)}
                    className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${pickup === value ? 'border-brand-coral bg-brand-coralLight text-brand-coral' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                    <Ico className="h-4 w-4" />{label}
                  </button>
                ))}
              </div>

              {!pickup && (
                <div className="mt-3 flex items-start gap-3 rounded-2xl bg-gray-50 p-3.5 text-sm">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-coral" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-brand-charcoal">Entregar en</p>
                    {address
                      ? <><p className="truncate text-gray-500">{address}</p><button type="button" onClick={onAddAddress} className="mt-0.5 text-xs font-bold text-brand-coral underline">Cambiar en el mapa</button></>
                      : <button type="button" onClick={onAddAddress} className="font-semibold text-brand-coral underline">Agrega tu dirección en el mapa</button>}
                  </div>
                </div>
              )}

              <button type="button" onClick={onClear} className="mt-5 text-sm font-semibold text-gray-400 underline transition hover:text-red-500">Vaciar carrito</button>
            </>
          )}
        </div>

        {/* Totales */}
        {items.length > 0 && (
          <div className="border-t border-gray-100 bg-white px-6 pb-6 pt-5">
            <dl className="space-y-1.5 text-sm text-gray-500">
              <div className="flex justify-between"><dt>Subtotal ({count} {count === 1 ? 'producto' : 'productos'})</dt><dd className="font-bold text-brand-charcoal">{money2(subtotal)}</dd></div>
              <div className="flex justify-between"><dt>{pickup ? 'Recoger en el local' : 'Tarifa de envío'}</dt><dd className={`font-bold ${fee === 0 ? 'text-brand-mint' : 'text-brand-charcoal'}`}>{fee === 0 ? 'Gratis' : money2(fee)}</dd></div>
            </dl>
            <div className="mt-3 flex items-end justify-between border-t border-gray-100 pt-3">
              <span className="font-display text-base font-extrabold text-brand-charcoal">Total a pagar</span>
              <span className="font-display text-3xl font-extrabold text-brand-charcoal">{money2(total)} <small className="text-xs font-bold text-gray-400">MXN</small></span>
            </div>
            <p className="mt-1 text-xs text-gray-400">Pago en efectivo al recibir.</p>
            {guest ? (
              <button type="button" onClick={onLogin} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-coral py-4 text-base font-extrabold text-white shadow-lg shadow-orange-500/30 transition hover:bg-brand-coralDark">Inicia sesión para pedir <ArrowRight className="h-5 w-5" /></button>
            ) : (
              <button type="button" onClick={needsAddress ? onAddAddress : onConfirm} disabled={sending}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-coral py-4 text-base font-extrabold text-white shadow-lg shadow-orange-500/30 transition hover:bg-brand-coralDark disabled:opacity-60">
                {sending ? 'Enviando…' : needsAddress ? 'Agregar dirección para continuar' : <>Confirmar pedido <ArrowRight className="h-5 w-5" /></>}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}



/* ---------- Seguimiento en vivo (ventana) ---------- */
const TRACK_STEPS = [
  ['Pedido confirmado', 'El local recibió tu orden al instante.'],
  ['Preparando en cocina', 'Tu pedido se está preparando con cuidado.'],
  ['En camino a tu domicilio', 'Tu pedido ya salió del local.'],
  ['Entregado', '¡A disfrutar tu comida local!'],
];
export function TrackingModal({ order, onClose }) {
  const now = useNow();
  useEffect(() => { const unlock = lockScroll(); return unlock; }, []);
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  if (!order) return null;
  const e = order.estado;
  const code = order.id.slice(0, 6).toUpperCase();
  const from = order.negocioUbicacion, to = order.ubicacion;
  const route = hasCoords(from) && hasCoords(to);
  const km = route ? distanceKm(from, to) : null;
  const left = order.listoMs ? order.listoMs - now : null;
  const travelMin = km != null ? Math.max(3, Math.round((km / 22) * 60) + 2) : null; // ~22 km/h en ciudad
  const titles = ['Esperando al local…', '¡Tu pedido se está preparando!', '¡Tu comida va en camino!', '¡Pedido entregado!', 'Pedido cancelado'];
  const chip = e === 1 ? (left != null && left > 0 ? [`LISTO EN`, `${Math.ceil(left / 60000)} min`] : ['YA CASI', 'Terminando']) : e === 2 && travelMin ? ['LLEGA EN', `~${travelMin} min`] : null;
  const detail = (i) => {
    if (i === 1 && e === 1 && left != null) return left > 0 ? `Listo a las ≈ ${fmtHour(order.listoMs)}${order.retrasoMin > 0 ? ' · hubo un pequeño retraso' : ''}.` : 'El local está terminando tu pedido.';
    if (i === 2 && e === 2 && km != null) return `El local está a ${fmtKm(km)} de tu domicilio (en línea recta).`;
    return TRACK_STEPS[i][1];
  };
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Seguimiento del pedido" className="relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[32px] bg-white shadow-2xl md:flex-row">
        {/* Mapa */}
        <div className="relative h-64 shrink-0 bg-[#F5EFE6] md:h-auto md:min-h-[560px] md:w-1/2">
          {route ? <div className="absolute inset-0"><RouteMap from={from} to={to} className="h-full w-full" /></div> : (
            <div className="absolute inset-0 grid place-items-center p-8 text-center text-sm font-semibold text-gray-500">{order.recoger ? 'Este pedido es para recoger en el local.' : 'No tenemos la ubicación del local para dibujar la ruta.'}</div>
          )}
          <div className="pointer-events-none absolute left-4 top-4 z-[500] rounded-full bg-white px-4 py-2 text-sm font-extrabold text-brand-charcoal shadow-lg">Orden #{code} • {['Pendiente', 'En preparación', 'En ruta', 'Entregado', 'Cancelado'][e]}</div>
          {chip && route && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-brand-coral px-4 py-2.5 text-white shadow-[0_12px_28px_-6px_rgba(255,90,54,0.6)] ring-4 ring-white">
              <p className="text-[10px] font-extrabold tracking-wider opacity-90">{chip[0]}</p>
              <p className="font-display text-lg font-extrabold leading-tight">🛵 {chip[1]}</p>
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[500] flex items-center justify-between gap-3 rounded-2xl bg-white/95 px-4 py-3 text-sm font-bold text-brand-charcoal shadow-lg">
            <span className="flex min-w-0 items-center gap-2"><i className="h-3 w-3 shrink-0 rounded-full bg-brand-charcoal" /><span className="truncate">{order.negocioNombre}</span></span>
            <span className="shrink-0 text-gray-400">→</span>
            <span className="flex min-w-0 items-center gap-2"><i className="h-3 w-3 shrink-0 rounded-full bg-emerald-500" /><span className="truncate">{order.recoger ? 'Recoger' : (order.direccion || 'Tu domicilio').split(',')[0]}</span></span>
          </div>
        </div>
        {/* Pasos */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 sm:p-8">
          <button type="button" onClick={onClose} aria-label="Cerrar" className="absolute right-4 top-4 z-[600] grid h-10 w-10 place-items-center rounded-full bg-gray-100 text-lg font-bold text-gray-600 hover:bg-gray-200">✕</button>
          <p className="text-xs font-extrabold uppercase tracking-wider text-brand-coral">Seguimiento en vivo</p>
          <h2 className="mt-1 pr-10 font-display text-2xl font-extrabold text-brand-charcoal sm:text-3xl">{titles[e]}</h2>
          {e === 4 ? <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{order.motivo || 'El negocio canceló este pedido.'}</p> : (
            <ol className="mt-6 space-y-0">
              {TRACK_STEPS.map(([label], i) => {
                const done = i < e || e === 3, current = i === e;
                const last = i === TRACK_STEPS.length - 1;
                return (
                  <li key={label} className="relative flex gap-4 pb-6 last:pb-0">
                    {!last && <span className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 ${i < e ? 'bg-emerald-500' : 'bg-gray-200'}`} />}
                    <span className={`z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-extrabold ${done ? 'bg-emerald-500 text-white' : current ? 'bg-brand-coral text-white ring-4 ring-brand-coral/25' : 'bg-gray-100 text-gray-400'}`}>{done ? '✓' : current ? '➤' : i + 1}</span>
                    <div className="min-w-0 pt-0.5">
                      <p className={`font-display text-base font-extrabold ${current ? 'text-brand-coral' : done ? 'text-brand-charcoal' : 'text-gray-400'}`}>{label}</p>
                      <p className={`text-sm ${done || current ? 'text-gray-500' : 'text-gray-400'}`}>{done || current ? detail(i) : TRACK_STEPS[i][1]}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="mt-auto pt-8">
            <div className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-[0_4px_20px_-6px_rgba(0,0,0,0.12)]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-charcoal text-sm font-extrabold text-white">{(order.negocioNombre || '?').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()}</span>
              <div className="min-w-0">
                <p className="truncate font-display font-extrabold text-brand-charcoal">{order.negocioNombre}</p>
                <p className="truncate text-sm text-gray-500">{order.negocioDireccion || (order.recoger ? 'Recoger en local' : 'Entrega a domicilio')} · {money2(order.total)}</p>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-gray-400">La ruta es una referencia en línea recta y el tiempo es aproximado.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Mis pedidos del cliente (seguimiento por pasos) ---------- */
const ORDER_BADGE = [
  ['Esperando aceptación', 'bg-amber-100 text-amber-800'],
  ['En preparación', 'bg-orange-100 text-orange-700'],
  ['Listo', 'bg-brand-mintLight text-emerald-700'],
  ['Entregado', 'bg-gray-100 text-gray-600'],
  ['Cancelado', 'bg-red-100 text-red-700'],
];

function OrderTracker({ order, onTrack }) {
  const now = useNow();
  const steps = ['Pedido recibido', 'En preparación', 'Listo', order.recoger ? 'Recogido' : 'Entregado'];
  const e = order.estado;
  const left = order.listoMs ? order.listoMs - now : null;
  const [badge, badgeCls] = ORDER_BADGE[e] || ORDER_BADGE[0];

  return (
    <article className="rounded-2xl border border-white/80 bg-white/85 p-6 shadow-card backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-extrabold text-brand-charcoal">Pedido #{order.id.slice(0, 6).toUpperCase()}</h3>
          <p className="mt-0.5 truncate text-sm text-gray-500">{order.negocioNombre} · {order.recoger ? 'Recoger en local' : 'Entrega a domicilio'}</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${badgeCls}`}>{badge}</span>
      </div>

      {/* Aviso principal según el estado real */}
      {e === 0 && order.prepMinEst > 0 && <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">⏱ Tiempo estimado: ~{order.prepMinEst} min desde que el negocio acepte.</p>}
      {e === 1 && order.listoMs && (
        <div className="mt-4 rounded-2xl bg-brand-coralLight px-4 py-3">
          {left > 0
            ? <p className="text-sm font-semibold text-brand-coralDark">⏱ Listo en aprox. <b className="text-base">{Math.ceil(left / 60000)} min</b> · ≈ {fmtHour(order.listoMs)}{order.retrasoMin > 0 ? ' · el negocio informó un pequeño retraso' : ''}</p>
            : <p className="text-sm font-semibold text-brand-coralDark">Ya casi: el negocio está terminando tu pedido.</p>}
        </div>
      )}
      {e === 2 && <p className="mt-4 rounded-2xl bg-brand-mintLight px-4 py-3 text-sm font-bold text-emerald-800">🎉 ¡Tu pedido está listo! {order.recoger ? 'Pasa a recogerlo.' : 'Va en camino.'}</p>}
      {e === 4 && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">Este pedido fue cancelado{order.motivo ? `: ${order.motivo}` : '.'}</p>}

      {/* Línea de pasos */}
      {e !== 4 && (
        <ol className="mt-6 grid grid-cols-4 gap-1">
          {steps.map((label, i) => {
            const done = i <= e;
            const current = i === e && e < 3;
            return (
              <li key={label} className="relative flex flex-col items-center text-center">
                {i > 0 && <span className={`absolute right-1/2 top-[15px] h-1 w-full -translate-y-1/2 rounded-full ${i <= e ? 'bg-brand-coral' : 'bg-gray-200'}`} />}
                <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-extrabold transition ${done ? 'border-brand-coral bg-brand-coral text-white' : 'border-gray-300 bg-white text-gray-400'} ${current ? 'ring-4 ring-brand-coral/25' : ''}`}>{done ? '✓' : i + 1}</span>
                <span className={`mt-2 text-[11px] font-bold leading-tight ${done ? 'text-brand-charcoal' : 'text-gray-400'}`}>{label}</span>
              </li>
            );
          })}
        </ol>
      )}

      {onTrack && e >= 1 && e <= 3 && (
        <button type="button" onClick={() => onTrack(order.id)} className="mt-5 w-full rounded-2xl bg-brand-charcoal px-4 py-3 text-sm font-bold text-white transition hover:bg-black">📍 Ver seguimiento en vivo</button>
      )}

      {/* Productos */}
      <ul className="mt-6 divide-y divide-gray-100 border-t border-gray-100">
        {order.items.map((it, i) => (
          <li key={(it.key || it.id) + i} className="flex items-start justify-between gap-4 py-3 text-sm">
            <span className="min-w-0">
              <b className="font-semibold text-brand-charcoal">{it.quantity} × {it.name}</b>
              {it.detalle?.length > 0 && <span className="mt-0.5 block text-xs text-gray-500">{it.detalle.join(' · ')}</span>}
              {it.nota && <span className="mt-0.5 block text-xs italic text-gray-400">“{it.nota}”</span>}
            </span>
            <b className="shrink-0 text-brand-charcoal">{money2(it.price * it.quantity)}</b>
          </li>
        ))}
      </ul>
      <div className="space-y-1 border-t border-gray-100 pt-3 text-sm text-gray-500">
        {typeof order.envio === 'number' && <div className="flex justify-between"><span>Envío</span><b className="text-brand-charcoal">{order.envio === 0 ? 'Gratis' : money2(order.envio)}</b></div>}
        <div className="flex items-end justify-between"><span className="font-display font-extrabold text-brand-charcoal">Total</span><span className="font-display text-2xl font-extrabold text-brand-charcoal">{money2(order.total)}</span></div>
      </div>
    </article>
  );
}

export function ClientOrders({ orders, onExplore, onTrack }) {
  // por si quedó el scroll bloqueado por una ventana anterior
  useEffect(() => { if (scrollLocks === 0) document.body.style.overflow = ''; }, []);
  const active = orders.filter(o => o.estado < 3);
  const past = orders.filter(o => o.estado >= 3);
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-brand-charcoal sm:text-4xl">Mis pedidos</h1>
      <p className="mb-8 mt-1 text-sm font-medium text-brand-charcoal/70">Cada paso, claro y a la vista.</p>

      {orders.length === 0 && (
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 bg-white/70 px-6 py-14 text-center backdrop-blur">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-coralLight text-brand-coral"><Package aria-hidden="true" className="h-8 w-8" /></span>
          <h2 className="font-display text-xl font-extrabold text-brand-charcoal">Tu primer pedido te espera</h2>
          <p className="text-sm text-gray-500">Explora los negocios locales y pide lo que se te antoje.</p>
          <button type="button" onClick={onExplore} className="mt-2 rounded-2xl bg-brand-coral px-6 py-3 text-sm font-bold text-white shadow-[0_12px_28px_-6px_rgba(255,90,54,0.45)] transition hover:bg-brand-coralDark">Explorar negocios</button>
        </div>
      )}

      {active.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 font-display text-lg font-extrabold text-brand-charcoal">En curso ({active.length})</h2>
          <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">{active.map(o => <OrderTracker key={o.id} order={o} onTrack={onTrack} />)}</div>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-lg font-extrabold text-brand-charcoal">Anteriores</h2>
          <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">{past.map(o => <OrderTracker key={o.id} order={o} onTrack={onTrack} />)}</div>
        </section>
      )}
    </div>
  );
}