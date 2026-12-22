const BASE = 'https://photon.komoot.io'

function buildDisplayName(p) {
  const street = p.street && p.housenumber ? `${p.street} ${p.housenumber}` : p.street
  return [...new Set([p.name, street, p.city, p.county, p.country !== 'España' ? p.country : null].filter(Boolean))].join(', ')
}

function toLocation(feature) {
  const [lon, lat] = feature.geometry.coordinates
  return { lat, lon, displayName: buildDisplayName(feature.properties) }
}

/** Sugerencias para el autocompletado. Lanza si el servicio falla. */
export async function suggestLocations(query, signal) {
  const res = await fetch(`${BASE}/api/?${new URLSearchParams({ q: query, limit: 5 })}`, { signal })
  if (!res.ok) throw new Error(`Photon ${res.status}`)
  return ((await res.json()).features ?? []).map(toLocation)
}

/** Mejor resultado para un texto escrito a mano. */
export async function searchLocation(query) {
  let found
  try {
    found = await suggestLocations(query)
  } catch {
    throw new Error('El buscador de lugares no responde. Prueba otra vez en unos segundos.')
  }
  if (!found.length) throw new Error(`No encontramos "${query}". Prueba a añadir la provincia.`)
  return found[0]
}

const nameCache = new Map()

/** Nombre de la localidad más cercana, o null si no se puede saber. */
export async function reverseGeocode(lat, lon) {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`
  if (nameCache.has(key)) return nameCache.get(key)
  try {
    const res = await fetch(`${BASE}/reverse?${new URLSearchParams({ lat, lon })}`)
    if (!res.ok) return null
    const p = (await res.json()).features?.[0]?.properties
    const isPlace = p?.osm_key === 'place'
    const name = p?.city || (isPlace && p.name) || p?.county || null
    nameCache.set(key, name)
    return name
  } catch {
    return null
  }
}
