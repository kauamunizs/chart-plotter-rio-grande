/**
 * Camada de navegação sobre a carta: rotas, waypoints, perna ativa,
 * régua de distância/marcação (EBL/VRM) e o círculo do fundeio.
 */

import { formatBearing, formatDistance, rhumbBearing, rhumbDistance } from '../core/geo.js'
import { routeLegs } from '../nav/route.js'

export const WAYPOINT_HIT_RADIUS = 14

export function drawRoutes(ctx, viewport, palette, routes, active, options = {}) {
  const { showLegLabels = true, editing = null } = options
  for (const route of routes) {
    const isActive = active?.route?.id === route.id
    drawRoute(ctx, viewport, palette, route, {
      active: isActive,
      activeLeg: isActive ? active.legIndex : -1,
      showLegLabels: showLegLabels && (isActive || routes.length === 1),
      editing,
    })
  }
}

function drawRoute(ctx, viewport, palette, route, { active, activeLeg, showLegLabels, editing }) {
  const legs = routeLegs(route)
  const color = active ? palette.routeActive : palette.route

  for (const leg of legs) {
    const a = viewport.toScreen(leg.from)
    const b = viewport.toScreen(leg.to)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = palette.routeHalo
    ctx.lineWidth = active && leg.index === activeLeg ? 7 : 5
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = color
    ctx.lineWidth = active && leg.index === activeLeg ? 3.5 : 2
    ctx.setLineDash(active && leg.index === activeLeg ? [] : [10, 6])
    ctx.stroke()
    ctx.setLineDash([])

    if (showLegLabels && Math.hypot(b.x - a.x, b.y - a.y) > 60) {
      legLabel(ctx, palette, a, b, `${formatBearing(leg.bearing)}  ${formatDistance(leg.distance)}`)
    }
  }

  route.points.forEach((wp, i) => {
    const s = viewport.toScreen(wp)
    const isNext = active && i === activeLeg + 1
    drawWaypoint(ctx, palette, s, wp.name, {
      color,
      highlight: isNext,
      selected: editing === wp.id,
    })
  })
}

export function drawWaypoints(ctx, viewport, palette, waypoints, selectedId) {
  for (const wp of waypoints) {
    const s = viewport.toScreen(wp)
    drawWaypoint(ctx, palette, s, wp.name, {
      color: palette.waypoint,
      selected: wp.id === selectedId,
    })
  }
}

function drawWaypoint(ctx, palette, s, name, { color, highlight = false, selected = false }) {
  ctx.save()
  ctx.translate(s.x, s.y)
  const r = highlight ? 8 : 6
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fillStyle = palette.routeHalo
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.strokeStyle = color
  ctx.lineWidth = highlight ? 3 : 2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 1.8, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()

  if (selected) {
    ctx.beginPath()
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2)
    ctx.strokeStyle = palette.cursor
    ctx.setLineDash([3, 3])
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.setLineDash([])
  }

  if (name) {
    ctx.font = `${highlight ? '600 ' : ''}11px ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'bottom'
    ctx.lineWidth = 3
    ctx.strokeStyle = palette.textHalo
    ctx.strokeText(name, r + 4, -r + 2)
    ctx.fillStyle = palette.text
    ctx.fillText(name, r + 4, -r + 2)
  }
  ctx.restore()
}

function legLabel(ctx, palette, a, b, text) {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  let θ = Math.atan2(b.y - a.y, b.x - a.x)
  if (θ > Math.PI / 2 || θ < -Math.PI / 2) θ += Math.PI
  ctx.save()
  ctx.translate(mx, my)
  ctx.rotate(θ)
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(text, 0, -4)
  ctx.fillStyle = palette.route
  ctx.fillText(text, 0, -4)
  ctx.restore()
}

/** Régua eletrônica: linha de marcação e anel de distância a partir do barco. */
export function drawRangeBearing(ctx, viewport, palette, from, to) {
  if (!from || !to) return
  const a = viewport.toScreen(from)
  const b = viewport.toScreen(to)
  const dist = rhumbDistance(from, to)
  const brg = rhumbBearing(from, to)

  ctx.beginPath()
  ctx.arc(a.x, a.y, Math.hypot(b.x - a.x, b.y - a.y), 0, Math.PI * 2)
  ctx.strokeStyle = palette.ebl
  ctx.lineWidth = 1
  ctx.setLineDash([4, 5])
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.lineWidth = 1.8
  ctx.setLineDash([8, 4])
  ctx.stroke()
  ctx.setLineDash([])

  const text = `${formatBearing(brg)}   ${formatDistance(dist)}`
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.lineWidth = 3.5
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(text, b.x + 10, b.y - 8)
  ctx.fillStyle = palette.ebl
  ctx.fillText(text, b.x + 10, b.y - 8)

  ctx.beginPath()
  ctx.arc(b.x, b.y, 4, 0, Math.PI * 2)
  ctx.fillStyle = palette.ebl
  ctx.fill()
}

/** Círculo de borneio do fundeio. */
export function drawAnchorWatch(ctx, viewport, palette, anchor) {
  if (!anchor) return
  const s = viewport.toScreen(anchor)
  const r = viewport.metersToPixels(anchor.radius)
  ctx.beginPath()
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(220, 160, 40, 0.10)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(220, 160, 40, 0.85)'
  ctx.lineWidth = 1.6
  ctx.setLineDash([6, 4])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(s.x - 6, s.y)
  ctx.lineTo(s.x + 6, s.y)
  ctx.moveTo(s.x, s.y - 8)
  ctx.lineTo(s.x, s.y + 8)
  ctx.stroke()
}

/** Waypoint mais próximo de um ponto da tela. */
export function pickWaypoint(viewport, routes, waypoints, x, y) {
  let best = null
  let bestDist = WAYPOINT_HIT_RADIUS
  const check = (wp, route) => {
    const s = viewport.toScreen(wp)
    const d = Math.hypot(s.x - x, s.y - y)
    if (d < bestDist) {
      bestDist = d
      best = { waypoint: wp, route }
    }
  }
  for (const route of routes) for (const wp of route.points) check(wp, route)
  for (const wp of waypoints) check(wp, null)
  return best
}
