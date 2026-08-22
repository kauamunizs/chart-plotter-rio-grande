/**
 * Conteúdo dos painéis laterais: camadas, rotas, ajustes, sinal e ajuda.
 *
 * Cada painel devolve HTML e uma função que liga os eventos. O app injeta e
 * chama — assim o painel não precisa saber nada do ciclo de desenho.
 */

import { TILE_SOURCES } from '../render/overlay.js'
import { formatBearing, formatDistance, formatDuration, formatPosition } from '../core/geo.js'
import { routeDistance, routeDuration, routeLegs } from '../nav/route.js'
import { lightLabel } from '../data/atons.js'
import { DATA_SOURCES, PORT_FACTS } from '../data/riogrande.js'
import { summarize } from '../io/geojson.js'
import { toKnots } from '../nav/navigator.js'

const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const checkbox = (path, label, checked, hint) => `
  <div class="row">
    <label for="cb-${path}">${label}${hint ? `<small>${hint}</small>` : ''}</label>
    <input type="checkbox" id="cb-${path}" data-toggle="${path}" ${checked ? 'checked' : ''} />
  </div>`

const number = (path, label, value, { min, max, step = 1, unit = '', hint } = {}) => `
  <div class="row">
    <label for="nf-${path}">${label}${hint ? `<small>${hint}</small>` : ''}</label>
    <input type="number" id="nf-${path}" data-number="${path}" value="${value}"
      ${min !== undefined ? `min="${min}"` : ''} ${max !== undefined ? `max="${max}"` : ''} step="${step}" />
    ${unit ? `<span class="val">${unit}</span>` : ''}
  </div>`

/* ================================================================== *
 * Camadas
 * ================================================================== */

export function layersPanel(app) {
  const s = app.store.settings
  const raster = app.store.raster
  const html = `
    <div class="group">
      <h3>Base embutida</h3>
      <p class="hint">
        Linha de costa real (GSHHS ~1:250.000). <b>Sem sondagens e sem
        sinalização do canal</b> — veja Fontes e precisão.
      </p>
      ${checkbox('showDepthShading', 'Áreas de profundidade', s.showDepthShading, 'Só desenha se você importar dado com sondas')}
      ${checkbox('showPlaces', 'Topônimos', s.showPlaces)}
      ${checkbox('showLights', 'Luzes piscando', s.showLights, 'Ritmo animado dos sinais com característica conhecida')}
      ${checkbox('showGraticule', 'Grade de lat/long', s.showGraticule)}
      ${checkbox('showLegLabels', 'Rumo e distância nas pernas', s.showLegLabels)}
    </div>

    <div class="group">
      <h3>Carta raster oficial</h3>
      <p class="hint">
        Baixe a folha da carta em
        <b>marinha.mil.br/chm/dados-do-segnav/cartas-raster</b> (cartas 2101,
        2102 e 2110 cobrem o Rio Grande), exporte como PNG/JPG e carregue aqui.
        Informe as coordenadas dos cantos e a imagem se encaixa na projeção.
      </p>
      <div class="row">
        <label for="raster-file">Imagem da carta</label>
        <input type="file" id="raster-file" accept="image/*" style="width:150px" />
      </div>
      ${
        raster
          ? `
      <div class="item"><div class="grow"><b>${esc(raster.name)}</b>
        <small>${raster.image.naturalWidth}×${raster.image.naturalHeight} px</small></div>
        <button data-act="raster-remove" title="Remover">✕</button></div>
      <div class="row"><label for="raster-nw">Canto NO (lat, long)</label>
        <input type="text" id="raster-nw" value="${esc(app.rasterInput.nw)}" placeholder="32 05.0 S, 052 12.0 W" /></div>
      <div class="row"><label for="raster-se">Canto SE (lat, long)</label>
        <input type="text" id="raster-se" value="${esc(app.rasterInput.se)}" placeholder="32 15.0 S, 051 58.0 W" /></div>
      <div class="row"><label for="raster-op">Opacidade</label>
        <input type="range" id="raster-op" min="10" max="100" value="${Math.round((raster.opacity ?? 0.85) * 100)}" /></div>
      <button class="btn wide" data-act="raster-apply">Encaixar na carta</button>
      <p class="hint" id="raster-msg"></p>`
          : '<p class="hint">Nenhuma carta raster carregada.</p>'
      }
    </div>

    <div class="group">
      <h3>Camada importada (GeoJSON)</h3>
      <div class="row">
        <label for="geojson-file">Arquivo .geojson</label>
        <input type="file" id="geojson-file" accept=".geojson,.json,application/geo+json,application/json" style="width:150px" />
      </div>
      ${
        app.store.geojson
          ? `<div class="item"><div class="grow"><b>${esc(app.store.geojsonName)}</b>
              <small>${esc(summarize(app.store.geojson))}</small></div>
              <button data-act="geojson-remove">✕</button></div>
             <button class="btn wide" data-act="geojson-fit">Enquadrar</button>`
          : '<p class="hint">Recorte do OpenStreetMap, saída do QGIS, sondagens próprias — tudo que estiver em GeoJSON aparece por cima da carta.</p>'
      }
    </div>

    <div class="group">
      <h3>Mosaicos online</h3>
      <p class="hint">Precisam de internet. Ficam por baixo da carta embutida.</p>
      ${checkbox('layers.osm', TILE_SOURCES.osm.label, s.layers.osm)}
      ${checkbox('layers.seamark', TILE_SOURCES.seamark.label, s.layers.seamark, 'Sinalização levantada pela comunidade — é o que há de boias aqui, mas não é oficial')}
    </div>`

  return {
    title: 'Camadas',
    html,
    wire(el) {
      el.querySelector('#raster-file')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0]
        if (file) app.loadRasterFile(file)
      })
      el.querySelector('#geojson-file')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0]
        if (file) app.loadGeoJsonFile(file)
      })
      el.querySelector('#raster-op')?.addEventListener('input', (e) => {
        if (app.store.raster) app.store.raster.opacity = Number(e.target.value) / 100
        app.requestDraw()
      })
      el.querySelector('[data-act="raster-apply"]')?.addEventListener('click', () => {
        const nw = el.querySelector('#raster-nw').value
        const se = el.querySelector('#raster-se').value
        const msg = el.querySelector('#raster-msg')
        const ok = app.applyRasterCorners(nw, se)
        msg.textContent = ok
          ? 'Carta encaixada. Confira contra pontos conhecidos antes de confiar.'
          : 'Não entendi as coordenadas. Use algo como "32 05.0 S, 052 12.0 W".'
      })
      el.querySelector('[data-act="raster-remove"]')?.addEventListener('click', () => {
        app.store.raster = null
        app.openPanel('camadas')
        app.requestDraw()
      })
      el.querySelector('[data-act="geojson-remove"]')?.addEventListener('click', () => {
        app.store.geojson = null
        app.store.geojsonName = ''
        app.openPanel('camadas')
        app.requestDraw()
      })
      el.querySelector('[data-act="geojson-fit"]')?.addEventListener('click', () => app.fitGeoJson())
    },
  }
}

/* ================================================================== *
 * Rotas
 * ================================================================== */

export function routesPanel(app) {
  const store = app.store
  const active = store.active?.route
  const speed = Math.max(1, toKnots(app.fix?.sog || 0)) || 6

  const routeItems = store.routes.length
    ? store.routes
        .map((r) => {
          const dist = routeDistance(r)
          const dur = routeDuration(r, speed)
          return `
      <div class="item ${active?.id === r.id ? 'active' : ''}">
        <div class="grow">
          <b>${esc(r.name)}</b>
          <small>${r.points.length} pontos · ${formatDistance(dist)} · ${formatDuration(dur)} a ${speed.toFixed(0)} nós</small>
        </div>
        <button data-act="activate" data-id="${r.id}" title="Ativar">▶</button>
        <button data-act="fit" data-id="${r.id}" title="Enquadrar">⤢</button>
        <button data-act="reverse" data-id="${r.id}" title="Inverter">⇅</button>
        <button data-act="delete-route" data-id="${r.id}" title="Apagar">✕</button>
      </div>`
        })
        .join('')
    : '<p class="hint">Nenhuma rota. Toque em ⚑ na barra de ferramentas e vá clicando na carta pra traçar.</p>'

  const legRows = active
    ? routeLegs(active)
        .map(
          (leg, i) => `
      <div class="item ${store.active.legIndex === i ? 'active' : ''}">
        <div class="grow"><b>${esc(leg.from.name)} → ${esc(leg.to.name)}</b>
          <small>${formatBearing(leg.bearing)} · ${formatDistance(leg.distance)}</small></div>
        <button data-act="goto-leg" data-index="${i}" title="Navegar esta perna">▶</button>
      </div>`
        )
        .join('')
    : ''

  const wpItems = store.waypoints.length
    ? store.waypoints
        .map(
          (w) => `
      <div class="item">
        <div class="grow"><b>${esc(w.name)}</b><small>${formatPosition(w)}</small></div>
        <button data-act="goto-wp" data-id="${w.id}" title="Ir para">▶</button>
        <button data-act="center-wp" data-id="${w.id}" title="Centrar">⌖</button>
        <button data-act="delete-wp" data-id="${w.id}" title="Apagar">✕</button>
      </div>`
        )
        .join('')
    : '<p class="hint">Nenhuma marca. Toque na carta e escolha “Marca aqui”.</p>'

  const track = app.position.track
  const html = `
    <div class="group">
      <h3>Rotas</h3>
      <div class="list">${routeItems}</div>
      <div class="chips" style="margin-top:10px">
        <button class="chip" data-act="new-route">Nova rota</button>
        <button class="chip" data-act="import-gpx">Importar GPX</button>
        <button class="chip" data-act="export-gpx">Exportar GPX</button>
        ${store.active ? '<button class="chip" data-act="stop-nav">Parar navegação</button>' : ''}
      </div>
      <input type="file" id="gpx-file" accept=".gpx,application/gpx+xml" hidden />
    </div>

    ${
      active
        ? `<div class="group">
             <h3>Pernas de “${esc(active.name)}”</h3>
             <div class="list">${legRows || '<p class="hint">Rota com um ponto só.</p>'}</div>
           </div>`
        : ''
    }

    <div class="group">
      <h3>Marcas</h3>
      <div class="list">${wpItems}</div>
    </div>

    <div class="group">
      <h3>Derrota gravada</h3>
      <div class="row">
        <label for="cb-rec">Gravando<small>${track.length} pontos · ${app.position.trackDistanceNm().toFixed(2)} M</small></label>
        <input type="checkbox" id="cb-rec" ${app.position.recording ? 'checked' : ''} />
      </div>
      <div class="chips">
        <button class="chip" data-act="clear-track">Limpar derrota</button>
        <button class="chip" data-act="export-track">Exportar derrota</button>
      </div>
    </div>`

  return {
    title: 'Rotas e marcas',
    html,
    wire(el) {
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-act]')
        if (!btn) return
        const id = btn.dataset.id
        switch (btn.dataset.act) {
          case 'activate': app.activateRoute(id); break
          case 'fit': app.fitRoute(id); break
          case 'reverse': app.reverseRoute(id); break
          case 'delete-route': app.deleteRoute(id); break
          case 'goto-leg': app.setLeg(Number(btn.dataset.index)); break
          case 'goto-wp': app.gotoWaypoint(id); break
          case 'center-wp': app.centerWaypoint(id); break
          case 'delete-wp': app.deleteWaypoint(id); break
          case 'new-route': app.newRoute(); break
          case 'stop-nav': app.stopNavigation(); break
          case 'import-gpx': el.querySelector('#gpx-file').click(); break
          case 'export-gpx': app.exportGpx(false); break
          case 'export-track': app.exportGpx(true); break
          case 'clear-track': app.clearTrack(); break
        }
      })
      el.querySelector('#gpx-file')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0]
        if (file) app.importGpxFile(file)
      })
      el.querySelector('#cb-rec')?.addEventListener('change', (e) => {
        app.position.recording = e.target.checked
        app.openPanel('rotas')
      })
    },
  }
}

/* ================================================================== *
 * Ajustes
 * ================================================================== */

export function settingsPanel(app) {
  const s = app.store.settings
  const sim = app.position.sim
  const html = `
    <div class="group">
      <h3>Posição</h3>
      <div class="chips">
        <button class="chip ${app.position.mode === 'gps' ? 'on' : ''}" data-act="src-gps">GPS do aparelho</button>
        <button class="chip ${app.position.mode === 'sim' ? 'on' : ''}" data-act="src-sim">Simulador</button>
        <button class="chip ${app.position.mode === 'off' ? 'on' : ''}" data-act="src-off">Desligado</button>
      </div>
      ${app.position.error ? `<p class="hint" style="color:var(--danger)">${esc(app.position.error)}</p>` : ''}
      ${
        app.position.mode === 'sim'
          ? `
        <div class="row"><label for="sim-hdg">Proa</label>
          <input type="number" id="sim-hdg" value="${Math.round(sim.heading)}" min="0" max="359" step="1" /><span class="val">°</span></div>
        <div class="row"><label for="sim-spd">Velocidade</label>
          <input type="number" id="sim-spd" value="${sim.speedKnots}" min="0" max="30" step="0.5" /><span class="val">nós</span></div>
        <div class="row"><label for="sim-rud">Leme<small>negativo cai pra bombordo</small></label>
          <input type="range" id="sim-rud" min="-25" max="25" step="1" value="${sim.rudder}" /></div>
        <div class="row"><label for="sim-ap">Piloto automático<small>segue o waypoint ativo</small></label>
          <input type="checkbox" id="sim-ap" ${sim.autopilot ? 'checked' : ''} /></div>
        <button class="btn wide" data-act="sim-here">Reposicionar no centro da tela</button>`
          : ''
      }
    </div>

    <div class="group">
      <h3>Apresentação</h3>
      <div class="row"><label for="sel-palette">Paleta</label>
        <select id="sel-palette" data-select="palette">
          <option value="dia" ${s.palette === 'dia' ? 'selected' : ''}>Dia</option>
          <option value="crepusculo" ${s.palette === 'crepusculo' ? 'selected' : ''}>Crepúsculo</option>
          <option value="noite" ${s.palette === 'noite' ? 'selected' : ''}>Noite</option>
        </select></div>
      <div class="row"><label for="sel-orient">Orientação</label>
        <select id="sel-orient" data-select="orientation">
          <option value="norte" ${s.orientation === 'norte' ? 'selected' : ''}>Norte acima</option>
          <option value="rumo" ${s.orientation === 'rumo' ? 'selected' : ''}>Rumo acima</option>
          <option value="proa" ${s.orientation === 'proa' ? 'selected' : ''}>Proa acima</option>
        </select></div>
      ${checkbox('followShip', 'Acompanhar o barco', s.followShip)}
      <div class="row"><label for="sel-brg">Rumos em</label>
        <select id="sel-brg" data-select="bearingMode">
          <option value="verdadeiro" ${s.bearingMode === 'verdadeiro' ? 'selected' : ''}>Verdadeiro</option>
          <option value="magnetico" ${s.bearingMode === 'magnetico' ? 'selected' : ''}>Magnético</option>
        </select></div>
      ${number('variation', 'Declinação magnética', s.variation, { min: -30, max: 30, step: 0.1, unit: '°', hint: 'Oeste é negativa. Confira na carta do ano.' })}
      ${number('cogVectorMinutes', 'Vetor de rumo', s.cogVectorMinutes, { min: 1, max: 30, unit: 'min' })}
    </div>

    <div class="group">
      <h3>Embarcação e sonda</h3>
      <div class="row"><label for="vessel-name">Nome</label>
        <input type="text" id="vessel-name" value="${esc(s.vessel.name)}" /></div>
      ${number('vessel.loa', 'Comprimento', s.vessel.loa, { min: 2, max: 400, step: 0.5, unit: 'm' })}
      ${number('vessel.beam', 'Boca', s.vessel.beam, { min: 1, max: 60, step: 0.5, unit: 'm' })}
      ${number('vessel.draft', 'Calado', s.vessel.draft, { min: 0.2, max: 25, step: 0.1, unit: 'm' })}
      ${number('safetyDepth', 'Profundidade de segurança', s.safetyDepth, { min: 0.5, max: 40, step: 0.5, unit: 'm', hint: 'Abaixo disso a água aparece como perigo' })}
      ${number('tideOffset', 'Correção de maré', s.tideOffset, { min: -3, max: 3, step: 0.1, unit: 'm', hint: 'Some a altura da maré prevista às sondas da carta' })}
    </div>

    <div class="group">
      <h3>Alarmes</h3>
      ${checkbox('alarms.xteAlarm', 'Fora da derrota', s.alarms.xteAlarm)}
      ${number('alarms.xteLimit', 'Limite de desvio', s.alarms.xteLimit, { min: 5, max: 2000, step: 5, unit: 'm' })}
      ${checkbox('alarms.arrivalAlarm', 'Chegada ao waypoint', s.alarms.arrivalAlarm)}
      ${number('alarms.arrivalRadius', 'Raio de chegada', s.alarms.arrivalRadius, { min: 10, max: 2000, step: 10, unit: 'm' })}
      ${checkbox('alarms.speedAlarm', 'Velocidade máxima', s.alarms.speedAlarm)}
      ${number('alarms.speedLimit', 'Limite', s.alarms.speedLimit, { min: 1, max: 40, step: 0.5, unit: 'nós' })}
      ${number('alarms.anchorRadius', 'Raio do fundeio', s.alarms.anchorRadius, { min: 10, max: 500, step: 5, unit: 'm' })}
    </div>

    <div class="group">
      <h3>Sobre</h3>
      <div class="warnbox">
        A base embutida é linha de costa de referência, <strong>sem sondagens e
        sem sinalização do canal</strong>. Para navegar, use as cartas oficiais
        2101, 2102 e 2110 da DHN/CHM e os Avisos aos Navegantes.
      </div>
      <div class="chips" style="margin-top:10px">
        <button class="chip" data-act="sources">Fontes e precisão</button>
        <button class="chip" data-act="help">Ajuda e atalhos</button>
        <button class="chip" data-act="reset">Restaurar padrões</button>
      </div>
    </div>`

  return {
    title: 'Ajustes',
    html,
    wire(el) {
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-act]')
        if (!btn) return
        switch (btn.dataset.act) {
          case 'src-gps': app.setPositionSource('gps'); break
          case 'src-sim': app.setPositionSource('sim'); break
          case 'src-off': app.setPositionSource('off'); break
          case 'sim-here': app.moveSimHere(); break
          case 'sources': app.openPanel('fontes'); break
          case 'help': app.openPanel('ajuda'); break
          case 'reset': app.resetAll(); break
        }
      })
      el.querySelector('#vessel-name')?.addEventListener('change', (e) => {
        app.store.settings.vessel.name = e.target.value
        app.store.commit()
      })
      el.querySelector('#sim-hdg')?.addEventListener('input', (e) => {
        app.position.sim.heading = Number(e.target.value) || 0
      })
      el.querySelector('#sim-spd')?.addEventListener('input', (e) => {
        app.position.sim.speedKnots = Number(e.target.value) || 0
      })
      el.querySelector('#sim-rud')?.addEventListener('input', (e) => {
        app.position.sim.rudder = Number(e.target.value) || 0
      })
      el.querySelector('#sim-ap')?.addEventListener('change', (e) => {
        app.position.sim.autopilot = e.target.checked
        if (!e.target.checked) app.position.sim.rudder = 0
      })
    },
  }
}

/* ================================================================== *
 * Sinal selecionado
 * ================================================================== */

export function atonPanel(app, aton) {
  const rows = [
    ['Posição', formatPosition(aton.p)],
    aton.light ? ['Característica', lightLabel(aton.light)] : null,
    ['Tipo', typeLabel(aton.type)],
    ['Fonte do dado', aton.fonte],
  ].filter(Boolean)

  const html = `
    <div class="group">
      <h3>${esc(aton.id)}</h3>
      <div class="list">
        ${rows.map(([k, v]) => `<div class="item"><div class="grow"><b>${esc(v)}</b><small>${esc(k)}</small></div></div>`).join('')}
      </div>
      ${aton.note ? `<p class="hint">${esc(aton.note)}</p>` : ''}
      ${
        /oficial/.test(aton.fonte) && !/secundária/.test(aton.fonte)
          ? ''
          : `<div class="warnbox" style="margin-top:10px">
              <strong>Não identifique este sinal só por aqui.</strong> A posição
              e a característica vêm de fonte secundária. Confirme na Lista de
              Faróis da DHN e na carta oficial.</div>`
      }
      <div class="chips" style="margin-top:12px">
        <button class="chip" data-act="center">Centrar</button>
        <button class="chip" data-act="goto">Navegar até aqui</button>
        <button class="chip" data-act="mark">Criar marca</button>
      </div>
    </div>`

  return {
    title: aton.name,
    html,
    wire(el) {
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-act]')
        if (!btn) return
        if (btn.dataset.act === 'center') app.centerOn(aton.p)
        if (btn.dataset.act === 'goto') app.gotoPoint(aton.p, aton.name)
        if (btn.dataset.act === 'mark') app.addWaypointAt(aton.p, aton.name)
      })
    },
  }
}

const TYPE_LABELS = {
  'lateral-port': 'Lateral de bombordo (verde) — IALA B',
  'lateral-starboard': 'Lateral de boreste (vermelha) — IALA B',
  'beacon-port': 'Farolete lateral de bombordo',
  'beacon-starboard': 'Farolete lateral de boreste',
  'safe-water': 'Águas seguras',
  'isolated-danger': 'Perigo isolado',
  'cardinal-north': 'Cardinal norte',
  'cardinal-east': 'Cardinal leste',
  'cardinal-south': 'Cardinal sul',
  'cardinal-west': 'Cardinal oeste',
  lighthouse: 'Farol',
  pilot: 'Ponto de embarque de prático',
  special: 'Sinal especial',
}
const typeLabel = (t) => TYPE_LABELS[t] || t

/* ================================================================== *
 * Fontes e precisão
 * ================================================================== */

export function sourcesPanel() {
  const html = `
    <div class="group">
      <div class="warnbox">
        <strong>Esta base não é carta náutica.</strong> Ela existe para dar
        contexto ao plotter. O que não tinha fonte utilizável ficou de fora —
        sondagens, boias do canal, limites dragados, cais e fundeadouros
        <strong>não estão aqui</strong>. Para navegar: carta oficial da DHN/CHM
        em dia, Lista de Faróis e Avisos aos Navegantes.
      </div>
    </div>

    <div class="group">
      <h3>De onde vem cada camada</h3>
      <div class="list">
        ${DATA_SOURCES.map(
          (d) => `
          <div class="item"><div class="grow">
            <b>${esc(d.camada)}</b>
            <small>${esc(d.fonte)}</small>
            <small>${esc(d.autoria)} · ${esc(d.precisao)}</small>
          </div></div>`
        ).join('')}
      </div>
    </div>

    <div class="group">
      <h3>Dados publicados do porto</h3>
      <div class="list">
        ${PORT_FACTS.map(
          (f) => `
          <div class="item"><div class="grow">
            <b>${esc(f.value)}</b>
            <small>${esc(f.label)} · ${esc(f.fonte)}</small>
          </div></div>`
        ).join('')}
      </div>
      <p class="hint">
        Números de divulgação, não levantamento hidrográfico. Profundidade
        muda com dragagem e assoreamento — confirme no aviso vigente.
      </p>
    </div>`
  return { title: 'Fontes e precisão', html, wire() {} }
}

/* ================================================================== *
 * Ajuda
 * ================================================================== */

export function helpPanel() {
  const html = `
    <div class="group">
      <h3>Como se usa</h3>
      <p class="hint">
        Arraste pra mover, role ou pince pra aproximar. Um toque na carta abre o
        cartão do ponto — de lá dá pra navegar até ele, criar marca, medir ou
        inserir na rota. Um toque num sinal abre a ficha dele.
      </p>
    </div>
    <div class="group">
      <h3>Atalhos</h3>
      <div class="list">
        ${[
          ['C', 'centrar no barco'],
          ['O', 'alternar norte / rumo / proa acima'],
          ['R', 'régua de marcação e distância'],
          ['W', 'modo traçar rota'],
          ['A', 'largar / suspender o ferro'],
          ['M', 'homem ao mar'],
          ['P', 'trocar a paleta'],
          ['+ / −', 'zoom'],
          ['Esc', 'sair do modo atual'],
        ]
          .map(([k, v]) => `<div class="item"><div class="grow"><b>${k}</b><small>${v}</small></div></div>`)
          .join('')}
      </div>
    </div>
    <div class="group">
      <h3>Usar a carta oficial</h3>
      <p class="hint">
        1. Baixe a carta raster em marinha.mil.br/chm/dados-do-segnav/cartas-raster
        (2101 pro porto, 2110 pras proximidades).<br />
        2. Abra o arquivo BSB/KAP ou GeoTIFF e exporte a área útil como PNG.<br />
        3. Camadas → Carta raster → escolha a imagem.<br />
        4. Digite a latitude e a longitude dos cantos noroeste e sudeste do
        recorte e toque em “Encaixar na carta”.<br />
        5. Confira o encaixe contra pontos conhecidos — a ponta de um molhe, um
        farolete — antes de confiar na sobreposição.
      </p>
    </div>
    <div class="group">
      <h3>O que é e o que não é</h3>
      <div class="warnbox">
        Este app é um plotter: ele traça, mede, acompanha e alarma. A base que
        vem junto é linha de costa de referência — <strong>sem sondagens, sem
        boias e sem canal dragado</strong>, e não tem valor de carta náutica.
        Navegação real exige carta oficial da DHN/CHM em dia, Lista de Faróis,
        Avisos aos Navegantes e as normas da Capitania dos Portos do RS.
      </div>
    </div>`
  return { title: 'Ajuda', html, wire() {} }
}
