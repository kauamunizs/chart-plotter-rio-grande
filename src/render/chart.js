/**
 * Desenho da carta: áreas de profundidade, terra, molhes, cais, canal,
 * fundeadouros, topônimos e a grade de lat/long.
 */

import { depthColor, isUnsafe } from './palette.js'
import { formatLat, formatLon } from '../core/geo.js'

function linePath(ctx, viewport, coords) {
  ctx.beginPath()
  for (let i = 0; i < coords.length; i++) {
    const [lon, lat] = coords[i]
    const s = viewport.toScreen({ lat, lon })
    if (i === 0) ctx.moveTo(s.x, s.y)
    else ctx.lineTo(s.x, s.y)
  }
}

function polygonPath(ctx, viewport, coordinates) {
  ctx.beginPath()
  for (const ring of coordinates) {
    for (let i = 0; i < ring.length; i++) {
      const [lon, lat] = ring[i]
      const s = viewport.toScreen({ lat, lon })
      if (i === 0) ctx.moveTo(s.x, s.y)
      else ctx.lineTo(s.x, s.y)
    }
    ctx.closePath()
  }
}

/** Todas as feições de um tipo, na ordem em que foram declaradas. */
function byKind(data, kind) {
  return data.features.filter((f) => f.properties?.kind === kind)
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../core/viewport.js').Viewport} viewport
 */
export function drawChart(ctx, viewport, palette, data, options = {}) {
  const { safetyDepth = 3, tideOffset = 0, showDepthShading = true } = options

  // Fundo: água sem sondagem. Só vira azul de profundidade onde houver
  // polígono de sonda — a base embutida não tem nenhum.
  ctx.fillStyle = palette.noData
  ctx.fillRect(0, 0, viewport.width, viewport.height)

  if (showDepthShading) {
    for (const f of byKind(data, 'depth')) {
      const depth = (f.properties.depth ?? 99) + tideOffset
      polygonPath(ctx, viewport, f.geometry.coordinates)
      ctx.fillStyle = depthColor(palette, depth)
      ctx.fill('evenodd')
      if (isUnsafe(depth, safetyDepth)) {
        ctx.fillStyle = palette.unsafe
        ctx.fill('evenodd')
      }
    }
  }

  // Baixios: azul mais forte + hachura, o padrão de "não entre aqui".
  for (const f of byKind(data, 'shoal')) {
    polygonPath(ctx, viewport, f.geometry.coordinates)
    ctx.fillStyle = palette.depths[0].color
    ctx.fill('evenodd')
    if (isUnsafe((f.properties.depth ?? 0) + tideOffset, safetyDepth)) {
      ctx.fillStyle = palette.unsafe
      ctx.fill('evenodd')
    }
    ctx.save()
    ctx.clip('evenodd')
    hatch(ctx, viewport, palette.shoalHatch, 10)
    ctx.restore()
  }

  // Canal dragado.
  for (const f of byKind(data, 'channel')) {
    polygonPath(ctx, viewport, f.geometry.coordinates)
    ctx.fillStyle = palette.channel
    ctx.fill('evenodd')
    ctx.strokeStyle = palette.channelEdge
    ctx.lineWidth = 1.4
    ctx.setLineDash([9, 5])
    ctx.stroke()
    ctx.setLineDash([])
  }

  for (const f of byKind(data, 'channel-axis')) {
    linePath(ctx, viewport, f.geometry.coordinates)
    ctx.strokeStyle = palette.channelAxis
    ctx.lineWidth = 1
    ctx.setLineDash([2, 6])
    ctx.stroke()
    ctx.setLineDash([])
  }

  // Terra.
  for (const f of byKind(data, 'land')) {
    polygonPath(ctx, viewport, f.geometry.coordinates)
    ctx.fillStyle = palette.land
    ctx.fill('evenodd')
    ctx.strokeStyle = palette.landEdge
    ctx.lineWidth = 1.1
    ctx.stroke()
  }

  // Águas interiores (enseadas, sacos): vêm depois da terra pra não sumir.
  for (const f of byKind(data, 'inland-water')) {
    const depth = (f.properties.depth ?? 99) + tideOffset
    polygonPath(ctx, viewport, f.geometry.coordinates)
    ctx.fillStyle = depthColor(palette, depth)
    ctx.fill('evenodd')
    if (isUnsafe(depth, safetyDepth)) {
      ctx.fillStyle = palette.unsafe
      ctx.fill('evenodd')
    }
    ctx.strokeStyle = palette.landEdge
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // Fundeadouros.
  for (const f of byKind(data, 'anchorage')) {
    polygonPath(ctx, viewport, f.geometry.coordinates)
    ctx.strokeStyle = palette.anchorage
    ctx.lineWidth = 1.2
    ctx.setLineDash([7, 5])
    ctx.stroke()
    ctx.setLineDash([])
    anchorGlyph(ctx, viewport, f, palette)
  }

  // Molhes levantados (só aparecem se vierem de dado importado).
  for (const f of byKind(data, 'mole')) {
    linePath(ctx, viewport, f.geometry.coordinates)
    ctx.lineCap = 'round'
    ctx.strokeStyle = palette.landEdge
    ctx.lineWidth = Math.max(3, viewport.metersToPixels(70))
    ctx.stroke()
    linePath(ctx, viewport, f.geometry.coordinates)
    ctx.strokeStyle = palette.mole
    ctx.lineWidth = Math.max(1.5, viewport.metersToPixels(40))
    ctx.stroke()
  }

  // Molhes reconstruídos: tracejado, pra nunca passarem por levantamento.
  for (const f of byKind(data, 'mole-approx')) {
    linePath(ctx, viewport, f.geometry.coordinates)
    ctx.lineCap = 'butt'
    ctx.strokeStyle = palette.mole
    ctx.lineWidth = Math.max(2.5, viewport.metersToPixels(45))
    ctx.setLineDash([14, 7])
    ctx.globalAlpha = 0.75
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.setLineDash([])
    if (viewport.zoom >= 12) lineCaption(ctx, viewport, palette, f, 'traçado aproximado')
  }

  // Linhas de referência entre pontos conhecidos — nunca são derrota.
  for (const f of byKind(data, 'reference-line')) {
    linePath(ctx, viewport, f.geometry.coordinates)
    ctx.strokeStyle = palette.textWater
    ctx.lineWidth = 1
    ctx.setLineDash([2, 7])
    ctx.stroke()
    ctx.setLineDash([])
    if (viewport.zoom >= 11) lineCaption(ctx, viewport, palette, f, f.properties.precisao)
  }

  for (const f of byKind(data, 'berth')) {
    linePath(ctx, viewport, f.geometry.coordinates)
    ctx.strokeStyle = palette.berth
    ctx.lineWidth = Math.max(2.5, viewport.metersToPixels(45))
    ctx.lineCap = 'butt'
    ctx.stroke()
  }
}

/** Hachura diagonal dentro do recorte atual. */
/** Legenda escrita ao longo de uma linha, no meio dela. */
function lineCaption(ctx, viewport, palette, feature, caption) {
  const coords = feature.geometry.coordinates
  const mid = Math.floor(coords.length / 2)
  const a = viewport.toScreen({ lat: coords[mid - 1][1], lon: coords[mid - 1][0] })
  const b = viewport.toScreen({ lat: coords[mid][1], lon: coords[mid][0] })
  let θ = Math.atan2(b.y - a.y, b.x - a.x)
  if (θ > Math.PI / 2 || θ < -Math.PI / 2) θ += Math.PI
  ctx.save()
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
  ctx.rotate(θ)
  ctx.font = '9px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(caption, 0, -5)
  ctx.fillStyle = palette.danger
  ctx.fillText(caption, 0, -5)
  ctx.restore()
}

function hatch(ctx, viewport, color, spacing) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  const max = viewport.width + viewport.height
  for (let x = -viewport.height; x < max; x += spacing) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x + viewport.height, viewport.height)
  }
  ctx.stroke()
}

function anchorGlyph(ctx, viewport, feature, palette) {
  const ring = feature.geometry.coordinates[0]
  let lat = 0
  let lon = 0
  for (const [x, y] of ring) {
    lon += x
    lat += y
  }
  const center = viewport.toScreen({ lat: lat / ring.length, lon: lon / ring.length })
  ctx.save()
  ctx.translate(center.x, center.y)
  ctx.strokeStyle = palette.anchorage
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, -7)
  ctx.lineTo(0, 7)
  ctx.moveTo(-5, -4)
  ctx.lineTo(5, -4)
  ctx.arc(0, 3, 5.5, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ *
 * Topônimos
 * ------------------------------------------------------------------ */

const LABEL_ZOOM = { 1: 8.5, 2: 10, 3: 11.5, 4: 13 }

/**
 * Topônimo que cai debaixo de um controle é topônimo ilegível: some com ele,
 * como faz qualquer carta ao resolver conflito de rótulo.
 *
 * @param {{x0:number,y0:number,x1:number,y1:number}[]} obstacles Retângulos
 *   da tela, em pixels de CSS, ocupados pela interface.
 */
export function drawPlaces(ctx, viewport, palette, places, obstacles = []) {
  const bounds = viewport.visibleBounds(40)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const place of places) {
    if (viewport.zoom < (LABEL_ZOOM[place.size] ?? 12)) continue
    if (
      place.p.lat < bounds.minLat ||
      place.p.lat > bounds.maxLat ||
      place.p.lon < bounds.minLon ||
      place.p.lon > bounds.maxLon
    )
      continue
    const s = viewport.toScreen(place.p)
    const size = [0, 15, 13, 11, 10][place.size] || 10
    const spaced = place.size <= 2 ? place.name.split('').join(' ') : place.name
    ctx.font = `${place.size <= 2 ? '600 ' : ''}${size}px ui-sans-serif, system-ui, sans-serif`

    const meia = ctx.measureText(spaced).width / 2 + 3
    const caixa = { x0: s.x - meia, y0: s.y - size, x1: s.x + meia, y1: s.y + size }
    if (caixa.x0 < 2 || caixa.x1 > viewport.width - 2) continue
    if (obstacles.some((o) => sobrepoe(caixa, o))) continue

    ctx.lineWidth = 3.5
    ctx.strokeStyle = palette.textHalo
    ctx.strokeText(spaced, s.x, s.y)
    ctx.fillStyle = place.style === 'water' ? palette.textWater : palette.text
    ctx.fillText(spaced, s.x, s.y)
  }
}

function sobrepoe(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
}

/* ------------------------------------------------------------------ *
 * Grade de latitude e longitude
 * ------------------------------------------------------------------ */

const GRID_STEPS = [5, 2, 1, 0.5, 0.25, 1 / 6, 1 / 12, 1 / 30, 1 / 60, 1 / 120, 1 / 300]

export function drawGraticule(ctx, viewport, palette) {
  const b = viewport.visibleBounds(0)
  const targetLines = 5
  const step =
    GRID_STEPS.find((s) => (b.maxLat - b.minLat) / s <= targetLines) ?? GRID_STEPS.at(-1)

  ctx.strokeStyle = palette.grid
  ctx.lineWidth = 1
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillStyle = palette.textWater
  ctx.textBaseline = 'top'

  for (let lat = Math.ceil(b.minLat / step) * step; lat <= b.maxLat; lat += step) {
    const a = viewport.toScreen({ lat, lon: b.minLon })
    const c = viewport.toScreen({ lat, lon: b.maxLon })
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(c.x, c.y)
    ctx.stroke()
    const label = formatLat(lat, step < 1 / 60 ? 3 : 1)
    ctx.textAlign = 'left'
    labelWithHalo(ctx, palette, label, 6, viewport.toScreen({ lat, lon: viewport.lon }).y + 3)
  }

  for (let lon = Math.ceil(b.minLon / step) * step; lon <= b.maxLon; lon += step) {
    const a = viewport.toScreen({ lat: b.minLat, lon })
    const c = viewport.toScreen({ lat: b.maxLat, lon })
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(c.x, c.y)
    ctx.stroke()
    const label = formatLon(lon, step < 1 / 60 ? 3 : 1)
    ctx.textAlign = 'center'
    labelWithHalo(ctx, palette, label, viewport.toScreen({ lat: viewport.lat, lon }).x, 6)
  }
}

function labelWithHalo(ctx, palette, text, x, y) {
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(text, x, y)
  ctx.fillStyle = palette.textWater
  ctx.fillText(text, x, y)
}
