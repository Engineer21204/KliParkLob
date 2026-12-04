import { useCallback, useEffect, useState } from "react";

/* ---------- Configuración ---------- */
// Clave de Google Maps (archivo .env: VITE_GOOGLE_MAPS_KEY). Sin clave no se muestran mapas.
export const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || "";
export const GOOGLE_MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID";
export const hasMaps = !!GOOGLE_KEY;

// La plataforma opera solo en Chilpancingo de los Bravo, Guerrero.
export const CITY = {
  name: "Chilpancingo",
  full: "Chilpancingo de los Bravo, Guerrero",
  center: { lat: 17.5506, lng: -99.5006 },
  // [[sur, oeste], [norte, este]]: la ciudad y sus alrededores inmediatos
  bounds: [[17.46, -99.62], [17.66, -99.38]],
};
export const DEFAULT_CENTER = CITY.center;
/** ¿El punto está dentro de la zona de Chilpancingo? */
export const insideCity = (p) => !!p && p.lat >= CITY.bounds[0][0] && p.lat <= CITY.bounds[1][0] && p.lng >= CITY.bounds[0][1] && p.lng <= CITY.bounds[1][1];
const LS_KEY = "kl_loc";


/* ---------- Distancias ---------- */
/** Distancia en km entre dos puntos {lat,lng} (fórmula de Haversine). */
export function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const R = 6371;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const hasCoords = (n) => typeof n?.lat === "number" && typeof n?.lng === "number";

/** 0.45 → "450 m" · 3.24 → "3.2 km" · 25 → "25 km" */
export function fmtKm(km) {
  if (km == null) return "";
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}


/** Enlaces que abren Google Maps (no necesitan clave). */
export const mapsLink = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const directionsLink = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;



/* ---------- Ubicación del navegador ---------- */
export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject({ code: "app/no-geolocation" });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject({ code: err.code === 1 ? "app/geo-denied" : err.code === 3 ? "app/geo-timeout" : "app/geo-unavailable" }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
}

export function geoError(e) {
  switch (e?.code) {
    case "app/geo-denied": return "No diste permiso de ubicación. Actívalo en el candado de la barra de direcciones o escribe tu dirección.";
    case "app/geo-timeout": return "Tardó demasiado en encontrar tu ubicación. Inténtalo de nuevo.";
    case "app/no-geolocation": return "Tu navegador no permite obtener la ubicación.";
    case "app/geo-service": return "El buscador de direcciones no responde ahora. Inténtalo en un momento o usa tu ubicación actual.";
    case "app/no-address": return "No encontramos esa dirección en Chilpancingo. Prueba con calle y colonia, o marca el punto en el mapa.";
    case "app/no-key": return "Falta la clave de Google Maps (VITE_GOOGLE_MAPS_KEY).";
    case "app/outside": return "Esa ubicación está fuera de Chilpancingo.";
    default: return "No pudimos obtener tu ubicación.";
  }
}

const saveLoc = (p) => { try { localStorage.setItem(LS_KEY, JSON.stringify({ lat: p.lat, lng: p.lng, t: Date.now() })); } catch { /* sin almacenamiento */ } };
const readLoc = () => {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || "null");
    if (v && typeof v.lat === "number" && typeof v.lng === "number") return { lat: v.lat, lng: v.lng };
  } catch { /* ignorar */ }
  return null;
};
export const forgetLoc = () => { try { localStorage.removeItem(LS_KEY); } catch { /* ignorar */ } };

/**
 * Ubicación del cliente.
 * status: "idle" | "asking" | "ok" | "error"
 * request(): pide el GPS del navegador · fromAddress(texto): usa una dirección
 */
export function useUserLocation() {
  const [pos, setPos] = useState(readLoc);
  const [status, setStatus] = useState(() => (readLoc() ? "ok" : "idle"));
  const [error, setError] = useState("");

  const apply = useCallback((p) => { setPos({ lat: p.lat, lng: p.lng }); saveLoc(p); setStatus("ok"); setError(""); }, []);
  const fail = useCallback((e) => { setStatus(pos ? "ok" : "error"); setError(geoError(e)); }, [pos]);

  const request = useCallback(async () => {
    setStatus("asking"); setError("");
    try { apply(await getBrowserLocation()); } catch (e) { fail(e); }
  }, [apply, fail]);

  const fromAddress = useCallback(async (text) => {
    setStatus("asking"); setError("");
    try { apply(await geocodeAddress(text)); } catch (e) { fail(e); }
  }, [apply, fail]);

  // Si el permiso ya estaba concedido, actualiza sin preguntar de nuevo.
  useEffect(() => {
    let alive = true;
    navigator.permissions?.query({ name: "geolocation" }).then((r) => {
      if (alive && r.state === "granted") request();
    }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPoint = useCallback((p) => apply(p), [apply]);

  return { pos, status, error, request, fromAddress, setPoint, clear: () => { forgetLoc(); setPos(null); setStatus("idle"); } };
}

/* ---------- Carga de Google Maps ---------- */
export const cityBoundsLiteral = () => ({ south: CITY.bounds[0][0], west: CITY.bounds[0][1], north: CITY.bounds[1][0], east: CITY.bounds[1][1] });
let gPromise = null;
let authFailed = false;
export const googleAuthFailed = () => authFailed;
if (typeof window !== "undefined") {
  // Google llama a esta función cuando rechaza la clave (restricción de sitio, API no habilitada, facturación…).
  window.gm_authFailure = () => { authFailed = true; window.dispatchEvent(new Event("kl-gm-auth")); };
}
/** Carga Google Maps una sola vez y devuelve el espacio de nombres google.maps. */
export function loadGoogle() {
  if (!GOOGLE_KEY) return Promise.reject({ code: "app/no-key" });
  if (gPromise) return gPromise;
  gPromise = new Promise((resolve, reject) => {
    const done = async () => {
      try {
        const g = window.google.maps;
        await Promise.all(["maps", "marker", "places", "geocoding"].map((l) => g.importLibrary(l)));
        resolve(g);
      } catch (e) { console.error("[Google Maps] No se pudo iniciar:", e); gPromise = null; reject(e); }
    };
    if (window.google?.maps?.importLibrary) return void done();
    const s = document.createElement("script");
    // Con loading=async la API termina de iniciar DESPUÉS de descargar el script: hay que esperar el "callback".
    window.__klGmReady = done;
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY)}&v=weekly&loading=async&language=es&region=MX&callback=__klGmReady`;
    s.async = true;
    s.onerror = () => { console.error("[Google Maps] El navegador no pudo descargar maps.googleapis.com (¿bloqueado por Brave Shields, un bloqueador de anuncios o sin internet?)"); gPromise = null; s.remove(); reject({ code: "app/geo-service" }); };
    document.head.appendChild(s);
  });
  return gPromise;
}


/* ---------- Búsqueda de direcciones (Google Geocoding + Places) ---------- */
const hasType = (types, ...t) => t.some((x) => (types || []).includes(x));
const compLong = (comps, ...t) => (comps || []).find((c) => hasType(c.types, ...t));
const cleanColonia = (t) => (t || "").replace(/^(colonia|col\.|fraccionamiento|fracc\.|barrio|unidad habitacional)\s+/i, "").trim();
const llOf = (p) => (typeof p.lat === "function" ? { lat: p.lat(), lng: p.lng() } : { lat: p.lat, lng: p.lng });

/** Normaliza los componentes de dirección de Google (geocoder usa long_name, Places usa longText). */
function readComps(raw) {
  const comps = (raw || []).map((c) => ({ name: c.long_name ?? c.longText ?? "", types: c.types || [] }));
  const pick = (...t) => compLong(comps, ...t)?.name || "";
  return {
    route: pick("route"),
    numero: pick("street_number"),
    colonia: cleanColonia(pick("sublocality_level_1", "sublocality", "neighborhood")),
    cp: pick("postal_code"),
  };
}
const okCp = (c) => (/^\d{5}$/.test(c || "") ? c : "");

/** ¿Qué es el resultado? calle, colonia, dirección exacta, lugar (hotel, tienda…) o zona (toda la ciudad). */
function kindOf(types, comps, fromPlaces) {
  if (fromPlaces) return hasType(types, "route") ? "calle" : "lugar";
  if (hasType(types, "street_address", "premise", "subpremise") || (comps.numero && comps.route)) return "direccion";
  if (hasType(types, "route")) return "calle";
  if (hasType(types, "sublocality", "sublocality_level_1", "sublocality_level_2", "neighborhood")) return "colonia";
  if (hasType(types, "locality", "administrative_area_level_1", "administrative_area_level_2", "administrative_area_level_3", "country", "postal_code")) return "zona";
  return "lugar";
}

function toResult({ types, comps, name, point, fromPlaces }) {
  const kind = kindOf(types, comps, fromPlaces);
  const road = comps.route;
  let calleNum = "";
  if (kind === "calle") calleNum = road || name;
  else if (kind === "direccion" || kind === "lugar") calleNum = road ? (comps.numero ? `${road} ${comps.numero}` : road) : "";
  const colonia = kind === "colonia" ? cleanColonia(name || comps.colonia) : comps.colonia;
  const primary = kind === "colonia" ? `Colonia ${colonia}` : kind === "lugar" ? name || calleNum : calleNum || name || colonia;
  const secondary = kind === "colonia" ? CITY.name : [kind === "lugar" && calleNum ? calleNum : "", colonia ? `Col. ${colonia}` : ""].filter(Boolean).join(" · ") || CITY.name;
  return {
    kind, name, calleNum, colonia, cp: okCp(comps.cp), lat: point.lat, lng: point.lng, label: primary, secondary,
    lugarTipo: hasType(types, "hotel", "lodging") ? "hotel" : "",
  };
}

/**
 * Busca calles, avenidas, colonias, direcciones o lugares dentro de Chilpancingo.
 * Cada resultado dice qué es (kind) y trae por separado calle+número, colonia y C.P., para rellenar cada campo donde corresponde.
 */
export async function searchPlaces(text, limit = 8) {
  const q = (text || "").trim();
  if (q.length < 3) throw { code: "app/no-address" };
  let g;
  try { g = await loadGoogle(); } catch { throw { code: "app/geo-service" }; }
  const query = /chilpancingo/i.test(q) ? q : `${q}, ${CITY.full}`;
  const bounds = cityBoundsLiteral();

  const geo = new g.Geocoder().geocode({ address: query, bounds, region: "mx", language: "es", componentRestrictions: { country: "MX" } });
  const plc = g.places.Place.searchByText({
    textQuery: query, fields: ["displayName", "location", "types", "addressComponents"], locationRestriction: bounds,
    maxResultCount: 6, language: "es", region: "mx",
  });
  const [a, b] = await Promise.allSettled([geo, plc]);
  const empty = (r) => r.status === "rejected" && /ZERO_RESULTS/i.test(String(r.reason?.code || r.reason?.message || r.reason));
  if (a.status === "rejected" && b.status === "rejected" && !(empty(a) && empty(b))) throw { code: "app/geo-service" };

  const out = [];
  const seen = new Set();
  const push = (r) => {
    if (!insideCity(r)) return;
    const key = `${r.kind}|${r.calleNum}|${r.colonia}|${r.name}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(r);
  };
  if (a.status === "fulfilled") {
    for (const it of a.value?.results || []) {
      const comps = readComps(it.address_components);
      const first = it.address_components?.[0]?.long_name || "";
      push(toResult({ types: it.types, comps, name: first, point: llOf(it.geometry.location) }));
    }
  }
  if (b.status === "fulfilled") {
    for (const p of b.value?.places || []) {
      if (!p.location) continue;
      push(toResult({ types: p.types, comps: readComps(p.addressComponents), name: p.displayName || "", point: llOf(p.location), fromPlaces: true }));
    }
  }
  if (!out.length) throw { code: "app/no-address" };
  return out.slice(0, limit);
}

/** Primer resultado como punto {lat,lng}. Lo usan los botones "Buscar la dirección escrita". */
export async function geocodeAddress(address) {
  const r = (await searchPlaces(address, 1))[0];
  return { lat: r.lat, lng: r.lng, formatted: r.label };
}


/* ---------- Dirección de entrega ---------- */
export const TIPOS_LUGAR = [
  { id: "casa", label: "Casa", icon: "🏠", detalle: "Número interior o color de la casa", ejemplo: "Portón negro, casa de dos pisos" },
  { id: "departamento", label: "Departamento", icon: "🏢", detalle: "Edificio, piso y número", ejemplo: "Edificio B, piso 2, depto 4", obligatorio: true },
  { id: "hotel", label: "Hotel", icon: "🏨", detalle: "Nombre del hotel y habitación", ejemplo: "Hotel Plaza, habitación 215", obligatorio: true },
  { id: "oficina", label: "Oficina", icon: "💼", detalle: "Edificio, piso u oficina", ejemplo: "Planta alta, oficina 3" },
  { id: "otro", label: "Otro", icon: "📍", detalle: "Detalles del lugar", ejemplo: "Local, escuela, parque…" },
];
export const tipoLugar = (id) => TIPOS_LUGAR.find((t) => t.id === id) || null;

/** Dirección completa en una línea: "Calle 5, Col. Centro · Departamento: Edificio B, piso 2". */
export function addressLine(a) {
  if (!a?.direccion) return "";
  const t = tipoLugar(a.dirTipo);
  const extra = a.dirDetalle ? ` · ${t ? t.label : "Detalle"}: ${a.dirDetalle}` : t && a.dirTipo !== "otro" ? ` · ${t.label}` : "";
  const col = a.dirColonia ? `, Col. ${a.dirColonia}` : "";
  return `${a.direccion}${col}${extra}`;
}

/**
 * Convierte coordenadas en calle, número, colonia y código postal (Google Geocoding).
 * Devuelve null si no se puede.
 */
export async function reverseGeocode(lat, lng) {
  let g;
  try { g = await loadGoogle(); } catch { return null; }
  let results;
  try { ({ results } = await new g.Geocoder().geocode({ location: { lat, lng }, region: "mx", language: "es" })); } catch { return null; }
  let route = "", numero = "", colonia = "", cp = "";
  for (const r of results || []) {
    const c = readComps(r.address_components);
    route = route || c.route; numero = numero || c.numero; colonia = colonia || c.colonia; cp = cp || okCp(c.cp);
  }
  const calleNum = route ? (numero ? `${route} ${numero}` : route) : "";
  if (!calleNum && !colonia) return null;
  return { calleNum, colonia, cp };
}