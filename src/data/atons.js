/**
 * Sinalização náutica da barra e do canal de acesso do Rio Grande.
 *
 * ⚠ Salvo onde o campo `fonte` diz o contrário, POSIÇÕES E CARACTERÍSTICAS
 * SÃO ESQUEMÁTICAS — servem pra dar sentido de navegação ao plotter, não pra
 * identificar sinal no mar. A verdade está na Lista de Faróis e nos Avisos aos
 * Navegantes da DHN/CHM, e nas cartas 2101/2110.
 *
 * O Brasil segue a Região B da IALA: quem ENTRA (rumo ≈ 309° na barra) deixa
 * os sinais VERMELHOS por BORESTE e os VERDES por BOMBORDO.
 */

import { axisPoint, localPoint } from './riogrande.js'

/**
 * @typedef {{
 *   color: 'R'|'G'|'W'|'Y',
 *   pattern: string,
 *   period: number,
 *   range?: number,
 * }} Light
 */

/** Distância lateral dos sinais ao eixo do canal, por trecho. */
const OUT = 230
const IN = 170

/** Pares laterais do canal externo pro interno, de fora pra dentro. */
const CHANNEL_PAIRS = [
  { s: 8600, off: OUT, n: 1 },
  { s: 6600, off: OUT, n: 2 },
  { s: 4600, off: OUT, n: 3 },
  { s: 2600, off: OUT, n: 4 },
  { s: 900, off: IN, n: 5 },
]

const lateralPair = ({ s, off, n }) => [
  {
    id: `RG-${n * 2}`,
    name: `Boia nº ${n * 2}`,
    type: 'lateral-starboard',
    p: axisPoint(s, off),
    light: { color: 'R', pattern: 'Fl', period: 4, range: 5 },
    topmark: 'cone',
    fonte: 'esquemático',
  },
  {
    id: `RG-${n * 2 - 1}`,
    name: `Boia nº ${n * 2 - 1}`,
    type: 'lateral-port',
    p: axisPoint(s, -off),
    light: { color: 'G', pattern: 'Fl', period: 4, range: 5 },
    topmark: 'can',
    fonte: 'esquemático',
  },
]

/** @type {Array<Object>} */
export const ATONS = [
  {
    id: 'RG-REC',
    name: 'Boia de recalada RG',
    type: 'safe-water',
    p: axisPoint(10900, 0),
    light: { color: 'W', pattern: 'Mo(A)', period: 6, range: 6 },
    topmark: 'sphere',
    fonte: 'esquemático',
    note: 'Sinal de águas seguras: deixa-se por qualquer bordo.',
  },

  ...CHANNEL_PAIRS.flatMap(lateralPair),

  {
    id: 'ML-CAB',
    name: 'Farolete do Molhe Leste',
    type: 'beacon-starboard',
    p: axisPoint(0, 362),
    light: { color: 'R', pattern: 'Fl', period: 6, range: 8 },
    fonte: 'esquemático',
    note: 'Cabeça do Molhe Leste (nº 4040 na Lista de Faróis). Confira a característica na publicação oficial.',
  },
  {
    id: 'MO-CAB',
    name: 'Farolete do Molhe Oeste',
    type: 'beacon-port',
    p: axisPoint(-1020, -362),
    light: { color: 'G', pattern: 'Fl', period: 6, range: 8 },
    fonte: 'esquemático',
    note: 'Cabeça do Molhe Oeste (nº 4044 na Lista de Faróis). Confira a característica na publicação oficial.',
  },

  {
    id: 'FAROL-BARRA',
    name: 'Farol da Barra do Rio Grande',
    type: 'lighthouse',
    p: { lat: -32.11778, lon: -52.07694 },
    light: { color: 'W', pattern: 'Fl', period: 5, range: 15 },
    fonte: 'posição de fonte pública — característica não confirmada',
    note: 'Característica da luz não confirmada. Consulte a Lista de Faróis (DHN).',
  },

  {
    id: 'ZP-19',
    name: 'Ponto de espera do prático (ZP-19)',
    type: 'pilot',
    p: { lat: -32 - 14 / 60 - 31 / 3600, lon: -(51 + 56 / 60 + 34 / 3600) },
    fonte: 'oficial — NPCP-CPRS, carta 2110',
    note: '32°14\'31"S 051°56\'34"W (WGS-84). Embarque de prático obrigatório.',
  },

  ...[
    { n: 7, e: -3800, north: 5100 },
    { n: 9, e: -3930, north: 6700 },
    { n: 11, e: -4420, north: 8300 },
    { n: 13, e: -5460, north: 9800 },
    { n: 15, e: -6420, north: 12000 },
    { n: 17, e: -6480, north: 14200 },
  ].flatMap(({ n, e, north }) => [
    {
      id: `RG-${n}`,
      name: `Boia nº ${n}`,
      type: 'lateral-port',
      p: localPoint(e - 150, north),
      light: { color: 'G', pattern: 'Fl', period: 4, range: 4 },
      topmark: 'can',
      fonte: 'esquemático',
    },
    {
      id: `RG-${n + 1}`,
      name: `Boia nº ${n + 1}`,
      type: 'lateral-starboard',
      p: localPoint(e + 150, north),
      light: { color: 'R', pattern: 'Fl', period: 4, range: 4 },
      topmark: 'cone',
      fonte: 'esquemático',
    },
  ]),

  {
    id: 'PERIGO-1',
    name: 'Perigo isolado (indicativo)',
    type: 'isolated-danger',
    p: localPoint(-5200, 11400),
    light: { color: 'W', pattern: 'Fl(2)', period: 10, range: 4 },
    topmark: 'two-spheres',
    fonte: 'esquemático',
  },
  {
    id: 'CARD-N',
    name: 'Cardinal Norte (indicativo)',
    type: 'cardinal-north',
    p: localPoint(-8300, 19400),
    light: { color: 'W', pattern: 'Q', period: 1, range: 5 },
    fonte: 'esquemático',
  },
]

/* ------------------------------------------------------------------ *
 * Ritmo das luzes
 * ------------------------------------------------------------------ */

/**
 * Sequência acesa/apagada de um ritmo, em segundos. A soma dá o período.
 * @param {Light} light
 * @returns {Array<{ on: boolean, dur: number }>}
 */
export function lightSequence(light) {
  const p = light.period || 4
  const rest = (used) => Math.max(0.2, p - used)
  switch (light.pattern) {
    case 'Iso':
      return [{ on: true, dur: p / 2 }, { on: false, dur: p / 2 }]
    case 'Oc':
      return [{ on: true, dur: rest(1) }, { on: false, dur: 1 }]
    case 'LFl':
      return [{ on: true, dur: 2 }, { on: false, dur: rest(2) }]
    case 'Q':
      return [{ on: true, dur: 0.3 }, { on: false, dur: 0.7 }]
    case 'VQ':
      return [{ on: true, dur: 0.15 }, { on: false, dur: 0.45 }]
    case 'Fl(2)':
      return [
        { on: true, dur: 0.4 },
        { on: false, dur: 0.9 },
        { on: true, dur: 0.4 },
        { on: false, dur: rest(1.7) },
      ]
    case 'Fl(3)':
      return [
        { on: true, dur: 0.4 },
        { on: false, dur: 0.8 },
        { on: true, dur: 0.4 },
        { on: false, dur: 0.8 },
        { on: true, dur: 0.4 },
        { on: false, dur: rest(2.8) },
      ]
    case 'Mo(A)':
      return [
        { on: true, dur: 0.35 },
        { on: false, dur: 0.35 },
        { on: true, dur: 1.05 },
        { on: false, dur: rest(1.75) },
      ]
    case 'F':
      return [{ on: true, dur: p }]
    case 'Fl':
    default:
      return [{ on: true, dur: 0.6 }, { on: false, dur: rest(0.6) }]
  }
}

/** A luz está acesa no instante `seconds`? */
export function isLightOn(light, seconds) {
  if (!light) return false
  const seq = lightSequence(light)
  const period = seq.reduce((sum, s) => sum + s.dur, 0)
  let t = seconds % period
  for (const step of seq) {
    if (t < step.dur) return step.on
    t -= step.dur
  }
  return false
}

/** Rótulo do ritmo como aparece na carta: "Fl R 4s 5M". */
export function lightLabel(light) {
  if (!light) return ''
  const parts = [light.pattern]
  if (light.color !== 'W') parts.push(light.color)
  parts.push(`${light.period}s`)
  if (light.range) parts.push(`${light.range}M`)
  return parts.join(' ')
}

/** Cor de desenho de cada tipo de sinal. */
export const ATON_COLORS = {
  'lateral-port': '#1faa4b',
  'lateral-starboard': '#e03b3b',
  'beacon-port': '#1faa4b',
  'beacon-starboard': '#e03b3b',
  'safe-water': '#e03b3b',
  'isolated-danger': '#1b1b1b',
  'cardinal-north': '#111111',
  'cardinal-east': '#111111',
  'cardinal-south': '#111111',
  'cardinal-west': '#111111',
  special: '#e8c02a',
  lighthouse: '#c8342f',
  pilot: '#6c4bd6',
}
