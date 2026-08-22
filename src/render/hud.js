/**
 * Elementos fixos sobre a carta: barra de escala, rosa dos ventos,
 * cruz do cursor e o carimbo que lembra que isto não é carta oficial.
 */

/**
 * @param {{bottom?: number, left?: number}} rodape Espaço, em pixels, que os
 *   controles ocupam na base e à esquerda da tela — a barra de escala se
 *   desloca pra não ficar debaixo deles.
 */
export function drawScaleBar(ctx, viewport, palette, rodape = {}) {
  const { bottom = 74, left = 16 } = rodape
  const bar = viewport.scaleBar(150)
  const x = left
  const y = viewport.height - bottom - 16
  const w = Math.max(24, bar.pixels)

  ctx.save()
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + w, y)
  ctx.moveTo(x, y - 5)
  ctx.lineTo(x, y + 5)
  ctx.moveTo(x + w, y - 5)
  ctx.lineTo(x + w, y + 5)
  ctx.stroke()
  ctx.strokeStyle = palette.text
  ctx.lineWidth = 1.6
  ctx.stroke()

  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  const label = `${bar.label}   ≈ 1:${viewport.chartScale().toLocaleString('pt-BR')}`
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(label, x, y - 8)
  ctx.fillStyle = palette.text
  ctx.fillText(label, x, y - 8)
  ctx.restore()
}

/** Seta do norte — indispensável quando a carta gira em rumo-acima. */
export function drawNorthArrow(ctx, viewport, palette) {
  const x = viewport.width - 38
  const y = 96
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate((-viewport.rotation * Math.PI) / 180)
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.lineTo(6, 8)
  ctx.lineTo(0, 3)
  ctx.lineTo(-6, 8)
  ctx.closePath()
  ctx.fillStyle = palette.text
  ctx.globalAlpha = 0.85
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText('N', 0, -25)
  ctx.fillStyle = palette.text
  ctx.fillText('N', 0, -25)
  ctx.restore()
}

/** Cruz e anel no ponto marcado pelo cursor. */
export function drawCursor(ctx, viewport, palette, cursor) {
  if (!cursor) return
  const s = viewport.toScreen(cursor)
  ctx.save()
  ctx.strokeStyle = palette.cursor
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(s.x - 14, s.y)
  ctx.lineTo(s.x - 4, s.y)
  ctx.moveTo(s.x + 4, s.y)
  ctx.lineTo(s.x + 14, s.y)
  ctx.moveTo(s.x, s.y - 14)
  ctx.lineTo(s.x, s.y - 4)
  ctx.moveTo(s.x, s.y + 4)
  ctx.lineTo(s.x, s.y + 14)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(s.x, s.y, 3, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/** Carimbo permanente: a carta embutida é um esboço. */
export function drawWatermark(ctx, viewport, palette, text, rodape = {}) {
  const { bottom = 76 } = rodape
  ctx.save()
  ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  const x = viewport.width - 14
  // Em tela estreita não cabem carimbo e escala na mesma linha: sobe um
  // degrau em vez de escrever um por cima do outro.
  const y = viewport.height - bottom - (viewport.width < 720 ? 42 : 14)
  ctx.lineWidth = 3
  ctx.strokeStyle = palette.textHalo
  ctx.strokeText(text, x, y)
  ctx.fillStyle = palette.danger
  ctx.globalAlpha = 0.9
  ctx.fillText(text, x, y)
  ctx.restore()
}
