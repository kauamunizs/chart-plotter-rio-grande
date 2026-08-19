/**
 * Câmera da carta: centro geográfico, zoom, rotação e o tamanho do canvas.
 * Converte lat/lon ↔ pixel de tela e responde por pan, zoom e escala.
 */

import {
  latToWorld,
  lonToWorld,
  worldToLat,
  worldToLon,
  mercatorStretch,
  toRad,
  normalizeDeg,
  NM,
} from './geo.js'

/** Tamanho do mundo em pixels no zoom 0 — convenção dos mapas de tiles. */
const TILE_SIZE = 256

export const MIN_ZOOM = 7
export const MAX_ZOOM = 18

export class Viewport {
  constructor({ lat, lon, zoom = 12 }) {
    this.lat = lat
    this.lon = lon
    this.zoom = zoom
    /** Rotação da carta em graus: 0 = norte pra cima. */
    this.rotation = 0
    /** Dimensões em pixels de CSS. */
    this.width = 1
    this.height = 1
    this.dpr = 1
  }

  resize(width, height, dpr) {
    this.width = width
    this.height = height
    this.dpr = dpr
  }

  /** Pixels de mundo por unidade normalizada, no zoom atual. */
  get worldScale() {
    return TILE_SIZE * 2 ** this.zoom
  }

  /** Metros de terreno por pixel de tela, no centro da vista. */
  metersPerPixel() {
    const earthCircumference = 2 * Math.PI * 6378137
    return (earthCircumference / this.worldScale) / mercatorStretch(this.lat)
  }

  /** Escala aproximada da carta (o "1:N"), assumindo 96 dpi. */
  chartScale() {
    const metersPerCssPixel = this.metersPerPixel()
    return Math.round(metersPerCssPixel / 0.0002646) // 1 px CSS ≈ 0,2646 mm
  }

  /* -------------------------------------------------------------- *
   * Transformações
   * -------------------------------------------------------------- */

  /** lat/lon → pixel de tela (origem no canto superior esquerdo). */
  toScreen(p) {
    const s = this.worldScale
    const dx = (lonToWorld(p.lon) - lonToWorld(this.lon)) * s
    const dy = (latToWorld(p.lat) - latToWorld(this.lat)) * s
    return this.worldOffsetToScreen(dx, dy)
  }

  /** Aplica a rotação da carta e centraliza um deslocamento em pixels de mundo. */
  worldOffsetToScreen(dx, dy) {
    if (this.rotation === 0) {
      return { x: this.width / 2 + dx, y: this.height / 2 + dy }
    }
    const θ = toRad(-this.rotation)
    const cos = Math.cos(θ)
    const sin = Math.sin(θ)
    return {
      x: this.width / 2 + dx * cos - dy * sin,
      y: this.height / 2 + dx * sin + dy * cos,
    }
  }

  /** pixel de tela → lat/lon. */
  toLatLon(x, y) {
    const s = this.worldScale
    let dx = x - this.width / 2
    let dy = y - this.height / 2
    if (this.rotation !== 0) {
      const θ = toRad(this.rotation)
      const cos = Math.cos(θ)
      const sin = Math.sin(θ)
      const rx = dx * cos - dy * sin
      const ry = dx * sin + dy * cos
      dx = rx
      dy = ry
    }
    return {
      lat: worldToLat(latToWorld(this.lat) + dy / s),
      lon: worldToLon(lonToWorld(this.lon) + dx / s),
    }
  }

  /* -------------------------------------------------------------- *
   * Movimento
   * -------------------------------------------------------------- */

  /** Arrasta a carta em pixels de tela. */
  panByPixels(dxScreen, dyScreen) {
    const s = this.worldScale
    let dx = dxScreen
    let dy = dyScreen
    if (this.rotation !== 0) {
      const θ = toRad(this.rotation)
      const cos = Math.cos(θ)
      const sin = Math.sin(θ)
      dx = dxScreen * cos - dyScreen * sin
      dy = dxScreen * sin + dyScreen * cos
    }
    this.lon = worldToLon(clampWorld(lonToWorld(this.lon) - dx / s))
    this.lat = worldToLat(clampWorld(latToWorld(this.lat) - dy / s))
  }

  centerOn(p) {
    this.lat = p.lat
    this.lon = p.lon
  }

  setZoom(zoom) {
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom))
  }

  /** Aproxima mantendo fixo o ponto de tela indicado (mouse ou centro do pinça). */
  zoomAround(deltaZoom, screenX, screenY) {
    const anchor = this.toLatLon(screenX, screenY)
    this.setZoom(this.zoom + deltaZoom)
    const after = this.toScreen(anchor)
    this.panByPixels(after.x - screenX, after.y - screenY)
  }

  setRotation(deg) {
    this.rotation = normalizeDeg(deg)
  }

  /** Enquadra uma lista de pontos com folga, respeitando os limites de zoom. */
  fitBounds(points, paddingPx = 60) {
    const pts = points.filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon))
    if (pts.length === 0) return
    if (pts.length === 1) {
      this.centerOn(pts[0])
      return
    }
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const p of pts) {
      const x = lonToWorld(p.lon)
      const y = latToWorld(p.lat)
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    const usableW = Math.max(40, this.width - paddingPx * 2)
    const usableH = Math.max(40, this.height - paddingPx * 2)
    const spanX = Math.max(maxX - minX, 1e-9)
    const spanY = Math.max(maxY - minY, 1e-9)
    const zoomX = Math.log2(usableW / (TILE_SIZE * spanX))
    const zoomY = Math.log2(usableH / (TILE_SIZE * spanY))
    this.lat = worldToLat((minY + maxY) / 2)
    this.lon = worldToLon((minX + maxX) / 2)
    this.setZoom(Math.min(zoomX, zoomY))
  }

  /** Retângulo geográfico visível, com folga — usado pra descartar o que está fora. */
  visibleBounds(marginPx = 80) {
    const corners = [
      this.toLatLon(-marginPx, -marginPx),
      this.toLatLon(this.width + marginPx, -marginPx),
      this.toLatLon(this.width + marginPx, this.height + marginPx),
      this.toLatLon(-marginPx, this.height + marginPx),
    ]
    return {
      minLat: Math.min(...corners.map((c) => c.lat)),
      maxLat: Math.max(...corners.map((c) => c.lat)),
      minLon: Math.min(...corners.map((c) => c.lon)),
      maxLon: Math.max(...corners.map((c) => c.lon)),
    }
  }

  /** Comprimento em pixels de uma distância no terreno, no centro da vista. */
  metersToPixels(meters) {
    return meters / this.metersPerPixel()
  }

  /** Barra de escala: escolhe um valor "redondo" que caiba na largura pedida. */
  scaleBar(maxWidthPx = 140) {
    const maxMeters = this.metersPerPixel() * maxWidthPx
    const useNauticalMiles = maxMeters > NM / 4
    const unitMeters = useNauticalMiles ? NM : 1
    const steps = useNauticalMiles
      ? [0.25, 0.5, 1, 2, 3, 5, 10, 20, 30, 50, 100]
      : [10, 20, 50, 100, 200, 500, 1000]
    let chosen = steps[0]
    for (const step of steps) if (step * unitMeters <= maxMeters) chosen = step
    const meters = chosen * unitMeters
    return {
      meters,
      pixels: this.metersToPixels(meters),
      label: useNauticalMiles
        ? `${chosen < 1 ? chosen : chosen} M`
        : `${chosen} m`,
    }
  }
}

function clampWorld(v) {
  return Math.max(0, Math.min(1, v))
}
