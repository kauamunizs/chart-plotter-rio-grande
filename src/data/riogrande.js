/**
 * Carta da barra e do porto do Rio Grande (RS).
 *
 * ⚠ NÃO É CARTA NÁUTICA. Não use para navegação.
 *
 * Aqui só entra o que tem procedência. Cada feição carrega `fonte` e
 * `precisao`, e a interface mostra os dois. O que não pôde ser levantado —
 * sondagens, boias do canal, limites dragados, cais, fundeadouros — está
 * AUSENTE de propósito, em vez de aparecer inventado: para isso o app carrega
 * a carta raster oficial da DHN/CHM e a camada do OpenSeaMap.
 *
 * ── Fontes ────────────────────────────────────────────────────────────────
 * [1] GSHHG/GSHHS full resolution (Wessel & Smith, 1996), base World Vector
 *     Shoreline ~1:250.000, domínio público — linha de costa, ilhas e lagoas.
 *     Precisão da ordem de centenas de metros; não reflete obras recentes.
 * [2] NPCP-CPRS (Normas e Procedimentos da Capitania dos Portos do RS) —
 *     ponto de espera do prático ZP-19, 32°14'31"S 051°56'34"W (WGS-84),
 *     indicado na carta 2110.
 * [3] Coordenadas das sedes municipais de Rio Grande (32°02'06"S 52°05'55"W)
 *     e São José do Norte (32°00'53"S 52°02'30"W).
 * [4] Farol da Barra do Rio Grande — 32°07'04"S 052°04'37"W, característica
 *     Oc(6) W 21s, alcance 30 M, em São José do Norte. Fonte secundária
 *     (compêndios de faróis); confirme na Lista de Faróis da DHN.
 * [5] Comprimento dos molhes e vão entre as cabeças, e profundidades de
 *     projeto do canal — divulgação oficial do porto e do Governo do RS.
 */

import { LAND_RINGS, LAKE_RINGS, COASTLINE_SOURCE } from './coastline.js'

const M_PER_DEG_LAT = 110890
const mPerDegLon = (lat) => 111412.84 * Math.cos((lat * Math.PI) / 180) - 93.5 * Math.cos((3 * lat * Math.PI) / 180)

/** Ponto a `dist` metros de `p` no rumo `brg`, no plano local. */
function offset(p, brg, dist) {
  const θ = (brg * Math.PI) / 180
  return {
    lat: p.lat + (dist * Math.cos(θ)) / M_PER_DEG_LAT,
    lon: p.lon + (dist * Math.sin(θ)) / mPerDegLon(p.lat),
  }
}

/** Rumo e distância entre dois pontos, no plano local. */
function vector(a, b) {
  const north = (b.lat - a.lat) * M_PER_DEG_LAT
  const east = (b.lon - a.lon) * mPerDegLon(a.lat)
  return { bearing: (Math.atan2(east, north) * 180) / Math.PI, distance: Math.hypot(east, north) }
}

/* ------------------------------------------------------------------ *
 * Pontos de referência
 * ------------------------------------------------------------------ */

export const REFERENCES = {
  /** Ponto de espera do prático. Única coordenada oficial do conjunto. [2] */
  zp19: {
    lat: -(32 + 14 / 60 + 31 / 3600),
    lon: -(51 + 56 / 60 + 34 / 3600),
    fonte: 'NPCP-CPRS — oficial',
  },
  /** Farol da Barra do Rio Grande. [4] */
  farolBarra: {
    lat: -(32 + 7 / 60 + 4 / 3600),
    lon: -(52 + 4 / 60 + 37 / 3600),
    fonte: 'compêndio de faróis — confirmar na Lista de Faróis',
  },
  /** Ponta leste da embocadura (lado São José do Norte), lida da costa. [1] */
  pontaLeste: { lat: -32.16461, lon: -52.08589, fonte: 'GSHHS ~1:250.000' },
  /** Ponta oeste da embocadura (lado Cassino), lida da costa. [1] */
  pontaOeste: { lat: -32.16377, lon: -52.1033, fonte: 'GSHHS ~1:250.000' },
}

/** Meio da embocadura natural, entre as duas pontas. */
export const BARRA = {
  lat: (REFERENCES.pontaLeste.lat + REFERENCES.pontaOeste.lat) / 2,
  lon: (REFERENCES.pontaLeste.lon + REFERENCES.pontaOeste.lon) / 2,
}

/** Alinhamento da embocadura ao ponto de espera do prático. */
export const APPROACH = vector(BARRA, REFERENCES.zp19)

/* ------------------------------------------------------------------ *
 * Molhes — reconstrução declarada
 * ------------------------------------------------------------------ */

/**
 * Os molhes não estão na base de linha de costa (são obra posterior ao
 * levantamento). O traçado aqui é RECONSTRUÍDO a partir de três coisas reais:
 * a raiz de cada molhe na ponta de terra correspondente [1], o comprimento
 * publicado de cada um [5] e o alinhamento da embocadura ao ponto de espera
 * do prático [2]. O afastamento entre os dois traçados sai em ~770 m, perto
 * dos 725 m publicados entre as cabeças — o que dá confiança no rumo, não nas
 * cabeças: onde cada molhe termina depende de onde a medida publicada começa,
 * e isso não está documentado. Trate as cabeças com centenas de metros de
 * incerteza.
 */
const MOLE_LENGTH = { leste: 4220, oeste: 3200 }

const moleEast = [REFERENCES.pontaLeste, offset(REFERENCES.pontaLeste, APPROACH.bearing, MOLE_LENGTH.leste)]
const moleWest = [REFERENCES.pontaOeste, offset(REFERENCES.pontaOeste, APPROACH.bearing, MOLE_LENGTH.oeste)]

/* ------------------------------------------------------------------ *
 * Coleção
 * ------------------------------------------------------------------ */

const feature = (kind, props, type, coordinates) => ({
  type: 'Feature',
  properties: { kind, ...props },
  geometry: { type, coordinates },
})

const asRing = (ring) => [ring]
const asLine = (pts) => pts.map((p) => [p.lon, p.lat])

export const RIO_GRANDE_CHART = {
  type: 'FeatureCollection',
  properties: {
    name: 'Barra e Porto do Rio Grande',
    warning: 'Base de referência. Não é carta náutica. Não use para navegação.',
    charts: 'Cartas oficiais DHN/CHM: 2101 (1:25.000), 2102 e 2110 (1:50.000)',
  },
  features: [
    ...LAND_RINGS.map((ring, i) =>
      feature(
        'land',
        {
          name: i === 0 ? 'Continente' : undefined,
          fonte: COASTLINE_SOURCE.nome,
          precisao: COASTLINE_SOURCE.precisao,
        },
        'Polygon',
        asRing(ring)
      )
    ),
    ...LAKE_RINGS.map((ring) =>
      feature(
        'inland-water',
        { fonte: COASTLINE_SOURCE.nome, precisao: COASTLINE_SOURCE.precisao },
        'Polygon',
        asRing(ring)
      )
    ),

    feature(
      'mole-approx',
      {
        name: 'Molhe Leste',
        detalhe: `comprimento publicado ≈ ${MOLE_LENGTH.leste.toLocaleString('pt-BR')} m`,
        fonte: 'reconstrução: raiz na costa [1] + comprimento publicado [5] + alinhamento ao ZP-19 [2]',
        precisao: 'traçado aproximado; cabeça com centenas de metros de incerteza',
      },
      'LineString',
      asLine(moleEast)
    ),
    feature(
      'mole-approx',
      {
        name: 'Molhe Oeste',
        detalhe: `comprimento publicado ≈ ${MOLE_LENGTH.oeste.toLocaleString('pt-BR')} m`,
        fonte: 'reconstrução: raiz na costa [1] + comprimento publicado [5] + alinhamento ao ZP-19 [2]',
        precisao: 'traçado aproximado; cabeça com centenas de metros de incerteza',
      },
      'LineString',
      asLine(moleWest)
    ),

    feature(
      'reference-line',
      {
        name: 'Alinhamento barra ↔ ZP-19',
        detalhe: `${Math.round(APPROACH.bearing)}° · ${(APPROACH.distance / 1852).toFixed(1)} M`,
        fonte: 'reta entre dois pontos conhecidos [1][2]',
        precisao: 'NÃO é o eixo do canal dragado nem derrota recomendada',
      },
      'LineString',
      asLine([BARRA, REFERENCES.zp19])
    ),
  ],
}

/* ------------------------------------------------------------------ *
 * Topônimos — posição de rótulo, não é dado de posição
 * ------------------------------------------------------------------ */

export const PLACES = [
  { name: 'OCEANO ATLÂNTICO', p: { lat: -32.29, lon: -51.72 }, size: 1, style: 'water' },
  { name: 'LAGOA DOS PATOS', p: { lat: -31.78, lon: -52.13 }, size: 1, style: 'water' },
  { name: 'RIO GRANDE', p: { lat: -32.035, lon: -52.09861 }, size: 1, style: 'town' },
  { name: 'SÃO JOSÉ DO NORTE', p: { lat: -32.01472, lon: -52.04167 }, size: 2, style: 'town' },
  { name: 'Ilha dos Marinheiros', p: { lat: -32.005, lon: -52.152 }, size: 3, style: 'town' },
  { name: 'Praia do Cassino', p: { lat: -32.192, lon: -52.16 }, size: 3, style: 'town' },
  { name: 'Barra do Rio Grande', p: { lat: BARRA.lat + 0.012, lon: BARRA.lon }, size: 3, style: 'water' },
  // O molhe Leste fica a NE do eixo (rumo − 90°) e o Oeste a SW (rumo + 90°).
  { name: 'Molhe Leste', p: offset(moleEast[0], APPROACH.bearing - 90, 850), size: 4, style: 'struct' },
  { name: 'Molhe Oeste', p: offset(moleWest[0], APPROACH.bearing + 90, 850), size: 4, style: 'struct' },
]

/* ------------------------------------------------------------------ *
 * Dados do porto — texto, não geometria
 * ------------------------------------------------------------------ */

export const PORT_FACTS = [
  { label: 'Canal interno', value: 'calado operacional 15 m (profundidade ≈ 16,5 m)', fonte: 'Governo do RS — homologação do calado' },
  { label: 'Canal externo', value: 'profundidade ≈ 18 m, fora dos molhes', fonte: 'Governo do RS / Porto do Rio Grande' },
  { label: 'Navio máximo', value: 'até 366 m de comprimento', fonte: 'Governo do RS' },
  { label: 'Molhe Leste', value: '≈ 4.220 m', fonte: 'divulgação do porto' },
  { label: 'Molhe Oeste', value: '≈ 3.160 a 3.200 m', fonte: 'divulgação do porto' },
  { label: 'Vão entre as cabeças', value: '≈ 725 m', fonte: 'divulgação do porto' },
  { label: 'Espera do prático', value: 'ZP-19 — 32°14\'31"S 051°56\'34"W', fonte: 'NPCP-CPRS (oficial)' },
  { label: 'Cartas oficiais', value: '2101 (1:25.000), 2102, 2110 (1:50.000)', fonte: 'DHN/CHM' },
]

/** Procedência de cada camada, listada no painel de fontes. */
export const DATA_SOURCES = [
  {
    camada: 'Linha de costa, ilhas e lagoas',
    fonte: `${COASTLINE_SOURCE.nome} — ${COASTLINE_SOURCE.base}`,
    autoria: COASTLINE_SOURCE.autoria,
    precisao: COASTLINE_SOURCE.precisao,
  },
  {
    camada: 'Ponto de espera do prático (ZP-19)',
    fonte: 'NPCP-CPRS, carta 2110',
    autoria: 'Capitania dos Portos do RS',
    precisao: 'coordenada oficial publicada',
  },
  {
    camada: 'Farol da Barra do Rio Grande',
    fonte: 'compêndio público de faróis',
    autoria: 'fonte secundária',
    precisao: 'posição e característica a confirmar na Lista de Faróis (DHN)',
  },
  {
    camada: 'Molhes da Barra',
    fonte: 'reconstrução a partir da costa, do comprimento publicado e do alinhamento ao ZP-19',
    autoria: 'derivado',
    precisao: 'traçado aproximado — cabeças com centenas de metros de incerteza',
  },
  {
    camada: 'Sondagens, boias do canal, limites dragados, cais, fundeadouros',
    fonte: 'AUSENTES — não há fonte pública utilizável',
    autoria: '—',
    precisao: 'carregue a carta raster oficial ou a camada do OpenSeaMap',
  },
]

/** Abertura do app: a embocadura da barra. */
export const HOME_VIEW = { lat: -32.15, lon: -52.06, zoom: 12 }
