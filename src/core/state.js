/**
 * Estado do aplicativo e persistência.
 *
 * Tudo que o navegante configurou (rotas, marcas, calado de segurança, paleta)
 * volta na próxima abertura. A carta raster carregada fica só na memória —
 * é imagem grande demais pro armazenamento local do navegador.
 */

import { HOME_VIEW } from '../data/riogrande.js'

const KEY = 'chart-plotter-rio-grande/v1'

export const DEFAULT_SETTINGS = {
  palette: 'dia',
  /** 'norte' | 'rumo' | 'proa' */
  orientation: 'norte',
  followShip: true,
  showGraticule: true,
  showDepthShading: true,
  showLights: true,
  showPlaces: true,
  showLegLabels: true,
  /** Declinação magnética em graus (oeste é negativa). Confira na carta. */
  variation: -16.5,
  /** Rumos exibidos em verdadeiro ou magnético. */
  bearingMode: 'verdadeiro',
  /** Profundidade abaixo da qual a água é considerada insegura. */
  safetyDepth: 4,
  /** Correção de maré aplicada às profundidades da carta, em metros. */
  tideOffset: 0,
  cogVectorMinutes: 6,
  vessel: { name: 'Minha embarcação', loa: 12, beam: 4, draft: 1.8 },
  // A camada do OpenSeaMap vem ligada: é a sinalização real disponível.
  // Precisa de internet; sem rede ela simplesmente não aparece.
  layers: { osm: false, seamark: true, geojson: true, raster: true },
  alarms: {
    xteAlarm: true,
    xteLimit: 50,
    arrivalAlarm: true,
    arrivalRadius: 100,
    speedAlarm: false,
    speedLimit: 12,
    anchorRadius: 40,
  },
  disclaimerAccepted: false,
}

export class Store {
  constructor() {
    this.listeners = new Set()
    const saved = load()
    this.settings = deepMerge(structuredClone(DEFAULT_SETTINGS), saved?.settings || {})
    this.routes = saved?.routes || []
    this.waypoints = saved?.waypoints || []
    this.view = saved?.view || { ...HOME_VIEW }
    /** @type {{ route: any, legIndex: number, goto: any, gotoFrom: any } | null} */
    this.active = null
    this.mob = null
    this.anchor = null
    /** @type {import('../render/overlay.js').RasterChart | null} */
    this.raster = null
    /** @type {any} */
    this.geojson = null
    this.geojsonName = ''

    const activeId = saved?.activeRouteId
    if (activeId) {
      const route = this.routes.find((r) => r.id === activeId)
      if (route) this.active = { route, legIndex: saved.activeLegIndex || 0, goto: null }
    }
  }

  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  /** Avisa a interface e grava. */
  commit() {
    for (const fn of this.listeners) fn(this)
    this.save()
  }

  save() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          settings: this.settings,
          routes: this.routes,
          waypoints: this.waypoints,
          view: this.view,
          activeRouteId: this.active?.route?.id || null,
          activeLegIndex: this.active?.legIndex || 0,
        })
      )
    } catch {
      /* modo privativo ou cota cheia: seguir sem persistir é melhor que quebrar */
    }
  }

  reset() {
    this.settings = structuredClone(DEFAULT_SETTINGS)
    this.routes = []
    this.waypoints = []
    this.active = null
    this.mob = null
    this.anchor = null
    this.commit()
  }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Mescla preservando chaves novas de versões futuras do app. */
function deepMerge(base, patch) {
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') {
      deepMerge(base[k], v)
    } else if (v !== undefined) {
      base[k] = v
    }
  }
  return base
}
