/**
 * Alarmes de navegação.
 *
 * Cada alarme tem histerese: dispara ao cruzar o limite e só rearma quando
 * volta com folga. Sem isso, o alarme de fora-de-derrota berra sem parar
 * enquanto se navega justamente sobre o limite.
 */

import { rhumbDistance } from '../core/geo.js'
import { toKnots } from './navigator.js'

/** @typedef {{ id: string, level: 'aviso'|'perigo', text: string }} Alarm */

export class AlarmEngine {
  constructor() {
    this.active = new Map()
    this.anchor = null // { lat, lon, radius }
    this.acknowledged = new Set()
  }

  /** Larga o ferro na posição dada e passa a vigiar o raio de borneio. */
  setAnchor(position, radius) {
    this.anchor = position ? { ...position, radius } : null
    this.acknowledged.delete('anchor')
  }

  /**
   * Reavalia todos os alarmes.
   * @returns {Alarm[]} os que estão tocando agora
   */
  evaluate(fix, navigation, settings) {
    const alarms = []
    const push = (id, level, text) => {
      alarms.push({ id, level, text })
    }

    if (fix?.position && this.anchor) {
      const d = rhumbDistance(fix.position, this.anchor)
      const on = this.hysteresis('anchor', d > this.anchor.radius, d > this.anchor.radius * 0.85)
      if (on) push('anchor', 'perigo', `Garrando: ${Math.round(d)} m do ferro (raio ${this.anchor.radius} m)`)
    }

    if (settings.xteAlarm && Number.isFinite(navigation.xte)) {
      const limit = settings.xteLimit
      const on = this.hysteresis('xte', Math.abs(navigation.xte) > limit, Math.abs(navigation.xte) > limit * 0.8)
      if (on)
        push(
          'xte',
          'aviso',
          `Fora da derrota: ${Math.round(Math.abs(navigation.xte))} m a ${navigation.xte > 0 ? 'boreste' : 'bombordo'} — corrija para ${navigation.xte > 0 ? 'bombordo' : 'boreste'}`
        )
    }

    if (settings.arrivalAlarm && navigation.arrived && navigation.target) {
      push('arrival', 'aviso', `Chegando em ${navigation.targetName}`)
    }

    if (settings.speedAlarm && fix?.position && Number.isFinite(fix.sog)) {
      const kn = toKnots(fix.sog)
      const on = this.hysteresis('speed', kn > settings.speedLimit, kn > settings.speedLimit * 0.9)
      if (on) push('speed', 'aviso', `Velocidade ${kn.toFixed(1)} nós acima do limite`)
    }

    this.active = new Map(alarms.map((a) => [a.id, a]))
    return alarms.filter((a) => !this.acknowledged.has(a.id))
  }

  /** Liga quando cruza `trigger`, só desliga quando sai de `hold`. */
  hysteresis(key, trigger, hold) {
    const was = this._states?.[key] ?? false
    this._states = this._states || {}
    const now = was ? hold : trigger
    this._states[key] = now
    if (!now) this.acknowledged.delete(key)
    return now
  }

  acknowledge(id) {
    this.acknowledged.add(id)
  }
}

/** Bipe curto pelo WebAudio — não depende de arquivo de som. */
export function beep(level = 'aviso') {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    beep.ctx = beep.ctx || new Ctx()
    const ctx = beep.ctx
    if (ctx.state === 'suspended') ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = level === 'perigo' ? 880 : 620
    gain.gain.value = 0.06
    osc.connect(gain).connect(ctx.destination)
    const t = ctx.currentTime
    osc.start(t)
    osc.stop(t + (level === 'perigo' ? 0.35 : 0.16))
  } catch {
    /* som é conveniência: se o navegador barrar, o alarme visual basta */
  }
}
