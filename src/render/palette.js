/**
 * Paletas de carta: dia, crepúsculo e noite.
 *
 * Segue a convenção das cartas náuticas — água funda é clara, o azul escurece
 * conforme raseia, terra em tom areia. À noite tudo cai pro vermelho, que é a
 * cor que menos estraga a visão noturna de quem está no passadiço.
 */

/** @typedef {keyof typeof PALETTES} PaletteName */

const DAY = {
  name: 'Dia',
  /** Água sem sondagem conhecida — cinza-azulado neutro, de propósito: não
   *  é a cor de "águas profundas" da carta. */
  noData: '#d7e5ed',
  deep: '#ffffff',
  depths: [
    { max: 2, color: '#5aa9d6' },
    { max: 5, color: '#8ec8e6' },
    { max: 10, color: '#b8dcf0' },
    { max: 20, color: '#dcecf8' },
    { max: Infinity, color: '#ffffff' },
  ],
  unsafe: 'rgba(224, 96, 96, 0.20)',
  land: '#efe0b4',
  landEdge: '#b9a878',
  urban: '#e2cf9c',
  mole: '#8a7a52',
  berth: '#6a5c3a',
  channel: 'rgba(255,255,255,0.34)',
  channelEdge: 'rgba(190, 40, 160, 0.75)',
  channelAxis: 'rgba(190, 40, 160, 0.55)',
  anchorage: 'rgba(60, 90, 160, 0.55)',
  shoalHatch: 'rgba(70, 130, 180, 0.55)',
  grid: 'rgba(60, 80, 100, 0.20)',
  text: '#1d2a35',
  textWater: '#2b5f86',
  textHalo: 'rgba(255,255,255,0.88)',
  route: '#b0179b',
  routeActive: '#e0189f',
  routeHalo: 'rgba(255,255,255,0.7)',
  waypoint: '#7a0f6a',
  track: 'rgba(20, 90, 40, 0.85)',
  ship: '#111820',
  shipFill: 'rgba(255,255,255,0.9)',
  cog: '#0b7d3e',
  heading: '#1d2a35',
  cursor: '#c81e1e',
  ebl: '#0d6ea8',
  danger: '#d61f1f',
  ui: {
    bg: '#f4f6f8',
    panel: 'rgba(248, 250, 252, 0.94)',
    border: 'rgba(20, 40, 60, 0.16)',
    text: '#16222c',
    muted: '#5c6b78',
    accent: '#0d6ea8',
    accentText: '#ffffff',
    field: '#ffffff',
    shadow: '0 10px 30px rgba(15, 35, 55, 0.18)',
  },
}

const DUSK = {
  ...DAY,
  name: 'Crepúsculo',
  noData: '#1f2b34',
  deep: '#22303c',
  depths: [
    { max: 2, color: '#1d4f6d' },
    { max: 5, color: '#1e4257' },
    { max: 10, color: '#213847' },
    { max: 20, color: '#22323e' },
    { max: Infinity, color: '#222c35' },
  ],
  unsafe: 'rgba(200, 70, 70, 0.22)',
  land: '#3f3a2c',
  landEdge: '#6b6142',
  urban: '#48412f',
  mole: '#6e6446',
  berth: '#857747',
  channel: 'rgba(120, 160, 190, 0.16)',
  channelEdge: 'rgba(210, 110, 190, 0.6)',
  channelAxis: 'rgba(210, 110, 190, 0.4)',
  anchorage: 'rgba(140, 170, 220, 0.5)',
  shoalHatch: 'rgba(120, 180, 220, 0.4)',
  grid: 'rgba(150, 180, 200, 0.14)',
  text: '#d8e4ec',
  textWater: '#8fb4cc',
  textHalo: 'rgba(10, 18, 24, 0.85)',
  route: '#e470c8',
  routeActive: '#ff86d8',
  routeHalo: 'rgba(0,0,0,0.5)',
  waypoint: '#ffa2e0',
  track: 'rgba(120, 220, 150, 0.8)',
  ship: '#e8f0f6',
  shipFill: 'rgba(20, 30, 40, 0.75)',
  cog: '#63d68d',
  heading: '#e8f0f6',
  cursor: '#ff6b6b',
  ebl: '#6fc2f0',
  ui: {
    bg: '#151d24',
    panel: 'rgba(24, 33, 41, 0.94)',
    border: 'rgba(160, 190, 210, 0.18)',
    text: '#dfe9f0',
    muted: '#93a6b4',
    accent: '#3f9ad0',
    accentText: '#04121c',
    field: '#1e2932',
    shadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
  },
}

const NIGHT = {
  ...DAY,
  name: 'Noite',
  noData: '#150a0a',
  deep: '#0a0505',
  depths: [
    { max: 2, color: '#3a1010' },
    { max: 5, color: '#2c0d0d' },
    { max: 10, color: '#1f0a0a' },
    { max: 20, color: '#150707' },
    { max: Infinity, color: '#0a0505' },
  ],
  unsafe: 'rgba(255, 60, 60, 0.18)',
  land: '#241010',
  landEdge: '#6e2020',
  urban: '#2b1414',
  mole: '#7a2a2a',
  berth: '#8f3030',
  channel: 'rgba(120, 30, 30, 0.18)',
  channelEdge: 'rgba(230, 90, 90, 0.55)',
  channelAxis: 'rgba(230, 90, 90, 0.35)',
  anchorage: 'rgba(220, 90, 90, 0.45)',
  shoalHatch: 'rgba(220, 90, 90, 0.35)',
  grid: 'rgba(220, 90, 90, 0.13)',
  text: '#ff8a8a',
  textWater: '#c96a6a',
  textHalo: 'rgba(0, 0, 0, 0.9)',
  route: '#ff9a5a',
  routeActive: '#ffb070',
  routeHalo: 'rgba(0,0,0,0.6)',
  waypoint: '#ffb070',
  track: 'rgba(255, 140, 90, 0.7)',
  ship: '#ffb3b3',
  shipFill: 'rgba(10, 5, 5, 0.85)',
  cog: '#ff9a5a',
  heading: '#ffb3b3',
  cursor: '#ff5050',
  ebl: '#ff8a8a',
  ui: {
    bg: '#0b0505',
    panel: 'rgba(20, 8, 8, 0.95)',
    border: 'rgba(255, 120, 120, 0.22)',
    text: '#ff9c9c',
    muted: '#b06a6a',
    accent: '#c23a3a',
    accentText: '#1a0505',
    field: '#1a0a0a',
    shadow: '0 10px 30px rgba(0, 0, 0, 0.7)',
  },
}

export const PALETTES = { dia: DAY, crepusculo: DUSK, noite: NIGHT }

export function getPalette(name) {
  return PALETTES[name] || DAY
}

/** Cor de uma área pela faixa de profundidade. */
export function depthColor(palette, depth) {
  const band = palette.depths.find((b) => depth <= b.max) || palette.depths.at(-1)
  return band.color
}

/**
 * A área é rasa demais pra profundidade de segurança configurada?
 * É o "safety contour" do plotter: o que estiver abaixo dela ganha o realce
 * de perigo por cima da cor da faixa.
 */
export function isUnsafe(depth, safetyDepth) {
  return Number.isFinite(depth) && depth < safetyDepth
}
