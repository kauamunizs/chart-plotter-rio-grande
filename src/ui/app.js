/**
 * Montagem do plotter: canvas, laço de desenho, gestos, painéis e ações.
 */

import { Viewport } from '../core/viewport.js'
import { Store } from '../core/state.js'
import {
  formatBearing,
  formatClock,
  formatDistance,
  formatDuration,
  formatLat,
  formatLon,
  formatPosition,
  normalizeDeg,
  parseCoord,
  rhumbBearing,
  rhumbDistance,
} from '../core/geo.js'
import { RIO_GRANDE_CHART, PLACES, HOME_VIEW } from '../data/riogrande.js'
import { ATONS } from '../data/atons.js'
import { getPalette } from '../render/palette.js'
import { drawChart, drawGraticule, drawPlaces } from '../render/chart.js'
import { drawAtons, pickAton } from '../render/aton.js'
import { drawTrack, drawVessel, drawMob } from '../render/vessel.js'
import {
  drawAnchorWatch,
  drawRangeBearing,
  drawRoutes,
  drawWaypoints,
  pickWaypoint,
} from '../render/navlayer.js'
import { drawCursor, drawNorthArrow, drawScaleBar, drawWatermark } from '../render/hud.js'
import { TileLayer, TILE_SOURCES, drawGeoJson, drawRaster } from '../render/overlay.js'
import { PositionSource } from '../nav/position.js'
import { AlarmEngine, beep } from '../nav/alarms.js'
import { computeNavigation, shouldAdvanceLeg, toKnots } from '../nav/navigator.js'
import {
  createRoute,
  createWaypoint,
  insertOnNearestLeg,
  renumber,
  routeLegs,
} from '../nav/route.js'
import { downloadText, fromGpx, toGpx } from '../io/gpx.js'
import { boundsToPoints, geoJsonBounds, normalizeGeoJson } from '../io/geojson.js'
import { atonPanel, helpPanel, layersPanel, routesPanel, settingsPanel, sourcesPanel } from './panels.js'

const PALETTE_ORDER = ['dia', 'crepusculo', 'noite']

/** Nome do destino criado pelo botão de homem ao mar. */
const MOB_NAME = 'HOMEM AO MAR'

export class App {
  constructor(root) {
    this.root = root
    this.canvas = root.querySelector('#chart')
    this.ctx = this.canvas.getContext('2d')
    this.store = new Store()
    this.viewport = new Viewport(this.store.view)
    this.viewport.setZoom(this.store.view.zoom ?? HOME_VIEW.zoom)

    /** @type {import('../nav/navigator.js').Fix|null} */
    this.fix = null
    this.navigation = computeNavigation({ position: null, sog: 0, cog: NaN, heading: null }, null)
    this.position = new PositionSource((fix) => this.onFix(fix))
    this.alarms = new AlarmEngine()

    /** 'navegar' | 'rota' | 'regua' */
    this.mode = 'navegar'
    this.cursor = null
    this.ruler = null
    this.selectedAton = null
    this.selectedWaypoint = null
    this.panel = null
    this.needsDraw = true
    /** Navegação que estava ativa quando o MOB foi largado. */
    this.mobPreviousActive = null
    this.rasterInput = { nw: '', se: '' }
    this.tiles = {
      osm: new TileLayer(TILE_SOURCES.osm, () => this.requestDraw()),
      seamark: new TileLayer(TILE_SOURCES.seamark, () => this.requestDraw()),
    }

    this.bindCanvas()
    this.bindChrome()
    this.bindKeyboard()
    this.applyPaletteToCss()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.loop = this.loop.bind(this)
    requestAnimationFrame(this.loop)
    this.showDisclaimerIfNeeded()
  }

  /* ================================================================ *
   * Laço de desenho
   * ================================================================ */

  requestDraw() {
    this.needsDraw = true
  }

  resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.viewport.resize(w, h, dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.requestDraw()
  }

  loop(now) {
    this.position.tickSim(now, this.navigation)
    // As luzes piscam: acima de 8 Hz não se ganha nada e gasta bateria.
    if (this.store.settings.showLights && now - (this.lastLightTick || 0) > 120) {
      this.lastLightTick = now
      this.needsDraw = true
    }
    if (this.needsDraw) {
      this.needsDraw = false
      this.draw(now)
    }
    requestAnimationFrame(this.loop)
  }

  draw(now) {
    const { ctx, viewport } = this
    const palette = getPalette(this.store.settings.palette)
    const s = this.store.settings

    this.updateOrientation()

    ctx.clearRect(0, 0, viewport.width, viewport.height)

    if (s.layers.osm) this.tiles.osm.draw(ctx, viewport, 1)
    else {
      ctx.fillStyle = palette.noData
      ctx.fillRect(0, 0, viewport.width, viewport.height)
    }

    if (!s.layers.osm) {
      drawChart(ctx, viewport, palette, RIO_GRANDE_CHART, {
        safetyDepth: s.safetyDepth,
        tideOffset: s.tideOffset,
        showDepthShading: s.showDepthShading,
      })
    }

    if (this.store.raster && s.layers.raster) drawRaster(ctx, viewport, this.store.raster)
    if (s.layers.seamark) this.tiles.seamark.draw(ctx, viewport, 1)
    if (this.store.geojson && s.layers.geojson) {
      drawGeoJson(ctx, viewport, palette, this.store.geojson)
    }

    const ui = this.medirInterface()

    if (s.showGraticule) drawGraticule(ctx, viewport, palette)
    if (s.showPlaces && !s.layers.osm) {
      drawPlaces(ctx, viewport, palette, PLACES, ui.obstaculos)
    }

    drawAtons(ctx, viewport, palette, ATONS, {
      time: now / 1000,
      showLights: s.showLights,
      selectedId: this.selectedAton?.id,
    })

    drawTrack(ctx, viewport, palette, this.position.track)
    drawRoutes(ctx, viewport, palette, this.store.routes, this.store.active, {
      showLegLabels: s.showLegLabels,
      editing: this.selectedWaypoint?.id,
    })
    drawWaypoints(ctx, viewport, palette, this.store.waypoints, this.selectedWaypoint?.id)
    drawAnchorWatch(ctx, viewport, palette, this.alarms.anchor)

    if (this.ruler) {
      drawRangeBearing(ctx, viewport, palette, this.ruler.from, this.ruler.to)
    }

    if (this.fix?.position) {
      drawVessel(ctx, viewport, palette, this.fix, {
        loa: s.vessel.loa,
        beam: s.vessel.beam,
        cogVectorMinutes: s.cogVectorMinutes,
        accuracy: this.fix.accuracy || 0,
      })
    }
    drawMob(ctx, viewport, palette, this.store.mob)
    drawCursor(ctx, viewport, palette, this.cursor)

    drawScaleBar(ctx, viewport, palette, ui.rodape)
    drawNorthArrow(ctx, viewport, palette)
    if (!s.layers.osm) {
      drawWatermark(
        ctx,
        viewport,
        palette,
        'BASE DE REFERÊNCIA — NÃO É CARTA NÁUTICA',
        ui.rodape,
      )
    }

    this.renderDataBar()
    this.renderReadout()
  }

  /**
   * Onde a interface fica por cima da carta, em pixels de CSS — a mesma
   * unidade do viewport. A barra de dados muda de altura conforme a largura
   * da tela, e o painel entra e sai, então isto é medido a cada desenho em
   * vez de fixado; é uma leitura de layout por quadro, sobre meia dúzia de
   * elementos.
   *
   * `obstaculos` são as caixas que engolem topônimo; `rodape` é o espaço que
   * a barra de escala e o carimbo têm de evitar embaixo e à esquerda.
   */
  medirInterface() {
    const { height } = this.viewport
    const caixas = {}
    const obstaculos = []
    for (const seletor of ['.topbar', '.tools', '.databar', '.readout', '.alarms', '.panel']) {
      const el = this.root.querySelector(seletor)
      if (!el || el.hidden) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      caixas[seletor] = r
      obstaculos.push({ x0: r.left - 6, y0: r.top - 6, x1: r.right + 6, y1: r.bottom + 6 })
    }

    const barra = caixas['.databar']
    const bottom = barra ? Math.max(0, height - barra.top) : 74
    // A coluna de ferramentas só empurra a escala quando desce até a linha
    // dela — no computador ela fica no meio da tela e não atrapalha.
    const ferramentas = caixas['.tools']
    const alcanca = ferramentas && ferramentas.bottom > height - bottom - 44

    return { obstaculos, rodape: { bottom, left: alcanca ? ferramentas.right + 10 : 16 } }
  }

  updateOrientation() {
    const mode = this.store.settings.orientation
    if (mode === 'norte') {
      this.viewport.setRotation(0)
      return
    }
    const value = mode === 'proa' ? this.fix?.heading ?? this.fix?.cog : this.fix?.cog
    if (Number.isFinite(value)) this.viewport.setRotation(value)
  }

  /* ================================================================ *
   * Posição e navegação
   * ================================================================ */

  onFix(fix) {
    this.fix = fix
    if (!fix) {
      this.requestDraw()
      return
    }
    const s = this.store.settings
    this.navigation = computeNavigation(fix, this.store.active, {
      variation: s.variation,
      arrivalRadius: s.alarms.arrivalRadius,
    })

    // Avança a perna sozinho quando passa do waypoint.
    const active = this.store.active
    if (active?.route && !active.goto) {
      const legs = routeLegs(active.route)
      const leg = legs[active.legIndex]
      if (leg && shouldAdvanceLeg(fix, leg, s.alarms.arrivalRadius) && active.legIndex < legs.length - 1) {
        active.legIndex += 1
        this.store.commit()
      }
    }

    if (s.followShip) this.viewport.centerOn(fix.position)
    this.checkAlarms()
    this.requestDraw()
  }

  checkAlarms() {
    const ringing = this.alarms.evaluate(this.fix, this.navigation, this.store.settings.alarms)
    const host = this.root.querySelector('#alarms')
    const signature = ringing.map((a) => a.id).join('|')
    if (signature !== this.lastAlarmSignature) {
      this.lastAlarmSignature = signature
      host.innerHTML = ringing
        .map(
          (a) =>
            `<div class="alarm ${a.level}"><span>${a.text}</span><button data-ack="${a.id}">Silenciar</button></div>`
        )
        .join('')
      host.querySelectorAll('[data-ack]').forEach((btn) =>
        btn.addEventListener('click', () => {
          this.alarms.acknowledge(btn.dataset.ack)
          this.checkAlarms()
        })
      )
      if (ringing.length) beep(ringing.some((a) => a.level === 'perigo') ? 'perigo' : 'aviso')
    }
  }

  /* ================================================================ *
   * Barra de dados e leitura do cursor
   * ================================================================ */

  bearingSuffix() {
    return this.store.settings.bearingMode === 'magnetico' ? 'M' : 'V'
  }

  displayBearing(trueBearing) {
    if (!Number.isFinite(trueBearing)) return NaN
    return this.store.settings.bearingMode === 'magnetico'
      ? normalizeDeg(trueBearing - this.store.settings.variation)
      : trueBearing
  }

  renderDataBar() {
    const nav = this.navigation
    const fix = this.fix
    const suffix = this.bearingSuffix()
    const xteText = Number.isFinite(nav.xte)
      ? `${Math.abs(nav.xte) < 1000 ? `${Math.round(Math.abs(nav.xte))} m` : formatDistance(Math.abs(nav.xte))} ${nav.xte > 0 ? '◀' : '▶'}`
      : '--'
    const cells = [
      { label: 'SOG', value: fix ? toKnots(fix.sog).toFixed(1) : '--', unit: 'nós' },
      { label: 'COG', value: fix && Number.isFinite(fix.cog) ? formatBearing(this.displayBearing(fix.cog), suffix) : '---°' },
      {
        label: 'Posição',
        value: fix?.position ? formatPosition(fix.position) : 'sem posição',
        wide: true,
        small: true,
      },
      { label: 'Waypoint', value: nav.target ? nav.targetName : '—', small: true },
      { label: 'DTW', value: Number.isFinite(nav.dtw) ? formatDistance(nav.dtw) : '--' },
      { label: 'BTW', value: Number.isFinite(nav.btw) ? formatBearing(this.displayBearing(nav.btw), suffix) : '---°' },
      { label: 'XTE', value: xteText, warn: Math.abs(nav.xte) > this.store.settings.alarms.xteLimit },
      { label: 'TTG', value: formatDuration(nav.ttg) },
      { label: 'ETA', value: nav.eta ? formatClock(nav.eta) : '--:--' },
    ]
    const html = cells
      .map(
        (c) =>
          `<div class="cell${c.wide ? ' wide' : ''}${c.warn ? ' warn' : ''}"><u>${c.label}</u><b class="${c.small ? 'sm' : ''}">${c.value}${c.unit ? ` <span style="font-size:11px">${c.unit}</span>` : ''}</b></div>`
      )
      .join('')
    const bar = this.root.querySelector('#databar')
    if (bar.dataset.sig !== html) {
      bar.dataset.sig = html
      bar.innerHTML = html
    }
  }

  renderReadout() {
    const el = this.root.querySelector('#readout')
    const p = this.cursor
    if (!p) {
      el.innerHTML = `<b>Toque na carta</b><br />para medir e marcar`
      return
    }
    const lines = [
      `<b>Cursor</b> ${formatLat(p.lat)}`,
      `<b>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</b> ${formatLon(p.lon)}`,
    ]
    if (this.fix?.position) {
      const d = rhumbDistance(this.fix.position, p)
      const b = this.displayBearing(rhumbBearing(this.fix.position, p))
      lines.push(`<b>Do barco</b> ${formatBearing(b, this.bearingSuffix())} · ${formatDistance(d)}`)
    }
    el.innerHTML = lines.join('<br />')
  }

  /* ================================================================ *
   * Gestos na carta
   * ================================================================ */

  bindCanvas() {
    const canvas = this.canvas
    /** @type {Map<number, PointerEvent>} */
    const pointers = new Map()
    let lastPinch = null
    let dragging = null
    let moved = 0

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, e)
      moved = 0
      if (pointers.size === 1) {
        const hit = pickWaypoint(this.viewport, this.store.routes, this.store.waypoints, e.offsetX, e.offsetY)
        dragging = hit ? { kind: 'waypoint', ...hit } : { kind: 'pan', x: e.clientX, y: e.clientY }
        if (hit) {
          this.selectedWaypoint = hit.waypoint
          this.requestDraw()
        }
      }
    })

    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) {
        return
      }
      const prev = pointers.get(e.pointerId)
      pointers.set(e.pointerId, e)
      moved += Math.hypot(e.clientX - prev.clientX, e.clientY - prev.clientY)

      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()]
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        const cx = (a.offsetX + b.offsetX) / 2
        const cy = (a.offsetY + b.offsetY) / 2
        if (lastPinch) {
          const factor = dist / lastPinch.dist
          if (Number.isFinite(factor) && factor > 0) {
            this.viewport.zoomAround(Math.log2(factor), cx, cy)
          }
          this.viewport.panByPixels(cx - lastPinch.cx, cy - lastPinch.cy)
          this.store.settings.followShip = false
        }
        lastPinch = { dist, cx, cy }
        this.requestDraw()
        return
      }

      if (dragging?.kind === 'pan') {
        this.viewport.panByPixels(e.clientX - dragging.x, e.clientY - dragging.y)
        dragging.x = e.clientX
        dragging.y = e.clientY
        if (moved > 6) this.store.settings.followShip = false
        this.requestDraw()
      } else if (dragging?.kind === 'waypoint' && moved > 4) {
        const p = this.viewport.toLatLon(e.offsetX, e.offsetY)
        dragging.waypoint.lat = p.lat
        dragging.waypoint.lon = p.lon
        this.recomputeNavigation()
        this.requestDraw()
      }
    })

    const endPointer = (e) => {
      pointers.delete(e.pointerId)
      if (pointers.size < 2) lastPinch = null
      if (pointers.size === 0) {
        if (dragging?.kind === 'waypoint' && moved > 4) this.store.commit()
        if (moved < 6) this.onTap(e.offsetX, e.offsetY)
        dragging = null
      }
    }
    canvas.addEventListener('pointerup', endPointer)
    canvas.addEventListener('pointercancel', endPointer)

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.viewport.zoomAround(-e.deltaY * 0.0022, e.offsetX, e.offsetY)
        this.store.settings.followShip = false
        this.requestDraw()
      },
      { passive: false }
    )

    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  onTap(x, y) {
    const p = this.viewport.toLatLon(x, y)

    if (this.mode === 'rota') {
      this.appendRoutePoint(p)
      return
    }
    if (this.mode === 'regua') {
      this.ruler = { from: this.ruler?.from || this.fix?.position || p, to: p }
      this.cursor = p
      this.requestDraw()
      return
    }

    const aton = pickAton(this.viewport, ATONS, x, y)
    if (aton) {
      this.selectedAton = aton
      this.cursor = aton.p
      this.openPanel('sinal')
      this.requestDraw()
      return
    }

    this.selectedAton = null
    this.cursor = p
    this.showCursorCard(x, y, p)
    this.requestDraw()
  }

  /* ================================================================ *
   * Cartão do ponto tocado
   * ================================================================ */

  showCursorCard(x, y, p) {
    const host = this.root.querySelector('#card-host')
    const fromShip = this.fix?.position
      ? `${formatBearing(this.displayBearing(rhumbBearing(this.fix.position, p)), this.bearingSuffix())} · ${formatDistance(rhumbDistance(this.fix.position, p))} do barco`
      : 'sem posição do barco'
    host.innerHTML = `
      <div class="card" style="left:${Math.min(x + 14, this.viewport.width - 232)}px; top:${Math.min(y + 14, this.viewport.height - 190)}px">
        <h4>Ponto tocado</h4>
        <div class="mono">${formatPosition(p)}<br />${fromShip}</div>
        <div class="actions">
          <button class="btn" data-act="goto">Navegar até</button>
          <button class="btn" data-act="mark">Marca aqui</button>
          <button class="btn" data-act="insert">Inserir na rota</button>
          <button class="btn" data-act="measure">Medir daqui</button>
          <button class="btn ghost" data-act="close">Fechar</button>
        </div>
      </div>`
    host.querySelector('.card').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]')
      if (!btn) return
      switch (btn.dataset.act) {
        case 'goto': this.gotoPoint(p, 'Ponto'); break
        case 'mark': this.addWaypointAt(p); break
        case 'insert': this.insertIntoRoute(p); break
        case 'measure':
          this.ruler = { from: p, to: p }
          this.setMode('regua')
          break
      }
      this.closeCard()
      this.requestDraw()
    })
  }

  closeCard() {
    this.root.querySelector('#card-host').innerHTML = ''
  }

  /* ================================================================ *
   * Barra superior, ferramentas e teclado
   * ================================================================ */

  bindChrome() {
    const on = (id, fn) => this.root.querySelector(id).addEventListener('click', fn)
    on('#btn-palette', () => this.cyclePalette())
    on('#btn-layers', () => this.togglePanel('camadas'))
    on('#btn-routes', () => this.togglePanel('rotas'))
    on('#btn-settings', () => this.togglePanel('ajustes'))
    on('#panel-close', () => this.closePanel())
    on('#btn-center', () => this.centerOnShip())
    on('#btn-orient', () => this.cycleOrientation())
    on('#btn-zoom-in', () => this.zoomBy(0.6))
    on('#btn-zoom-out', () => this.zoomBy(-0.6))
    on('#btn-ruler', () => this.setMode(this.mode === 'regua' ? 'navegar' : 'regua'))
    on('#btn-addwp', () => this.setMode(this.mode === 'rota' ? 'navegar' : 'rota'))
    on('#btn-anchor', () => this.toggleAnchor())
    on('#btn-mob', () => this.dropMob())

    const dialog = this.root.ownerDocument.querySelector('#disclaimer')
    dialog.querySelector('#disclaimer-ok').addEventListener('click', () => {
      this.store.settings.disclaimerAccepted = true
      this.store.commit()
      dialog.hidden = true
    })
    dialog.querySelector('#disclaimer-help').addEventListener('click', () => {
      this.store.settings.disclaimerAccepted = true
      this.store.commit()
      dialog.hidden = true
      this.openPanel('fontes')
    })
    this.updateToolStates()
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      const key = e.key.toLowerCase()
      const actions = {
        c: () => this.centerOnShip(),
        o: () => this.cycleOrientation(),
        r: () => this.setMode(this.mode === 'regua' ? 'navegar' : 'regua'),
        w: () => this.setMode(this.mode === 'rota' ? 'navegar' : 'rota'),
        a: () => this.toggleAnchor(),
        m: () => this.dropMob(),
        p: () => this.cyclePalette(),
        '+': () => this.zoomBy(0.5),
        '=': () => this.zoomBy(0.5),
        '-': () => this.zoomBy(-0.5),
        escape: () => {
          this.setMode('navegar')
          this.closeCard()
          this.closePanel()
        },
      }
      const fn = actions[key]
      if (fn) {
        e.preventDefault()
        fn()
      }
    })
  }

  updateToolStates() {
    this.root.querySelector('#btn-ruler').classList.toggle('on', this.mode === 'regua')
    this.root.querySelector('#btn-addwp').classList.toggle('on', this.mode === 'rota')
    this.root.querySelector('#btn-anchor').classList.toggle('on', !!this.alarms.anchor)
    this.root.querySelector('#btn-center').classList.toggle('on', this.store.settings.followShip)
    const orient = { norte: 'N↑', rumo: 'R↑', proa: 'P↑' }
    this.root.querySelector('#btn-orient').textContent = orient[this.store.settings.orientation]
    const paletteBtn = this.root.querySelector('#btn-palette')
    const icon = { dia: '☀︎', crepusculo: '◐', noite: '☾' }
    paletteBtn.textContent = `${icon[this.store.settings.palette]} ${getPalette(this.store.settings.palette).name}`
  }

  setMode(mode) {
    this.mode = mode
    if (mode !== 'regua') this.ruler = this.mode === 'navegar' ? this.ruler : null
    this.closeCard()
    this.updateToolStates()
    this.requestDraw()
  }

  /* ================================================================ *
   * Ações
   * ================================================================ */

  cyclePalette() {
    const i = PALETTE_ORDER.indexOf(this.store.settings.palette)
    this.store.settings.palette = PALETTE_ORDER[(i + 1) % PALETTE_ORDER.length]
    this.applyPaletteToCss()
    this.store.commit()
    this.updateToolStates()
    this.requestDraw()
    if (this.panel) this.openPanel(this.panel)
  }

  applyPaletteToCss() {
    const ui = getPalette(this.store.settings.palette).ui
    const root = document.documentElement
    root.style.setProperty('--bg', ui.bg)
    root.style.setProperty('--panel', ui.panel)
    root.style.setProperty('--border', ui.border)
    root.style.setProperty('--text', ui.text)
    root.style.setProperty('--muted', ui.muted)
    root.style.setProperty('--accent', ui.accent)
    root.style.setProperty('--accent-text', ui.accentText)
    root.style.setProperty('--field', ui.field)
    root.style.setProperty('--shadow', ui.shadow)
  }

  cycleOrientation() {
    const order = ['norte', 'rumo', 'proa']
    const i = order.indexOf(this.store.settings.orientation)
    this.store.settings.orientation = order[(i + 1) % order.length]
    this.store.commit()
    this.updateToolStates()
    this.requestDraw()
  }

  zoomBy(delta) {
    this.viewport.setZoom(this.viewport.zoom + delta)
    this.requestDraw()
  }

  centerOnShip() {
    if (this.fix?.position) {
      this.viewport.centerOn(this.fix.position)
      this.store.settings.followShip = true
    } else {
      this.viewport.centerOn(HOME_VIEW)
      this.viewport.setZoom(HOME_VIEW.zoom)
    }
    this.store.commit()
    this.updateToolStates()
    this.requestDraw()
  }

  centerOn(p) {
    this.viewport.centerOn(p)
    this.store.settings.followShip = false
    this.requestDraw()
  }

  dropMob() {
    if (this.store.mob) {
      this.store.mob = null
      // Cancelar o MOB devolve a navegação que estava valendo antes dele.
      if (this.store.active?.goto?.name === MOB_NAME) {
        this.store.active = this.mobPreviousActive || null
      }
      this.mobPreviousActive = null
      this.recomputeNavigation()
    } else {
      const at = this.fix?.position || this.viewport.toLatLon(this.viewport.width / 2, this.viewport.height / 2)
      this.store.mob = { ...at, t: Date.now() }
      this.mobPreviousActive = this.store.active
      this.gotoPoint(at, MOB_NAME)
      beep('perigo')
    }
    this.store.commit()
    this.requestDraw()
  }

  toggleAnchor() {
    if (this.alarms.anchor) {
      this.alarms.setAnchor(null, 0)
    } else {
      const at = this.fix?.position || this.viewport.toLatLon(this.viewport.width / 2, this.viewport.height / 2)
      this.alarms.setAnchor(at, this.store.settings.alarms.anchorRadius)
    }
    this.updateToolStates()
    this.requestDraw()
  }

  /* ---------------------------------------------------------------- rotas */

  ensureRoute() {
    if (!this.store.active?.route) {
      const route = createRoute(`Rota ${this.store.routes.length + 1}`)
      this.store.routes.push(route)
      this.store.active = { route, legIndex: 0, goto: null }
    }
    return this.store.active.route
  }

  appendRoutePoint(p) {
    const route = this.ensureRoute()
    route.points.push(createWaypoint(p.lat, p.lon, `WP ${String(route.points.length + 1).padStart(2, '0')}`))
    renumber(route)
    this.recomputeNavigation()
    this.store.commit()
    if (this.panel === 'rotas') this.openPanel('rotas')
    this.requestDraw()
  }

  insertIntoRoute(p) {
    const route = this.ensureRoute()
    insertOnNearestLeg(route, createWaypoint(p.lat, p.lon))
    renumber(route)
    this.recomputeNavigation()
    this.store.commit()
    this.requestDraw()
  }

  newRoute() {
    const route = createRoute(`Rota ${this.store.routes.length + 1}`)
    this.store.routes.push(route)
    this.store.active = { route, legIndex: 0, goto: null }
    this.setMode('rota')
    this.store.commit()
    this.openPanel('rotas')
  }

  activateRoute(id) {
    const route = this.store.routes.find((r) => r.id === id)
    if (!route) return
    this.store.active = { route, legIndex: 0, goto: null }
    this.recomputeNavigation()
    this.store.commit()
    this.openPanel('rotas')
    this.requestDraw()
  }

  setLeg(index) {
    if (!this.store.active?.route) return
    this.store.active.legIndex = index
    this.recomputeNavigation()
    this.store.commit()
    this.openPanel('rotas')
    this.requestDraw()
  }

  stopNavigation() {
    this.store.active = null
    this.recomputeNavigation()
    this.store.commit()
    this.openPanel('rotas')
    this.requestDraw()
  }

  reverseRoute(id) {
    const route = this.store.routes.find((r) => r.id === id)
    if (!route) return
    route.points.reverse()
    renumber(route)
    if (this.store.active?.route?.id === id) this.store.active.legIndex = 0
    this.recomputeNavigation()
    this.store.commit()
    this.openPanel('rotas')
    this.requestDraw()
  }

  deleteRoute(id) {
    this.store.routes = this.store.routes.filter((r) => r.id !== id)
    if (this.store.active?.route?.id === id) this.store.active = null
    this.recomputeNavigation()
    this.store.commit()
    this.openPanel('rotas')
    this.requestDraw()
  }

  fitRoute(id) {
    const route = this.store.routes.find((r) => r.id === id)
    if (!route || route.points.length === 0) return
    this.viewport.fitBounds(route.points, 80)
    this.store.settings.followShip = false
    this.updateToolStates()
    this.requestDraw()
  }

  addWaypointAt(p, name) {
    const wp = createWaypoint(p.lat, p.lon, name)
    this.store.waypoints.push(wp)
    this.store.commit()
    if (this.panel === 'rotas') this.openPanel('rotas')
    this.requestDraw()
  }

  deleteWaypoint(id) {
    this.store.waypoints = this.store.waypoints.filter((w) => w.id !== id)
    this.store.commit()
    this.openPanel('rotas')
    this.requestDraw()
  }

  centerWaypoint(id) {
    const wp = this.store.waypoints.find((w) => w.id === id)
    if (wp) this.centerOn(wp)
  }

  gotoWaypoint(id) {
    const wp = this.store.waypoints.find((w) => w.id === id)
    if (wp) this.gotoPoint(wp, wp.name)
  }

  gotoPoint(p, name) {
    this.store.active = {
      route: null,
      legIndex: 0,
      goto: { lat: p.lat, lon: p.lon, name: name || 'destino' },
      gotoFrom: this.fix?.position || null,
    }
    this.recomputeNavigation()
    this.store.commit()
    this.requestDraw()
  }

  recomputeNavigation() {
    const s = this.store.settings
    this.navigation = computeNavigation(
      this.fix || { position: null, sog: 0, cog: NaN, heading: null },
      this.store.active,
      { variation: s.variation, arrivalRadius: s.alarms.arrivalRadius }
    )
  }

  /* ---------------------------------------------------------------- entrada e saída */

  exportGpx(trackOnly) {
    const gpx = toGpx({
      waypoints: trackOnly ? [] : this.store.waypoints,
      routes: trackOnly ? [] : this.store.routes,
      track: this.position.track,
    })
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
    downloadText(`rio-grande-${trackOnly ? 'derrota' : 'rotas'}-${stamp}.gpx`, gpx)
  }

  async importGpxFile(file) {
    try {
      const { waypoints, routes, tracks } = fromGpx(await file.text())
      this.store.waypoints.push(...waypoints)
      this.store.routes.push(...routes)
      if (tracks.length && this.position.track.length === 0) this.position.track = tracks[0]
      if (routes[0]?.points.length) {
        this.store.active = { route: routes[0], legIndex: 0, goto: null }
        this.viewport.fitBounds(routes[0].points, 80)
        this.store.settings.followShip = false
      }
      this.recomputeNavigation()
      this.store.commit()
      this.openPanel('rotas')
      this.requestDraw()
    } catch (err) {
      alert(`Não consegui ler o GPX: ${err.message}`)
    }
  }

  async loadGeoJsonFile(file) {
    try {
      this.store.geojson = normalizeGeoJson(await file.text())
      this.store.geojsonName = file.name
      this.fitGeoJson()
      this.openPanel('camadas')
    } catch (err) {
      alert(`Não consegui ler o GeoJSON: ${err.message}`)
    }
  }

  fitGeoJson() {
    const b = geoJsonBounds(this.store.geojson)
    if (b) {
      this.viewport.fitBounds(boundsToPoints(b), 60)
      this.store.settings.followShip = false
    }
    this.requestDraw()
  }

  loadRasterFile(file) {
    const img = new Image()
    img.onload = () => {
      this.store.raster = { image: img, name: file.name, opacity: 0.85, points: [] }
      this.openPanel('camadas')
      this.requestDraw()
    }
    img.onerror = () => alert('Não consegui abrir a imagem.')
    img.src = URL.createObjectURL(file)
  }

  /** Encaixa a carta raster pelos cantos noroeste e sudeste. */
  applyRasterCorners(nwText, seText) {
    const raster = this.store.raster
    if (!raster) return false
    const nw = splitCoordPair(nwText)
    const se = splitCoordPair(seText)
    if (!nw || !se) return false
    this.rasterInput = { nw: nwText, se: seText }
    raster.points = [
      { px: 0, py: 0, lat: nw.lat, lon: nw.lon },
      { px: raster.image.naturalWidth, py: raster.image.naturalHeight, lat: se.lat, lon: se.lon },
    ]
    this.viewport.fitBounds(
      [
        { lat: nw.lat, lon: nw.lon },
        { lat: se.lat, lon: se.lon },
      ],
      40
    )
    this.store.settings.followShip = false
    this.requestDraw()
    return true
  }

  /* ---------------------------------------------------------------- fonte de posição */

  setPositionSource(mode) {
    if (mode === 'gps') this.position.startGps()
    else if (mode === 'sim') {
      const at =
        this.fix?.position || this.viewport.toLatLon(this.viewport.width / 2, this.viewport.height / 2)
      this.position.startSim(at)
    } else {
      this.position.stop()
      this.fix = null
    }
    this.openPanel('ajustes')
    this.requestDraw()
  }

  moveSimHere() {
    const at = this.viewport.toLatLon(this.viewport.width / 2, this.viewport.height / 2)
    this.position.sim.lat = at.lat
    this.position.sim.lon = at.lon
    this.requestDraw()
  }

  clearTrack() {
    this.position.clearTrack()
    this.openPanel('rotas')
    this.requestDraw()
  }

  resetAll() {
    if (!confirm('Apagar rotas, marcas e ajustes deste aparelho?')) return
    this.store.reset()
    this.position.clearTrack()
    this.applyPaletteToCss()
    this.openPanel('ajustes')
    this.requestDraw()
  }

  /* ================================================================ *
   * Painéis
   * ================================================================ */

  openPanel(name) {
    this.panel = name
    const builders = {
      camadas: () => layersPanel(this),
      rotas: () => routesPanel(this),
      ajustes: () => settingsPanel(this),
      ajuda: () => helpPanel(),
      fontes: () => sourcesPanel(),
      sinal: () => (this.selectedAton ? atonPanel(this, this.selectedAton) : helpPanel()),
    }
    const built = (builders[name] || builders.ajuda)()
    const panel = this.root.querySelector('#panel')
    const body = this.root.querySelector('#panel-body')
    this.root.querySelector('#panel-title').textContent = built.title
    body.innerHTML = built.html
    this.wireCommonInputs(body)
    built.wire(body)
    panel.classList.add('open')
  }

  togglePanel(name) {
    if (this.panel === name && this.root.querySelector('#panel').classList.contains('open')) {
      this.closePanel()
    } else {
      this.openPanel(name)
    }
  }

  closePanel() {
    this.root.querySelector('#panel').classList.remove('open')
    this.panel = null
  }

  /** Liga os campos genéricos (`data-toggle`, `data-number`, `data-select`). */
  wireCommonInputs(body) {
    body.querySelectorAll('[data-toggle]').forEach((el) =>
      el.addEventListener('change', () => {
        setPath(this.store.settings, el.dataset.toggle, el.checked)
        this.store.commit()
        this.updateToolStates()
        this.requestDraw()
      })
    )
    body.querySelectorAll('[data-number]').forEach((el) =>
      el.addEventListener('change', () => {
        const value = Number(el.value)
        if (Number.isFinite(value)) {
          setPath(this.store.settings, el.dataset.number, value)
          this.recomputeNavigation()
          this.store.commit()
          this.requestDraw()
        }
      })
    )
    body.querySelectorAll('[data-select]').forEach((el) =>
      el.addEventListener('change', () => {
        setPath(this.store.settings, el.dataset.select, el.value)
        if (el.dataset.select === 'palette') this.applyPaletteToCss()
        this.store.commit()
        this.updateToolStates()
        this.requestDraw()
      })
    )
  }

  showDisclaimerIfNeeded() {
    const dialog = document.querySelector('#disclaimer')
    dialog.hidden = this.store.settings.disclaimerAccepted === true
  }
}

/* ------------------------------------------------------------------ *
 * Auxiliares
 * ------------------------------------------------------------------ */

function setPath(target, path, value) {
  const keys = path.split('.')
  let obj = target
  for (const key of keys.slice(0, -1)) obj = obj[key]
  obj[keys.at(-1)] = value
}

/** "32 05.0 S, 052 12.0 W" → { lat, lon } */
function splitCoordPair(text) {
  if (!text) return null
  const parts = String(text).split(/[,;]/)
  if (parts.length < 2) return null
  const lat = parseCoord(parts[0])
  const lon = parseCoord(parts[1])
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return { lat, lon }
}
