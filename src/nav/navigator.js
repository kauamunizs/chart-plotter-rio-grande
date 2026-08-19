/**
 * Cálculos de navegação: para onde, a que rumo, a que distância, em quanto
 * tempo — e quanto se está fora da derrota.
 */

import {
  crossTrackDistance,
  alongTrackDistance,
  rhumbBearing,
  rhumbDistance,
  normalizeDeg,
  toRad,
  NM,
} from '../core/geo.js'
import { routeLegs } from './route.js'

/**
 * @typedef {{
 *   position: { lat: number, lon: number } | null,
 *   sog: number,   // m/s
 *   cog: number,   // graus verdadeiros
 *   heading: number | null,
 * }} Fix
 */

/**
 * Estado de navegação para a perna ativa.
 *
 * @param {Fix} fix
 * @param {{ route: import('./route.js').Route|null, legIndex: number, goto: any }} active
 */
export function computeNavigation(fix, active, options = {}) {
  const { variation = 0, arrivalRadius = 100 } = options
  const out = {
    target: null,
    targetName: '',
    dtw: NaN,
    btw: NaN,
    xte: NaN,
    ttg: NaN,
    eta: null,
    vmg: NaN,
    steer: NaN,
    remaining: NaN,
    arrived: false,
    legIndex: active?.legIndex ?? 0,
    legCount: 0,
    from: null,
  }
  if (!fix.position) return out

  let from = null
  let to = null

  if (active?.goto) {
    to = active.goto
    from = active.gotoFrom || fix.position
  } else if (active?.route && active.route.points.length >= 2) {
    const legs = routeLegs(active.route)
    out.legCount = legs.length
    const leg = legs[Math.min(active.legIndex, legs.length - 1)]
    from = leg.from
    to = leg.to
    // Distância que ainda falta: a perna atual mais todas as seguintes.
    out.remaining = legs
      .slice(Math.min(active.legIndex, legs.length - 1) + 1)
      .reduce((sum, l) => sum + l.distance, 0)
  } else if (active?.route && active.route.points.length === 1) {
    to = active.route.points[0]
    from = fix.position
  }

  if (!to) return out

  out.target = to
  out.from = from
  out.targetName = to.name || 'destino'
  out.dtw = rhumbDistance(fix.position, to)
  out.btw = rhumbBearing(fix.position, to)
  out.remaining = Number.isFinite(out.remaining) ? out.remaining + out.dtw : out.dtw

  if (from && (from.lat !== fix.position.lat || from.lon !== fix.position.lon)) {
    out.xte = crossTrackDistance(fix.position, from, to)
  } else {
    out.xte = 0
  }

  // Rumo a governar pra voltar à derrota é o rumo ao destino; o desvio é o
  // que o piloto corrige.
  out.steer = normalizeDeg(out.btw - variation)

  // Velocidade útil: componente da velocidade no fundo na direção do destino.
  if (Number.isFinite(fix.sog) && Number.isFinite(fix.cog)) {
    out.vmg = fix.sog * Math.cos(toRad(fix.cog - out.btw))
    if (out.vmg > 0.05) {
      out.ttg = out.dtw / out.vmg
      out.eta = new Date(Date.now() + out.ttg * 1000)
    }
  }

  out.arrived = out.dtw <= arrivalRadius
  return out
}

/** Passou do waypoint? (chegou no raio ou cruzou o plano perpendicular) */
export function shouldAdvanceLeg(fix, leg, arrivalRadius) {
  if (!fix.position || !leg) return false
  if (rhumbDistance(fix.position, leg.to) <= arrivalRadius) return true
  const along = alongTrackDistance(fix.position, leg.from, leg.to)
  return along >= rhumbDistance(leg.from, leg.to)
}

/** Nós a partir de metros por segundo. */
export const toKnots = (mps) => (mps / NM) * 3600
/** Metros por segundo a partir de nós. */
export const fromKnots = (kn) => (kn * NM) / 3600
