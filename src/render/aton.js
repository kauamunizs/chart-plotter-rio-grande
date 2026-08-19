/**
 * Sinalização náutica: símbolos e o piscar das luzes.
 *
 * O símbolo cresce com o zoom — de longe basta o ponto colorido com o clarão
 * da luz, de perto aparece a forma (cônica, cilíndrica, esférica) e o rótulo
 * com o ritmo.
 */

import { ATON_COLORS, isLightOn, lightLabel } from '../data/atons.js'

/** Raio de toque, em pixels, pra seleção com o dedo. */
export const ATON_HIT_RADIUS = 16

export function drawAtons(ctx, viewport, palette, atons, options = {}) {
  const { time = 0, showLights = true, selectedId = null } = options
  const bounds = viewport.visibleBounds(60)
  const detailed = viewport.zoom >= 12.5

  for (const aton of atons) {
    if (
      aton.p.lat < bounds.minLat ||
      aton.p.lat > bounds.maxLat ||
      aton.p.lon < bounds.minLon ||
      aton.p.lon > bounds.maxLon
    )
      continue

    const s = viewport.toScreen(aton.p)
    const color = ATON_COLORS[aton.type] || palette.text

    if (showLights && aton.light && isLightOn(aton.light, time)) {
      drawFlash(ctx, s, aton.light, aton.type)
    }

    ctx.save()
    ctx.translate(s.x, s.y)
    if (detailed) drawSymbol(ctx, palette, aton, color)
    else {
      ctx.beginPath()
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
    }

    if (aton.id === selectedId) {
      ctx.beginPath()
      ctx.arc(0, 0, 15, 0, Math.PI * 2)
      ctx.strokeStyle = palette.cursor
      ctx.lineWidth = 2
      ctx.setLineDash([4, 3])
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.restore()

    if (detailed && viewport.zoom >= 13.5) drawAtonLabel(ctx, palette, aton, s)
  }
}

function drawFlash(ctx, s, light, type) {
  const rgb =
    light.color === 'R'
      ? '224, 60, 60'
      : light.color === 'G'
        ? '40, 190, 90'
        : light.color === 'Y'
          ? '235, 200, 60'
          : '255, 250, 220'
  const radius = type === 'lighthouse' ? 26 : 14
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius)
  glow.addColorStop(0, `rgba(${rgb}, 0.95)`)
  glow.addColorStop(0.45, `rgba(${rgb}, 0.35)`)
  glow.addColorStop(1, `rgba(${rgb}, 0)`)
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(s.x, s.y, radius, 0, Math.PI * 2)
  ctx.fill()
}

function drawSymbol(ctx, palette, aton, color) {
  ctx.lineWidth = 1.3
  ctx.strokeStyle = palette.text
  ctx.fillStyle = color

  switch (aton.type) {
    case 'lateral-starboard':
      // Cônica (nun) — vermelha, boreste de quem entra na Região B.
      tri(ctx, 0, -9, 6.5)
      stem(ctx, palette)
      break
    case 'lateral-port':
      // Cilíndrica (can) — verde.
      ctx.beginPath()
      ctx.rect(-5, -10, 10, 8)
      ctx.fill()
      ctx.stroke()
      stem(ctx, palette)
      break
    case 'beacon-starboard':
    case 'beacon-port':
      // Farolete: estrutura fixa, base em X.
      ctx.beginPath()
      ctx.moveTo(0, 2)
      ctx.lineTo(-5, 10)
      ctx.moveTo(0, 2)
      ctx.lineTo(5, 10)
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, -2, 4, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      break
    case 'safe-water':
      // Esférica listrada vermelho/branco.
      ctx.beginPath()
      ctx.arc(0, -6, 6, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.save()
      ctx.clip()
      ctx.fillStyle = '#e03b3b'
      ctx.fillRect(-6, -12, 4, 12)
      ctx.fillRect(2, -12, 4, 12)
      ctx.restore()
      ctx.strokeStyle = palette.text
      ctx.beginPath()
      ctx.arc(0, -6, 6, 0, Math.PI * 2)
      ctx.stroke()
      stem(ctx, palette)
      break
    case 'isolated-danger':
      ctx.fillStyle = '#141414'
      ctx.beginPath()
      ctx.arc(-3.5, -12, 3, 0, Math.PI * 2)
      ctx.arc(3.5, -12, 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(-4, -6, 8, 7)
      ctx.fillStyle = '#e03b3b'
      ctx.fillRect(-4, -4, 8, 3)
      stem(ctx, palette)
      break
    case 'cardinal-north':
      cardinal(ctx, palette, [true, true])
      break
    case 'cardinal-south':
      cardinal(ctx, palette, [false, false])
      break
    case 'cardinal-east':
      cardinal(ctx, palette, [true, false])
      break
    case 'cardinal-west':
      cardinal(ctx, palette, [false, true])
      break
    case 'lighthouse':
      ctx.beginPath()
      ctx.moveTo(0, 8)
      ctx.lineTo(-4, 8)
      ctx.lineTo(-2, -8)
      ctx.lineTo(2, -8)
      ctx.lineTo(4, 8)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = palette.text
      ctx.stroke()
      star(ctx, 0, -12, 7, color)
      break
    case 'pilot':
      ctx.beginPath()
      ctx.moveTo(0, -8)
      ctx.lineTo(8, 0)
      ctx.lineTo(0, 8)
      ctx.lineTo(-8, 0)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.globalAlpha = 0.85
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = palette.textHalo
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 9px ui-sans-serif, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('P', 0, 0)
      break
    default:
      ctx.beginPath()
      ctx.arc(0, 0, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
  }
}

function tri(ctx, cx, cy, r) {
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + r * 0.9, cy + r * 0.7)
  ctx.lineTo(cx - r * 0.9, cy + r * 0.7)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}

function stem(ctx, palette) {
  ctx.beginPath()
  ctx.moveTo(0, -1)
  ctx.lineTo(0, 6)
  ctx.strokeStyle = palette.text
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 7, 1.6, 0, Math.PI * 2)
  ctx.fillStyle = palette.text
  ctx.fill()
}

/** Cardinal: dois cones, apontando pra cima ou pra baixo conforme o quadrante. */
function cardinal(ctx, palette, [upperUp, lowerUp]) {
  ctx.fillStyle = '#141414'
  for (const [i, up] of [upperUp, lowerUp].entries()) {
    const cy = -15 + i * 7
    ctx.beginPath()
    if (up) {
      ctx.moveTo(0, cy - 3)
      ctx.lineTo(3, cy + 3)
      ctx.lineTo(-3, cy + 3)
    } else {
      ctx.moveTo(0, cy + 3)
      ctx.lineTo(3, cy - 3)
      ctx.lineTo(-3, cy - 3)
    }
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = '#141414'
  ctx.fillRect(-4, -6, 8, 8)
  ctx.fillStyle = '#e8c02a'
  ctx.fillRect(-4, -3, 8, 3)
  stem(ctx, palette)
}

function star(ctx, cx, cy, r, color) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.4
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const θ = (i * Math.PI) / 4
    ctx.moveTo(0, 0)
    ctx.lineTo(Math.sin(θ) * r, -Math.cos(θ) * r)
  }
  ctx.stroke()
  ctx.restore()
}

function drawAtonLabel(ctx, palette, aton, s) {
  const lines = [aton.name]
  if (aton.light) lines.push(lightLabel(aton.light))
  ctx.font = '10px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  lines.forEach((text, i) => {
    const y = s.y - 4 + i * 12
    ctx.lineWidth = 3
    ctx.strokeStyle = palette.textHalo
    ctx.strokeText(text, s.x + 12, y)
    ctx.fillStyle = i === 0 ? palette.text : palette.textWater
    ctx.fillText(text, s.x + 12, y)
  })
}

/** Sinal mais próximo do ponto de tela, dentro do raio de toque. */
export function pickAton(viewport, atons, x, y) {
  let best = null
  let bestDist = ATON_HIT_RADIUS
  for (const aton of atons) {
    const s = viewport.toScreen(aton.p)
    const d = Math.hypot(s.x - x, s.y - y)
    if (d < bestDist) {
      bestDist = d
      best = aton
    }
  }
  return best
}
