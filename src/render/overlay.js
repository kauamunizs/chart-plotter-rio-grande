/**
 * Camadas que vêm de fora do app:
 *   • carta raster georreferenciada por dois pontos de controle;
 *   • mosaicos online (OpenStreetMap + sinalização do OpenSeaMap);
 *   • GeoJSON importado.
 *
 * A carta raster é o caminho honesto pra usar a carta oficial: a DHN/CHM
 * distribui as cartas em raster; o navegante baixa a folha, aponta dois pontos
 * de coordenada conhecida e o app encaixa a imagem na projeção.
 */

import { latToWorld, lonToWorld, worldToLat, worldToLon } from '../core/geo.js'

/* ------------------------------------------------------------------ *
 * Mosaico online
 * ------------------------------------------------------------------ */

export const TILE_SOURCES = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    attribution: '© OpenStreetMap',
    opacity: 1,
  },
  seamark: {
    label: 'OpenSeaMap (sinalização)',
    url: 'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png',
    maxZoom: 18,
    attribution: '© OpenSeaMap',
    opacity: 1,
  },
}

export class TileLayer {
  constructor(source, onLoad) {
    this.source = source
    this.onLoad = onLoad
    /** @type {Map<string, HTMLImageElement|'erro'>} */
    this.cache = new Map()
  }

  get(z, x, y) {
    const key = `${z}/${x}/${y}`
    const hit = this.cache.get(key)
    if (hit) return hit === 'erro' ? null : hit
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => this.onLoad?.()
    img.onerror = () => this.cache.set(key, 'erro')
    img.src = this.source.url
      .replace('{z}', z)
      .replace('{x}', x)
      .replace('{y}', y)
    this.cache.set(key, img)
    return img
  }

  draw(ctx, viewport, opacity = 1) {
    const z = Math.max(0, Math.min(this.source.maxZoom, Math.round(viewport.zoom)))
    const n = 2 ** z
    const b = viewport.visibleBounds(60)
    const x0 = Math.floor(lonToWorld(b.minLon) * n)
    const x1 = Math.ceil(lonToWorld(b.maxLon) * n)
    const y0 = Math.floor(latToWorld(b.maxLat) * n)
    const y1 = Math.ceil(latToWorld(b.minLat) * n)
    if ((x1 - x0) * (y1 - y0) > 900) return // proteção contra pedir tile demais

    ctx.save()
    ctx.globalAlpha = opacity
    ctx.imageSmoothingQuality = 'high'
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (x < 0 || y < 0 || x >= n || y >= n) continue
        const img = this.get(z, x, y)
        if (!img || !img.complete || img.naturalWidth === 0) continue
        const nw = { lat: worldToLat(y / n), lon: worldToLon(x / n) }
        const se = { lat: worldToLat((y + 1) / n), lon: worldToLon((x + 1) / n) }
        const a = viewport.toScreen(nw)
        const c = viewport.toScreen(se)
        // +1 px cobre a costura de arredondamento entre tiles vizinhos.
        ctx.drawImage(img, a.x, a.y, c.x - a.x + 1, c.y - a.y + 1)
      }
    }
    ctx.restore()
  }
}

/* ------------------------------------------------------------------ *
 * Carta raster georreferenciada
 * ------------------------------------------------------------------ */

/**
 * Dois pontos de controle bastam pra encaixar uma carta em Mercator quando ela
 * está a norte (que é o caso das cartas náuticas): resolvem escala e translação
 * em x e y no espaço da projeção.
 *
 * @typedef {{
 *   image: HTMLImageElement,
 *   name: string,
 *   opacity: number,
 *   points: Array<{ px: number, py: number, lat: number, lon: number }>,
 * }} RasterChart
 */
export function rasterTransform(chart) {
  const [a, b] = chart.points
  if (!a || !b) return null
  const ax = lonToWorld(a.lon)
  const ay = latToWorld(a.lat)
  const bx = lonToWorld(b.lon)
  const by = latToWorld(b.lat)
  const dpx = b.px - a.px
  const dpy = b.py - a.py
  if (Math.abs(dpx) < 1 || Math.abs(dpy) < 1) return null
  return {
    sx: (bx - ax) / dpx, // unidades de mundo por pixel da imagem
    sy: (by - ay) / dpy,
    ox: ax - (a.px * (bx - ax)) / dpx,
    oy: ay - (a.py * (by - ay)) / dpy,
  }
}

export function drawRaster(ctx, viewport, chart) {
  const t = rasterTransform(chart)
  if (!t || !chart.image?.complete) return
  const topLeft = viewport.toScreen({
    lat: worldToLat(t.oy),
    lon: worldToLon(t.ox),
  })
  const bottomRight = viewport.toScreen({
    lat: worldToLat(t.oy + t.sy * chart.image.naturalHeight),
    lon: worldToLon(t.ox + t.sx * chart.image.naturalWidth),
  })
  ctx.save()
  ctx.globalAlpha = chart.opacity ?? 0.85
  ctx.drawImage(
    chart.image,
    topLeft.x,
    topLeft.y,
    bottomRight.x - topLeft.x,
    bottomRight.y - topLeft.y
  )
  ctx.restore()
}

/* ------------------------------------------------------------------ *
 * GeoJSON importado
 * ------------------------------------------------------------------ */

/** Estilo padrão do que vem de fora — discreto, pra não competir com a carta. */
export function drawGeoJson(ctx, viewport, palette, collection, options = {}) {
  const color = options.color || palette.ebl
  const features = collection?.features || []
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.6

  for (const f of features) {
    const g = f.geometry
    if (!g) continue
    switch (g.type) {
      case 'Point':
        point(ctx, viewport, g.coordinates, color)
        if (f.properties?.name) pointLabel(ctx, viewport, palette, g.coordinates, f.properties.name)
        break
      case 'MultiPoint':
        g.coordinates.forEach((c) => point(ctx, viewport, c, color))
        break
      case 'LineString':
        path(ctx, viewport, g.coordinates)
        ctx.stroke()
        break
      case 'MultiLineString':
        g.coordinates.forEach((line) => {
          path(ctx, viewport, line)
          ctx.stroke()
        })
        break
      case 'Polygon':
        rings(ctx, viewport, g.coordinates)
        ctx.globalAlpha = 0.18
        ctx.fill('evenodd')
        ctx.globalAlpha = 1
        ctx.stroke()
        break
      case 'MultiPolygon':
        g.coordinates.forEach((poly) => {
          rings(ctx, viewport, poly)
          ctx.globalAlpha = 0.18
          ctx.fill('evenodd')
          ctx.globalAlpha = 1
          ctx.stroke()
        })
        break
    }
  }
  ctx.restore()
}

function path(ctx, viewport, coords) {
  ctx.beginPath()
  coords.forEach(([lon, lat], i) => {
    const s = viewport.toScreen({ lat, lon })
    if (i === 0) ctx.moveTo(s.x, s.y)
    else ctx.lineTo(s.x, s.y)
  })
}

function rings(ctx, viewport, coordinates) {
  ctx.beginPath()
  for (const ring of coordinates) {
    ring.forEach(([lon, lat], i) => {
      const s = viewport.toScreen({ lat, lon })
      if (i === 0) ctx.moveTo(s.x, s.y)
      else ctx.lineTo(s.x, s.y)
    })
    ctx.closePath()
  }
}

function point(ctx, viewport, [lon, lat], color) {
  const s = viewport.toScreen({ lat, lon })
  ctx.beginPath()
  ctx.arc(s.x, s.y, 4, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function pointLabel(ctx, viewport, palette, [lon, lat], text) {
  const s = viewport.toScreen({ lat, lon })
  ctx.font = '10px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(text, s.x + 7, s.y)
  ctx.fillStyle = palette.text
  ctx.fillText(text, s.x + 7, s.y)
}
