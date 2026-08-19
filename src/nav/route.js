/**
 * Modelo de waypoints e rotas.
 *
 * Um waypoint solto é uma marca. Uma rota é uma sequência de pontos ligados
 * por pernas loxodrômicas — que é o que a carta em Mercator desenha reto.
 */

import { rhumbBearing, rhumbDistance, NM } from '../core/geo.js'

let counter = 0
const nextId = (prefix) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`

/** @typedef {{ id: string, name: string, lat: number, lon: number, note?: string }} Waypoint */
/** @typedef {{ id: string, name: string, points: Waypoint[] }} Route */

export function createWaypoint(lat, lon, name) {
  const id = nextId('wp-')
  return { id, name: name || `WP ${String(counter).padStart(2, '0')}`, lat, lon }
}

export function createRoute(name, points = []) {
  return { id: nextId('rt-'), name: name || 'Rota nova', points }
}

/** Pernas de uma rota, com rumo e distância de cada uma. */
export function routeLegs(route) {
  const legs = []
  for (let i = 0; i < route.points.length - 1; i++) {
    const from = route.points[i]
    const to = route.points[i + 1]
    legs.push({
      index: i,
      from,
      to,
      bearing: rhumbBearing(from, to),
      distance: rhumbDistance(from, to),
    })
  }
  return legs
}

/** Distância total em metros. */
export function routeDistance(route) {
  return routeLegs(route).reduce((sum, leg) => sum + leg.distance, 0)
}

/** Tempo estimado do percurso, em segundos, a uma velocidade média em nós. */
export function routeDuration(route, speedKnots) {
  if (!speedKnots || speedKnots <= 0) return NaN
  return routeDistance(route) / ((speedKnots * NM) / 3600)
}

/** Insere um ponto no meio da perna mais próxima do clique. */
export function insertOnNearestLeg(route, point) {
  const legs = routeLegs(route)
  if (legs.length === 0) {
    route.points.push(point)
    return route
  }
  let bestIndex = 0
  let bestDist = Infinity
  for (const leg of legs) {
    const d = rhumbDistance(leg.from, point) + rhumbDistance(point, leg.to) - leg.distance
    if (d < bestDist) {
      bestDist = d
      bestIndex = leg.index
    }
  }
  route.points.splice(bestIndex + 1, 0, point)
  return route
}

/** Renumera os nomes automáticos (WP 01, WP 02…) mantendo os personalizados. */
export function renumber(route) {
  let n = 0
  for (const p of route.points) {
    n += 1
    if (/^WP \d+$/.test(p.name)) p.name = `WP ${String(n).padStart(2, '0')}`
  }
  return route
}
