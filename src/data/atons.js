/**
 * Sinalização náutica.
 *
 * Só entra sinal com posição publicada. As boias do canal de acesso, os
 * faroletes das cabeças dos molhes e os sinais internos do porto NÃO estão
 * aqui: a posição e a característica deles vivem na Lista de Faróis e nas
 * cartas 2101/2110 da DHN/CHM, que não são redistribuíveis daqui. Inventá-los
 * seria pior que não tê-los.
 *
 * Para ver a sinalização levantada pela comunidade, ligue a camada do
 * OpenSeaMap (Camadas → mosaicos online). Para a oficial, carregue a carta
 * raster da DHN.
 *
 * O Brasil segue a Região B da IALA: quem entra deixa os sinais VERMELHOS por
 * boreste e os VERDES por bombordo.
 */

import { REFERENCES } from './riogrande.js'

/** @typedef {{ color: 'R'|'G'|'W'|'Y', pattern: string, period: number, range?: number }} Light */

/** @type {Array<Object>} */
export const ATONS = [
  {
    id: 'FAROL-BARRA',
    name: 'Farol da Barra do Rio Grande',
    type: 'lighthouse',
    p: { lat: REFERENCES.farolBarra.lat, lon: REFERENCES.farolBarra.lon },
    light: { color: 'W', pattern: 'Oc(6)', period: 21, range: 30 },
    fonte: 'compêndio público de faróis — fonte secundária',
    note:
      'Posição 32°07\'04"S 052°04\'37"W e característica Oc(6) W 21s, alcance 30 M, ' +
      'em São José do Norte. Não é dado oficial: confirme na Lista de Faróis da DHN ' +
      'antes de usar para identificação.',
  },
  {
    id: 'ZP-19',
    name: 'Ponto de espera do prático (ZP-19)',
    type: 'pilot',
    p: { lat: REFERENCES.zp19.lat, lon: REFERENCES.zp19.lon },
    fonte: 'NPCP-CPRS, carta 2110 — oficial',
    note: '32°14\'31"S 051°56\'34"W (WGS-84). Praticagem obrigatória no Porto do Rio Grande.',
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
  // Grupo de n lampejos: n acesos e n-1 apagados curtos, e o eclipse longo
  // fecha o período.
  const group = (n, on, off) => {
    const seq = []
    for (let i = 0; i < n; i++) {
      seq.push({ on: true, dur: on })
      seq.push({ on: false, dur: i === n - 1 ? rest(n * on + (n - 1) * off) : off })
    }
    return seq
  }
  switch (light.pattern) {
    case 'Iso':
      return [{ on: true, dur: p / 2 }, { on: false, dur: p / 2 }]
    case 'Oc':
      return [{ on: true, dur: rest(1) }, { on: false, dur: 1 }]
    // Oclusões em grupo: fica aceso quase o tempo todo e apaga n vezes.
    case 'Oc(2)':
    case 'Oc(3)':
    case 'Oc(4)':
    case 'Oc(6)': {
      const n = Number(light.pattern.match(/\d+/)[0])
      const seq = []
      for (let i = 0; i < n; i++) {
        seq.push({ on: false, dur: 1 })
        seq.push({ on: true, dur: i === n - 1 ? rest(2 * n - 1) : 1 })
      }
      return seq
    }
    case 'LFl':
      return [{ on: true, dur: 2 }, { on: false, dur: rest(2) }]
    case 'Q':
      return [{ on: true, dur: 0.3 }, { on: false, dur: 0.7 }]
    case 'VQ':
      return [{ on: true, dur: 0.15 }, { on: false, dur: 0.45 }]
    case 'Fl(2)':
      return group(2, 0.4, 0.9)
    case 'Fl(3)':
      return group(3, 0.4, 0.8)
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

/** Rótulo do ritmo como aparece na carta: "Oc(6) W 21s 30M". */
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
