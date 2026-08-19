/**
 * Embarcação própria, derrota gravada e os vetores de rumo.
 *
 * Abaixo de um certo zoom o barco vira o triângulo clássico do plotter; a
 * partir do zoom em que o casco teria mais de ~14 px, desenha-se o contorno
 * na escala real (comprimento × boca), que é o que serve pra atracar.
 */

import { destination } from '../core/geo.js'

export function drawTrack(ctx, viewport, palette, track) {
  if (track.length < 2) return
  ctx.beginPath()
  for (let i = 0; i < track.length; i++) {
    const s = viewport.toScreen(track[i])
    if (i === 0) ctx.moveTo(s.x, s.y)
    else ctx.lineTo(s.x, s.y)
  }
  ctx.strokeStyle = palette.track
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()
}

/**
 * @param {{ position: {lat:number,lon:number}, sog: number, cog: number, heading: number|null }} fix
 */
export function drawVessel(ctx, viewport, palette, fix, options = {}) {
  if (!fix?.position) return
  const { loa = 12, beam = 4, cogVectorMinutes = 6, showCog = true, accuracy = 0 } = options
  const s = viewport.toScreen(fix.position)
  const lengthPx = viewport.metersToPixels(loa)

  // Círculo de incerteza do GPS.
  if (accuracy > 3) {
    const r = viewport.metersToPixels(accuracy)
    if (r > 4) {
      ctx.beginPath()
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(90, 150, 220, 0.12)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(90, 150, 220, 0.4)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }

  // Vetor de rumo no fundo: onde estará daqui a N minutos.
  if (showCog && Number.isFinite(fix.cog) && fix.sog > 0.1) {
    const ahead = destination(fix.position, fix.cog, fix.sog * cogVectorMinutes * 60)
    const e = viewport.toScreen(ahead)
    ctx.beginPath()
    ctx.moveTo(s.x, s.y)
    ctx.lineTo(e.x, e.y)
    ctx.strokeStyle = palette.cog
    ctx.lineWidth = 2
    ctx.stroke()
    // Marcas de minuto sobre o vetor.
    for (let m = 1; m < cogVectorMinutes; m++) {
      const p = viewport.toScreen(destination(fix.position, fix.cog, fix.sog * m * 60))
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2)
      ctx.fillStyle = palette.cog
      ctx.fill()
    }
    arrowHead(ctx, s, e, palette.cog)
  }

  const headingDeg = Number.isFinite(fix.heading) ? fix.heading : fix.cog
  ctx.save()
  ctx.translate(s.x, s.y)
  ctx.rotate(((Number.isFinite(headingDeg) ? headingDeg : 0) - viewport.rotation) * (Math.PI / 180))

  if (lengthPx > 14) {
    const halfL = lengthPx / 2
    const halfB = viewport.metersToPixels(beam) / 2
    ctx.beginPath()
    ctx.moveTo(0, -halfL)
    ctx.lineTo(halfB, -halfL * 0.45)
    ctx.lineTo(halfB, halfL)
    ctx.lineTo(-halfB, halfL)
    ctx.lineTo(-halfB, -halfL * 0.45)
    ctx.closePath()
  } else {
    ctx.beginPath()
    ctx.moveTo(0, -11)
    ctx.lineTo(7, 9)
    ctx.lineTo(0, 5)
    ctx.lineTo(-7, 9)
    ctx.closePath()
  }
  ctx.fillStyle = palette.shipFill
  ctx.fill()
  ctx.strokeStyle = palette.ship
  ctx.lineWidth = 1.8
  ctx.stroke()

  // Linha de proa, saindo da proa pra frente.
  const bow = lengthPx > 14 ? lengthPx / 2 : 11
  ctx.beginPath()
  ctx.moveTo(0, -bow)
  ctx.lineTo(0, -bow - Math.max(26, lengthPx * 0.7))
  ctx.strokeStyle = palette.heading
  ctx.lineWidth = 1.2
  ctx.setLineDash([5, 4])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
}

function arrowHead(ctx, from, to, color) {
  const θ = Math.atan2(to.y - from.y, to.x - from.x)
  ctx.save()
  ctx.translate(to.x, to.y)
  ctx.rotate(θ)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-8, -4)
  ctx.lineTo(-8, 4)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

/** Marca de homem ao mar: círculo vermelho com o instante da queda. */
export function drawMob(ctx, viewport, palette, mob) {
  if (!mob) return
  const s = viewport.toScreen(mob)
  ctx.save()
  ctx.translate(s.x, s.y)
  ctx.beginPath()
  ctx.arc(0, 0, 9, 0, Math.PI * 2)
  ctx.fillStyle = palette.danger
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-4, -4)
  ctx.lineTo(4, 4)
  ctx.moveTo(4, -4)
  ctx.lineTo(-4, 4)
  ctx.stroke()
  ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText('HOMEM AO MAR', 13, 4)
  ctx.fillStyle = palette.danger
  ctx.fillText('HOMEM AO MAR', 13, 4)
  ctx.restore()
}
