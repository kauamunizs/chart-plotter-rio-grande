/**
 * Importação e exportação em GPX 1.1 — o formato que qualquer plotter,
 * OpenCPN ou aplicativo de celular lê.
 */

import { createRoute, createWaypoint } from '../nav/route.js'

const escape = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const coord = (n) => Number(n).toFixed(7)

/**
 * @param {{ waypoints?: any[], routes?: any[], track?: any[] }} data
 */
export function toGpx({ waypoints = [], routes = [], track = [] }) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Chart Plotter Rio Grande" xmlns="http://www.topografix.com/GPX/1/1">',
    '  <metadata>',
    `    <name>Rio Grande — ${new Date().toISOString().slice(0, 10)}</name>`,
    '  </metadata>',
  ]

  for (const wp of waypoints) {
    lines.push(`  <wpt lat="${coord(wp.lat)}" lon="${coord(wp.lon)}">`)
    lines.push(`    <name>${escape(wp.name)}</name>`)
    if (wp.note) lines.push(`    <desc>${escape(wp.note)}</desc>`)
    lines.push('  </wpt>')
  }

  for (const route of routes) {
    lines.push('  <rte>')
    lines.push(`    <name>${escape(route.name)}</name>`)
    for (const p of route.points) {
      lines.push(`    <rtept lat="${coord(p.lat)}" lon="${coord(p.lon)}">`)
      lines.push(`      <name>${escape(p.name)}</name>`)
      lines.push('    </rtept>')
    }
    lines.push('  </rte>')
  }

  if (track.length > 1) {
    lines.push('  <trk>')
    lines.push('    <name>Derrota gravada</name>')
    lines.push('    <trkseg>')
    for (const p of track) {
      lines.push(`      <trkpt lat="${coord(p.lat)}" lon="${coord(p.lon)}">`)
      if (p.t) lines.push(`        <time>${new Date(p.t).toISOString()}</time>`)
      lines.push('      </trkpt>')
    }
    lines.push('    </trkseg>')
    lines.push('  </trk>')
  }

  lines.push('</gpx>')
  return lines.join('\n')
}

/**
 * Lê um GPX. Devolve o que encontrou — waypoints, rotas e derrotas.
 * @returns {{ waypoints: any[], routes: any[], tracks: Array<Array<{lat:number,lon:number}>> }}
 */
export function fromGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('Arquivo GPX inválido.')

  const readPoint = (el, fallbackName) => {
    const lat = Number(el.getAttribute('lat'))
    const lon = Number(el.getAttribute('lon'))
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
    const name = el.querySelector('name')?.textContent?.trim() || fallbackName
    const wp = createWaypoint(lat, lon, name)
    const desc = el.querySelector('desc')?.textContent?.trim()
    if (desc) wp.note = desc
    return wp
  }

  const waypoints = [...doc.querySelectorAll('gpx > wpt')]
    .map((el, i) => readPoint(el, `WP ${i + 1}`))
    .filter(Boolean)

  const routes = [...doc.querySelectorAll('gpx > rte')].map((el, i) => {
    const name = el.querySelector('name')?.textContent?.trim() || `Rota ${i + 1}`
    const points = [...el.querySelectorAll('rtept')]
      .map((p, j) => readPoint(p, `WP ${String(j + 1).padStart(2, '0')}`))
      .filter(Boolean)
    return createRoute(name, points)
  })

  const tracks = [...doc.querySelectorAll('gpx > trk')].map((trk) =>
    [...trk.querySelectorAll('trkpt')]
      .map((p) => ({
        lat: Number(p.getAttribute('lat')),
        lon: Number(p.getAttribute('lon')),
        t: Date.parse(p.querySelector('time')?.textContent || '') || Date.now(),
      }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
  )

  return { waypoints, routes, tracks }
}

/** Dispara o download de um texto como arquivo. */
export function downloadText(filename, text, mime = 'application/gpx+xml') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
