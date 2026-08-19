/**
 * Carta esquemática da Barra e do Porto do Rio Grande (RS).
 *
 * ⚠ ATENÇÃO — ESTE DADO NÃO É CARTA NÁUTICA OFICIAL.
 *
 * A geometria aqui é um ESBOÇO georreferenciado, montado pra dar contexto ao
 * plotter (o que é terra, onde corre o canal, onde ficam os molhes e o porto).
 * Ela NÃO substitui as cartas 2101 (Porto do Rio Grande, 1:25.000), 2110
 * (Proximidades do Porto do Rio Grande, 1:50.000) e 2102, nem os Avisos aos
 * Navegantes da DHN/CHM. As sondagens são indicativas, não são levantamento
 * hidrográfico.
 *
 * O que está ancorado em fonte pública:
 *   • ponto de espera do prático ZP-19 — 32°14'31"S 051°56'34"W (NPCP-CPRS);
 *   • profundidades de projeto do canal — 18 m no externo, 16 m no interno;
 *   • vão entre as cabeças dos molhes ≈ 725 m; molhe Leste ≈ 4.220 m,
 *     molhe Oeste ≈ 3.200 m.
 *
 * Todo o resto é aproximação. Para navegar de verdade: carregue a carta raster
 * oficial (menu Camadas → Carta raster) ou um GeoJSON levantado.
 *
 * ── Referencial ────────────────────────────────────────────────────────────
 * A geometria é escrita em metros num plano local com origem na barra.
 *   ENU  — `xy(leste, norte)`
 *   eixo — `ax(s, t)`, s positivo para o mar ao longo do canal (129°),
 *          t positivo para NE — boreste de quem entra (rumo 309°).
 */

import { enuToLatLon, toRad } from '../core/geo.js'

/** Origem do referencial local: entrada da barra, entre as cabeças dos molhes. */
export const ORIGIN = { lat: -32.183, lon: -52.026 }

/** Rumo do eixo do canal de acesso, no sentido do mar. */
export const CHANNEL_AXIS = 129

const U = { x: Math.sin(toRad(CHANNEL_AXIS)), y: Math.cos(toRad(CHANNEL_AXIS)) }
const N = { x: -U.y, y: U.x }

/** Ponto no referencial ENU local (metros). */
const xy = (east, north) => enuToLatLon(ORIGIN, east, north)

/** Ponto no referencial do eixo do canal (metros). */
const ax = (s, t) => xy(s * U.x + t * N.x, s * U.y + t * N.y)

/** Converte uma lista de pares do referencial do eixo. */
const axLine = (pairs) => pairs.map(([s, t]) => ax(s, t))
const xyLine = (pairs) => pairs.map(([e, n]) => xy(e, n))

/* ------------------------------------------------------------------ *
 * Linhas mestras
 * ------------------------------------------------------------------ */

/** Costa oceânica a SW da barra (lado Cassino / Rio Grande). */
const COAST_SW = [
  [-4220, -362],
  [-4300, -1500],
  [-4500, -3500],
  [-4900, -7000],
  [-5600, -12000],
  [-6800, -20000],
  [-8500, -32000],
]

/** Costa oceânica a NE da barra (lado São José do Norte). */
const COAST_NE = [
  [-4220, 362],
  [-4350, 1600],
  [-4700, 3500],
  [-5300, 6000],
  [-6400, 10000],
  [-8000, 15000],
  [-10500, 22000],
  [-13500, 30000],
]

/** Margem oeste do estuário: raiz do molhe → Superporto → cidade → lagoa. */
const WEST_BANK = [
  [-3507, 2374],
  [-3900, 3400],
  [-4200, 4400],
  [-4400, 5600],
  [-4350, 7000],
  [-4950, 8400],
  [-6000, 9600],
  [-7000, 10400],
  [-7250, 11600],
  [-7300, 12800],
  [-7150, 13700],
  [-7500, 14700],
  [-7400, 15700],
  [-7150, 16400],
  [-7300, 17300],
  [-7900, 18300],
  [-8800, 19100],
  [-10200, 19900],
  [-12000, 20600],
  [-15000, 21600],
  [-17000, 23500],
  [-20000, 26000],
  [-24000, 30000],
  [-28000, 35000],
]

/** Margem leste do estuário: raiz do molhe → São José do Norte → lagoa. */
const EAST_BANK = [
  [-3052, 2937],
  [-3150, 4200],
  [-3200, 5600],
  [-3250, 7200],
  [-3300, 9000],
  [-3250, 11000],
  [-3200, 13000],
  [-3100, 15000],
  [-2900, 16800],
  [-2600, 18200],
  [-2900, 19800],
  [-3800, 21400],
  [-5400, 23000],
  [-8000, 24600],
  [-11000, 27000],
  [-14000, 30000],
  [-17000, 34000],
]

/**
 * Eixo do canal de acesso, do largo até o Porto Velho.
 * `w` é a meia-largura em metros — 150 m no canal externo, 100 m no interno.
 */
const CHANNEL_AXIS_LINE = [
  { p: ax(13000, 0), w: 200 },
  { p: ax(10212, 0), w: 200 }, // través do ponto de espera do prático (ZP-19)
  { p: ax(6000, 0), w: 175 },
  { p: ax(2000, 0), w: 150 },
  { p: ax(0, 0), w: 150 }, // entre as cabeças dos molhes
  { p: ax(-2000, 0), w: 150 },
  { p: ax(-4220, 0), w: 130 },
  { p: xy(-3600, 3600), w: 120 },
  { p: xy(-3800, 5000), w: 110 },
  { p: xy(-3900, 6600), w: 100 },
  { p: xy(-4350, 8200), w: 100 },
  { p: xy(-5300, 9600), w: 100 },
  { p: xy(-6100, 10600), w: 100 },
  { p: xy(-6400, 11800), w: 100 },
  { p: xy(-6500, 13000), w: 100 },
  { p: xy(-6450, 14000), w: 100 },
  { p: xy(-6600, 15000), w: 100 },
  { p: xy(-6350, 16200), w: 100 },
  { p: xy(-6300, 17400), w: 110 },
  { p: xy(-6800, 18600), w: 110 },
  { p: xy(-7600, 19800), w: 110 },
]

/* ------------------------------------------------------------------ *
 * Utilidades de geometria
 * ------------------------------------------------------------------ */

/** Anel poligonal de um círculo, em metros, no referencial ENU. */
function circleXY(east, north, radius, steps = 48) {
  const ring = []
  for (let i = 0; i <= steps; i++) {
    const θ = (i / steps) * 2 * Math.PI
    ring.push(xy(east + radius * Math.sin(θ), north + radius * Math.cos(θ)))
  }
  return ring
}

/**
 * Faixa paralela à costa, entre duas distâncias `s` — usada pras isóbatas
 * indicativas do mar aberto, que ali correm quase paralelas à praia.
 */
function coastalBand(s0, s1) {
  const t0 = -40000
  const t1 = 40000
  const steps = 24
  const ring = []
  for (let i = 0; i <= steps; i++) ring.push(ax(s0, t0 + ((t1 - t0) * i) / steps))
  for (let i = steps; i >= 0; i--) ring.push(ax(s1, t0 + ((t1 - t0) * i) / steps))
  return ring
}

/** Desloca uma polilinha ENU lateralmente (positivo = para a direita do sentido). */
function offsetXY(pairs, distance) {
  return pairs.map(([e, n], i) => {
    const prev = pairs[Math.max(0, i - 1)]
    const next = pairs[Math.min(pairs.length - 1, i + 1)]
    const dx = next[0] - prev[0]
    const dy = next[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    return [e + (dy / len) * distance, n - (dx / len) * distance]
  })
}

/** Polígono do canal: eixo deslocado pros dois bordos. */
function channelPolygon() {
  const left = CHANNEL_AXIS_LINE.map((v, i) => offsetLatLon(v, i, +1))
  const right = CHANNEL_AXIS_LINE.map((v, i) => offsetLatLon(v, i, -1))
  return [...left, ...right.reverse()]
}

function offsetLatLon(vertex, index, side) {
  const prev = CHANNEL_AXIS_LINE[Math.max(0, index - 1)].p
  const next = CHANNEL_AXIS_LINE[Math.min(CHANNEL_AXIS_LINE.length - 1, index + 1)].p
  const dLat = next.lat - prev.lat
  const dLon = (next.lon - prev.lon) * Math.cos(toRad(vertex.p.lat))
  const len = Math.hypot(dLat, dLon) || 1
  // metros → graus, com a longitude corrigida pela latitude
  const mLat = vertex.w / 110900
  const mLon = vertex.w / (110900 * Math.cos(toRad(vertex.p.lat)))
  return {
    lat: vertex.p.lat - side * (dLon / len) * mLat,
    lon: vertex.p.lon + side * (dLat / len) * mLon,
  }
}

/* ------------------------------------------------------------------ *
 * Feições
 * ------------------------------------------------------------------ */

const westLand = [
  ...axLine([...COAST_SW].reverse()),
  ...xyLine(WEST_BANK),
  ...xyLine([
    [-40000, 38000],
    [-52000, 16000],
    [-52000, -12000],
    [-34000, -30000],
  ]),
]

const eastLand = [
  ...axLine(COAST_NE),
  ...xyLine([
    [12000, 34000],
    [-2000, 44000],
    [-15000, 39000],
  ]),
  ...xyLine([...EAST_BANK].reverse()),
]

/** Ilhas do estuário. */
const ilhaDosMarinheiros = xyLine([
  [-13200, 21900],
  [-11600, 22400],
  [-9800, 23300],
  [-8600, 24300],
  [-8900, 25100],
  [-10400, 24600],
  [-12200, 23500],
  [-13600, 22700],
])

const ilhaDaPolvora = circleXY(-7050, 18800, 620, 20)

/** Saco da Mangueira — enseada rasa a oeste do porto. */
const sacoDaMangueira = xyLine([
  [-7200, 13500],
  [-8400, 13100],
  [-10200, 12500],
  [-11800, 12200],
  [-12400, 12800],
  [-11400, 13600],
  [-9600, 14100],
  [-8100, 14300],
  [-7150, 14100],
])

/** Cais e estruturas do porto (linhas grossas ao longo da margem). */
const berths = [
  { name: 'Tecon Rio Grande', line: xyLine([[-6980, 10100], [-7060, 10980]]) },
  { name: 'Terminal de graneis', line: xyLine([[-7160, 11250], [-7250, 11950]]) },
  { name: 'Píer petroleiro', line: xyLine([[-6820, 9420], [-6380, 9560]]) },
  { name: 'Porto Novo', line: xyLine([[-7420, 15150], [-7440, 16050]]) },
  { name: 'Porto Velho', line: xyLine([[-7180, 16280], [-7210, 16720]]) },
  { name: 'Terminal de balsas — SJN', line: xyLine([[-2980, 16560], [-3060, 16880]]) },
]

/** Molhes da Barra. */
const moleEast = axLine([[-4220, 362], [-2000, 362], [0, 362]])
const moleWest = axLine([[-4220, -362], [-2500, -362], [-1020, -362]])

/** Fundeadouros de espera, ao largo da barra. */
const anchorages = [
  { name: 'Fundeadouro externo A', ring: circleAx(11500, 3200, 2200) },
  { name: 'Fundeadouro externo B', ring: circleAx(11500, -3600, 2200) },
]

function circleAx(s, t, radius) {
  const center = { e: s * U.x + t * N.x, n: s * U.y + t * N.y }
  return circleXY(center.e, center.n, radius)
}

/* ------------------------------------------------------------------ *
 * Coleção final — no formato GeoJSON, o mesmo dos dados importados
 * ------------------------------------------------------------------ */

const ring = (points) => [points.map((p) => [p.lon, p.lat])]
const line = (points) => points.map((p) => [p.lon, p.lat])

function polygon(props, points) {
  return { type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: ring(points) } }
}

function lineString(props, points) {
  return { type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: line(points) } }
}

/** Isóbatas indicativas do mar aberto, mais fundas à medida que afasta da costa. */
const offshoreBands = [
  // A faixa mais rasa entra na terra de propósito: o polígono de terra é
  // desenhado por cima e a costa fica sem emenda em qualquer zoom.
  polygon({ kind: 'depth', depth: 5, label: '5 m' }, coastalBand(-9000, 900)),
  polygon({ kind: 'depth', depth: 10, label: '10 m' }, coastalBand(900, 4200)),
  polygon({ kind: 'depth', depth: 20, label: '20 m' }, coastalBand(4200, 10500)),
  polygon({ kind: 'depth', depth: 30, label: '30 m' }, coastalBand(10500, 26000)),
]

/** Estuário: raso por natureza, com o canal dragado cortando no meio. */
const estuaryWater = polygon({ kind: 'depth', depth: 5, label: 'estuário' }, [
  ...xyLine(WEST_BANK),
  ...xyLine([
    [-30000, 40000],
    [-22000, 42000],
    [-16000, 38000],
  ]),
  ...xyLine([...EAST_BANK].reverse()),
])

/** Baixios junto às margens — a faixa onde o navegante não entra. */
const shoals = [
  polygon({ kind: 'shoal', depth: 2 }, [
    ...xyLine(WEST_BANK.slice(0, 16)),
    ...xyLine(offsetXY(WEST_BANK.slice(0, 16), -260).reverse()),
  ]),
  polygon({ kind: 'shoal', depth: 2 }, [
    ...xyLine(EAST_BANK.slice(0, 12)),
    ...xyLine(offsetXY(EAST_BANK.slice(0, 12), 380).reverse()),
  ]),
  polygon({ kind: 'shoal', depth: 2, name: 'Coroa da barra (indicativa)' }, [
    ...axLine([
      [-1200, 900],
      [200, 1100],
      [1400, 1600],
      [1600, 2500],
      [400, 2400],
      [-800, 1800],
    ]),
  ]),
]

export const RIO_GRANDE_CHART = {
  type: 'FeatureCollection',
  properties: {
    name: 'Barra e Porto do Rio Grande — esboço',
    warning:
      'Esboço georreferenciado. Não é carta náutica. Não use para navegação.',
    reference: 'Cartas DHN/CHM 2101, 2102 e 2110',
  },
  features: [
    ...offshoreBands,
    estuaryWater,
    polygon({ kind: 'inland-water', depth: 3, name: 'Saco da Mangueira' }, sacoDaMangueira),
    ...shoals,

    polygon({ kind: 'channel', depth: 16, name: 'Canal de acesso' }, channelPolygon()),
    lineString({ kind: 'channel-axis', name: 'Eixo do canal' }, CHANNEL_AXIS_LINE.map((v) => v.p)),

    polygon({ kind: 'land', name: 'Rio Grande / Cassino' }, westLand),
    polygon({ kind: 'land', name: 'São José do Norte' }, eastLand),
    polygon({ kind: 'land', name: 'Ilha dos Marinheiros' }, ilhaDosMarinheiros),
    polygon({ kind: 'land', name: 'Ilha da Pólvora' }, ilhaDaPolvora),

    lineString({ kind: 'mole', name: 'Molhe Leste (≈ 4.220 m)' }, moleEast),
    lineString({ kind: 'mole', name: 'Molhe Oeste (≈ 3.200 m)' }, moleWest),
    ...berths.map((b) => lineString({ kind: 'berth', name: b.name }, b.line)),
    ...anchorages.map((a) => polygon({ kind: 'anchorage', name: a.name }, a.ring)),
  ],
}

/** Topônimos da carta. `size` gradua a importância (1 = maior). */
export const PLACES = [
  { name: 'OCEANO ATLÂNTICO', p: ax(9000, -9000), size: 1, style: 'water' },
  { name: 'LAGOA DOS PATOS', p: xy(-15500, 30000), size: 1, style: 'water' },
  { name: 'RIO GRANDE', p: xy(-8600, 16500), size: 1, style: 'town' },
  { name: 'SÃO JOSÉ DO NORTE', p: xy(-1700, 18400), size: 2, style: 'town' },
  { name: 'Praia do Cassino', p: ax(-5600, -5200), size: 3, style: 'town' },
  { name: 'Superporto', p: xy(-7900, 10600), size: 3, style: 'port' },
  { name: 'Porto Novo', p: xy(-8100, 15500), size: 3, style: 'port' },
  { name: 'Porto Velho', p: xy(-7800, 16800), size: 3, style: 'port' },
  { name: 'Saco da Mangueira', p: xy(-10000, 13200), size: 4, style: 'water' },
  { name: 'Ilha dos Marinheiros', p: xy(-11200, 23200), size: 4, style: 'town' },
  { name: 'Barra do Rio Grande', p: ax(-2600, 0), size: 3, style: 'water' },
  { name: 'Molhe Leste', p: ax(-2400, 900), size: 4, style: 'struct' },
  { name: 'Molhe Oeste', p: ax(-3000, -900), size: 4, style: 'struct' },
  { name: 'Canal de acesso', p: ax(4200, 600), size: 4, style: 'water' },
]

/** Ponto de referência pra abrir o app: a barra. */
export const HOME_VIEW = { lat: -32.16, lon: -52.045, zoom: 12.2 }

export { ax as axisPoint, xy as localPoint }
