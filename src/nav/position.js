/**
 * De onde vem a posição do barco: do GPS do aparelho ou do simulador.
 *
 * O simulador existe por dois motivos — dá pra experimentar a rota em terra,
 * e o navegante consegue conferir o comportamento dos alarmes antes de
 * precisar deles.
 */

import { destination, normalizeDeg, angleDiff, NM } from '../core/geo.js'
import { fromKnots } from './navigator.js'

/** @typedef {import('./navigator.js').Fix} Fix */

export class PositionSource {
  constructor(onFix) {
    this.onFix = onFix
    /** @type {'gps'|'sim'|'off'} */
    this.mode = 'off'
    this.watchId = null
    this.error = null
    this.sim = {
      lat: 0,
      lon: 0,
      heading: 309,
      speedKnots: 8,
      rudder: 0,
      autopilot: false,
    }
    this.lastSimTick = 0
    /** @type {Array<{ lat: number, lon: number, t: number }>} */
    this.track = []
    this.recording = false
  }

  /* ---------------------------------------------------------------- *
   * GPS
   * ---------------------------------------------------------------- */

  startGps() {
    this.stop()
    if (!('geolocation' in navigator)) {
      this.error = 'Este aparelho não expõe GPS ao navegador.'
      this.mode = 'off'
      return false
    }
    this.mode = 'gps'
    this.error = null
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords
        this.emit({
          position: { lat: c.latitude, lon: c.longitude },
          sog: Number.isFinite(c.speed) && c.speed !== null ? c.speed : 0,
          cog: Number.isFinite(c.heading) && c.heading !== null ? c.heading : NaN,
          heading: null,
          accuracy: c.accuracy,
          source: 'gps',
          time: pos.timestamp,
        })
      },
      (err) => {
        this.error =
          err.code === err.PERMISSION_DENIED
            ? 'Permissão de localização negada.'
            : 'Sem posição do GPS no momento.'
        this.emit(null)
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
    )
    return true
  }

  /* ---------------------------------------------------------------- *
   * Simulador
   * ---------------------------------------------------------------- */

  startSim(at) {
    this.stop()
    this.mode = 'sim'
    this.error = null
    this.sim.lat = at.lat
    this.sim.lon = at.lon
    this.lastSimTick = performance.now()
  }

  /** Integra o modelo do barco. Chamado a cada quadro. */
  tickSim(now, navigation) {
    if (this.mode !== 'sim') return
    const dt = Math.min(0.5, (now - this.lastSimTick) / 1000)
    this.lastSimTick = now
    if (dt <= 0) return

    const s = this.sim
    if (s.autopilot && navigation?.target && Number.isFinite(navigation.btw)) {
      // Piloto automático simples: leme proporcional ao desvio de rumo.
      const error = angleDiff(navigation.btw, s.heading)
      s.rudder = Math.max(-25, Math.min(25, error * 0.8))
    }
    s.heading = normalizeDeg(s.heading + s.rudder * 0.35 * dt)

    const speed = fromKnots(s.speedKnots)
    if (speed > 0) {
      const next = destination({ lat: s.lat, lon: s.lon }, s.heading, speed * dt)
      s.lat = next.lat
      s.lon = next.lon
    }

    this.emit({
      position: { lat: s.lat, lon: s.lon },
      sog: speed,
      cog: s.heading,
      heading: s.heading,
      accuracy: 0,
      source: 'sim',
      time: Date.now(),
    })
  }

  stop() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId)
      this.watchId = null
    }
    this.mode = 'off'
  }

  /* ---------------------------------------------------------------- *
   * Derrota percorrida
   * ---------------------------------------------------------------- */

  emit(fix) {
    if (fix && this.recording) this.pushTrack(fix.position)
    this.onFix(fix)
  }

  pushTrack(position) {
    const last = this.track.at(-1)
    if (last) {
      const dLat = Math.abs(last.lat - position.lat)
      const dLon = Math.abs(last.lon - position.lon)
      // Um ponto a cada ~15 m evita encher a memória parado no cais.
      if (dLat < 0.00013 && dLon < 0.00016) return
    }
    this.track.push({ ...position, t: Date.now() })
    if (this.track.length > 20000) this.track.splice(0, 5000)
  }

  clearTrack() {
    this.track = []
  }

  /** Distância total da derrota gravada, em milhas. */
  trackDistanceNm() {
    let total = 0
    for (let i = 1; i < this.track.length; i++) {
      const a = this.track[i - 1]
      const b = this.track[i]
      const dy = (b.lat - a.lat) * 111320
      const dx = (b.lon - a.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180)
      total += Math.hypot(dx, dy)
    }
    return total / NM
  }
}
