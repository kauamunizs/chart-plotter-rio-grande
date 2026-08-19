/**
 * Geodésia e projeção.
 *
 * O plotter trabalha em Mercator (a mesma projeção das cartas náuticas: linha
 * reta na tela = rumo constante, a loxodrômica que o navegante governa). As
 * coordenadas de mundo seguem a convenção de mapa de tiles — 256 px no zoom 0,
 * dobrando a cada zoom — pra que uma camada online (OSM/OpenSeaMap) caia em
 * cima da carta sem reprojeção.
 */

/** Raio médio da Terra (WGS-84), em metros. */
export const EARTH_R = 6371008.8

/** Metros por milha náutica. */
export const NM = 1852

export const toRad = (deg) => (deg * Math.PI) / 180
export const toDeg = (rad) => (rad * 180) / Math.PI

/** @typedef {{ lat: number, lon: number }} LatLon */

/** Traz um ângulo pra faixa [0, 360). */
export function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360
}

/** Menor diferença angular entre dois rumos, em [-180, 180). */
export function angleDiff(a, b) {
  return ((a - b + 540) % 360) - 180
}

/* ------------------------------------------------------------------ *
 * Ortodrômica (círculo máximo) — distâncias e rumos "de verdade"
 * ------------------------------------------------------------------ */

/** Distância em metros entre dois pontos (haversine). */
export function distance(a, b) {
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const dφ = φ2 - φ1
  const dλ = toRad(b.lon - a.lon)
  const h =
    Math.sin(dφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(dλ / 2) ** 2
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Rumo verdadeiro inicial de `a` para `b`, em graus. */
export function bearing(a, b) {
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const dλ = toRad(b.lon - a.lon)
  const y = Math.sin(dλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dλ)
  return normalizeDeg(toDeg(Math.atan2(y, x)))
}

/** Ponto a `distM` metros de `p` no rumo `brg` (graus verdadeiros). */
export function destination(p, brg, distM) {
  const δ = distM / EARTH_R
  const θ = toRad(brg)
  const φ1 = toRad(p.lat)
  const λ1 = toRad(p.lon)
  const sinφ2 = Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)
  const φ2 = Math.asin(Math.min(1, Math.max(-1, sinφ2)))
  const λ2 =
    λ1 +
    Math.atan2(
      Math.sin(θ) * Math.sin(δ) * Math.cos(φ1),
      Math.cos(δ) - Math.sin(φ1) * sinφ2
    )
  return { lat: toDeg(φ2), lon: ((toDeg(λ2) + 540) % 360) - 180 }
}

/* ------------------------------------------------------------------ *
 * Loxodrômica (rumo constante) — é o que a perna de rota representa
 * ------------------------------------------------------------------ */

/** Latitude crescida (Mercator), em radianos. */
function mercLat(latDeg) {
  return Math.log(Math.tan(Math.PI / 4 + toRad(latDeg) / 2))
}

/** Rumo loxodrômico de `a` para `b`, em graus. */
export function rhumbBearing(a, b) {
  let dλ = toRad(b.lon - a.lon)
  if (Math.abs(dλ) > Math.PI) dλ -= Math.sign(dλ) * 2 * Math.PI
  const dψ = mercLat(b.lat) - mercLat(a.lat)
  return normalizeDeg(toDeg(Math.atan2(dλ, dψ)))
}

/** Distância loxodrômica em metros. */
export function rhumbDistance(a, b) {
  const dφ = toRad(b.lat - a.lat)
  let dλ = toRad(b.lon - a.lon)
  if (Math.abs(dλ) > Math.PI) dλ -= Math.sign(dλ) * 2 * Math.PI
  const dψ = mercLat(b.lat) - mercLat(a.lat)
  // q é cos(latitude média) — o limite quando o dψ tende a zero (rumo E/W).
  const q = Math.abs(dψ) > 1e-12 ? dφ / dψ : Math.cos(toRad(a.lat))
  return Math.hypot(dφ, q * dλ) * EARTH_R
}

/* ------------------------------------------------------------------ *
 * Projeção Mercator normalizada (0..1 no mundo inteiro)
 * ------------------------------------------------------------------ */

export const MAX_LAT = 85.05112878

/** Longitude → x normalizado em [0, 1]. */
export function lonToWorld(lon) {
  return (lon + 180) / 360
}

/** Latitude → y normalizado em [0, 1] (0 = norte). */
export function latToWorld(lat) {
  const φ = toRad(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)))
  return 0.5 - Math.log(Math.tan(Math.PI / 4 + φ / 2)) / (2 * Math.PI)
}

export function worldToLon(x) {
  return x * 360 - 180
}

export function worldToLat(y) {
  return toDeg(2 * Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) - Math.PI / 2)
}

/**
 * Fator de distorção do Mercator na latitude: 1 metro no terreno ocupa
 * `1 / cos(lat)` do que ocuparia no equador.
 */
export function mercatorStretch(lat) {
  return 1 / Math.cos(toRad(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat))))
}

/* ------------------------------------------------------------------ *
 * Referencial local ENU — usado pra montar a carta esquemática
 * ------------------------------------------------------------------ */

/** Metros por grau de latitude na latitude `lat`. */
export function metersPerDegLat(lat) {
  return 111132.92 - 559.82 * Math.cos(2 * toRad(lat)) + 1.175 * Math.cos(4 * toRad(lat))
}

/** Metros por grau de longitude na latitude `lat`. */
export function metersPerDegLon(lat) {
  return 111412.84 * Math.cos(toRad(lat)) - 93.5 * Math.cos(3 * toRad(lat))
}

/**
 * Converte um deslocamento local (leste/norte, em metros) a partir de uma
 * origem geográfica. Aproximação plana — boa o bastante numa área de dezenas
 * de quilômetros, que é o caso do estuário do Rio Grande.
 */
export function enuToLatLon(origin, east, north) {
  return {
    lat: origin.lat + north / metersPerDegLat(origin.lat),
    lon: origin.lon + east / metersPerDegLon(origin.lat),
  }
}

/* ------------------------------------------------------------------ *
 * Navegação: erro de trajetória, projeção sobre a perna
 * ------------------------------------------------------------------ */

/**
 * Erro de trajetória (XTE) em metros: distância de `p` até a perna `a→b`.
 * Positivo = embarcação a boreste da derrota (precisa cair pra bombordo).
 */
export function crossTrackDistance(p, a, b) {
  const δ13 = distance(a, p) / EARTH_R
  const θ13 = toRad(bearing(a, p))
  const θ12 = toRad(bearing(a, b))
  return Math.asin(Math.sin(δ13) * Math.sin(θ13 - θ12)) * EARTH_R
}

/** Distância já percorrida sobre a perna `a→b`, em metros (pode ser negativa). */
export function alongTrackDistance(p, a, b) {
  const δ13 = distance(a, p) / EARTH_R
  const xte = crossTrackDistance(p, a, b) / EARTH_R
  const sign = Math.cos(toRad(bearing(a, p) - bearing(a, b))) < 0 ? -1 : 1
  const cosRatio = Math.cos(δ13) / Math.cos(xte)
  return sign * Math.acos(Math.min(1, Math.max(-1, cosRatio))) * EARTH_R
}

/* ------------------------------------------------------------------ *
 * Formatação — no padrão que o navegante lê
 * ------------------------------------------------------------------ */

/** Graus e minutos decimais: 32°11.05'S — o formato usado nas cartas. */
export function formatLat(lat, decimals = 3) {
  return formatDegMin(Math.abs(lat), 2, decimals) + (lat < 0 ? 'S' : 'N')
}

export function formatLon(lon, decimals = 3) {
  return formatDegMin(Math.abs(lon), 3, decimals) + (lon < 0 ? 'W' : 'E')
}

function formatDegMin(value, degDigits, decimals) {
  let deg = Math.floor(value)
  let min = (value - deg) * 60
  if (min.toFixed(decimals) === (60).toFixed(decimals)) {
    deg += 1
    min = 0
  }
  const d = String(deg).padStart(degDigits, '0')
  const m = min.toFixed(decimals).padStart(decimals > 0 ? decimals + 3 : 2, '0')
  return `${d}°${m}'`
}

/** Posição completa numa linha só. */
export function formatPosition(p, decimals = 3) {
  return `${formatLat(p.lat, decimals)}  ${formatLon(p.lon, decimals)}`
}

/** Distância legível: cabos abaixo de 1 milha, milhas acima. */
export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '--'
  const nm = meters / NM
  if (nm < 0.1) return `${Math.round(meters)} m`
  if (nm < 1) return `${nm.toFixed(2)} M`
  if (nm < 100) return `${nm.toFixed(2)} M`
  return `${nm.toFixed(1)} M`
}

/** Rumo com três dígitos e sufixo (V = verdadeiro, M = magnético). */
export function formatBearing(deg, suffix = 'V') {
  if (!Number.isFinite(deg)) return '---°'
  return `${String(Math.round(normalizeDeg(deg))).padStart(3, '0')}°${suffix}`
}

/** Duração em h:mm ou mm:ss, pro tempo-para-o-waypoint. */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 359999) return '--:--'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Hora local hh:mm, pra ETA. */
export function formatClock(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/**
 * Lê uma coordenada digitada em qualquer formato usual:
 *   -32.1842 · 32 11.05 S · 32°11'03"S · S32 11.052 · 052 01.5 W
 * @returns {number|null} graus decimais, negativo a sul e a oeste
 */
export function parseCoord(input) {
  if (input == null) return null
  const raw = String(input).trim()
  if (!raw) return null

  const hemisphere = raw.match(/[NSEWnsewLlOo]/)
  const negative =
    hemisphere && /[SWswOo]/.test(hemisphere[0]) // O de Oeste, L de Leste
  const numbers = raw.match(/\d+(?:[.,]\d+)?/g)
  if (!numbers) return null

  const [d, m = '0', s = '0'] = numbers.map((n) => Number(n.replace(',', '.')))
  if (!Number.isFinite(d)) return null
  const value = Math.abs(d) + Number(m) / 60 + Number(s) / 3600
  const explicitlyNegative = /^\s*-/.test(raw)
  const sign = negative || explicitlyNegative ? -1 : 1
  return sign * value
}
