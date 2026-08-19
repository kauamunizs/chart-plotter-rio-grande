/**
 * GeoJSON: leitura de camadas de fora e escrita da carta embutida.
 *
 * É por aqui que se troca o esboço por dado levantado — exporte um recorte do
 * OpenStreetMap (as tags `seamark:*` do OpenSeaMap vêm juntas), converta uma
 * carta vetorial no QGIS, e carregue.
 */

/** Aceita FeatureCollection, Feature solta ou geometria pura. */
export function normalizeGeoJson(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!data || typeof data !== 'object') throw new Error('GeoJSON inválido.')
  if (data.type === 'FeatureCollection') {
    if (!Array.isArray(data.features)) throw new Error('FeatureCollection sem "features".')
    return data
  }
  if (data.type === 'Feature') return { type: 'FeatureCollection', features: [data] }
  if (data.type && data.coordinates) {
    return {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: data }],
    }
  }
  throw new Error('Não parece um GeoJSON.')
}

/** Retângulo envolvente de uma coleção — usado pra enquadrar o que foi importado. */
export function geoJsonBounds(collection) {
  let minLat = Infinity
  let maxLat = -Infinity
  let minLon = Infinity
  let maxLon = -Infinity
  const visit = (coords) => {
    if (typeof coords[0] === 'number') {
      const [lon, lat] = coords
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
      minLon = Math.min(minLon, lon)
      maxLon = Math.max(maxLon, lon)
      return
    }
    coords.forEach(visit)
  }
  for (const f of collection.features) if (f.geometry?.coordinates) visit(f.geometry.coordinates)
  if (!Number.isFinite(minLat)) return null
  return { minLat, maxLat, minLon, maxLon }
}

/** Quatro cantos do envelope — o que o `fitBounds` da câmera espera. */
export function boundsToPoints(b) {
  if (!b) return []
  return [
    { lat: b.minLat, lon: b.minLon },
    { lat: b.minLat, lon: b.maxLon },
    { lat: b.maxLat, lon: b.maxLon },
    { lat: b.maxLat, lon: b.minLon },
  ]
}

/** Conta as feições por tipo de geometria, pro resumo da importação. */
export function summarize(collection) {
  const counts = {}
  for (const f of collection.features) {
    const t = f.geometry?.type || 'sem geometria'
    counts[t] = (counts[t] || 0) + 1
  }
  return Object.entries(counts)
    .map(([type, n]) => `${n} ${type}`)
    .join(', ')
}
