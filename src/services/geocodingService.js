const PHOTON = 'https://photon.komoot.io/api/'
const PHOTON_REVERSE = 'https://photon.komoot.io/reverse'
const OPEN_METEO = 'https://geocoding-api.open-meteo.com/v1/search'
const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse'

const joinName = (...parts) => [...new Set(parts.filter(Boolean))].join(', ')

async function getJson(url, params, timeout, signal) {
  const signals = [AbortSignal.timeout(timeout), signal].filter(Boolean)
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.any(signals) })
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return res.json()
}

// Photon conoce calles y sitios concretos, pero a veces se cae
async function searchPhoton(query, signal) {
  const data = await getJson(PHOTON, { q: query, limit: 5 }, 2500, signal)
  return (data.features ?? []).map(({ geometry, properties: p }) => {
    const street = p.street && p.housenumber ? `${p.street} ${p.housenumber}` : p.street
    return {
      lat: geometry.coordinates[1],
      lon: geometry.coordinates[0],
      displayName: joinName(p.name, street, p.city, p.county),
    }
  })
}

// Reserva: solo localidades
async function searchOpenMeteo(query, signal) {
  const data = await getJson(OPEN_METEO, { name: query.split(',')[0].trim(), count: 5, language: 'es' }, 8000, signal)
  return (data.results ?? []).map((r) => ({
    lat: r.latitude,
    lon: r.longitude,
    displayName: joinName(r.name, r.admin2, r.country_code === 'ES' ? null : r.country),
  }))
}

let photonRetryAt = 0

/** Sugerencias para el autocompletado. Lanza si no responde ningún buscador. */
export async function suggestLocations(query, signal) {
  if (Date.now() > photonRetryAt) {
    try {
      return await searchPhoton(query, signal)
    } catch (err) {
      if (signal?.aborted) throw err
      photonRetryAt = Date.now() + 5 * 60_000
    }
  }
  return searchOpenMeteo(query, signal)
}

/** Mejor resultado para un texto escrito a mano. */
export async function searchLocation(query) {
  let found
  try {
    found = await suggestLocations(query)
  } catch {
    throw new Error('El buscador de lugares no responde. Prueba otra vez en unos segundos.')
  }
  if (!found.length) throw new Error(`No encontramos "${query}". Revisa el nombre o elige una localidad cercana.`)
  return found[0]
}

// Los municipios no se mueven: se recuerdan entre visitas para no repetir peticiones
const STORE = 'rutameteo:municipios'
const nameCache = new Map(readStore())

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? []
  } catch {
    return []
  }
}

function remember(key, name) {
  nameCache.set(key, name)
  try {
    localStorage.setItem(STORE, JSON.stringify([...nameCache].slice(-500)))
  } catch {
    // Sin almacenamiento disponible: basta con la memoria de esta visita
  }
}

let nextSlot = 0
let nominatimRetryAt = 0

async function nameFromNominatim(lat, lon) {
  const { address: a } = await getJson(NOMINATIM, { lat, lon, format: 'jsonv2', zoom: 10, 'accept-language': 'es' }, 6000)
  return a?.city || a?.town || a?.village || a?.municipality || a?.county || null
}

async function nameFromPhoton(lat, lon) {
  const data = await getJson(PHOTON_REVERSE, { lat, lon, layer: 'city', radius: 30 }, 6000)
  return data.features?.[0]?.properties.name ?? null
}

/**
 * Municipio de una coordenada, o null si no se puede saber.
 * Nominatim admite una petición por segundo: las llamadas se espacian aquí.
 * Si falla o nos frena, se le deja descansar y responde Photon.
 */
export async function reverseGeocode(lat, lon, isStale = () => false) {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`
  if (nameCache.has(key)) return nameCache.get(key)
  const wait = nextSlot - Date.now()
  nextSlot = Math.max(Date.now(), nextSlot) + 1100
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  if (isStale()) return null

  let name = null
  if (Date.now() > nominatimRetryAt) {
    try {
      name = await nameFromNominatim(lat, lon)
    } catch {
      nominatimRetryAt = Date.now() + 15 * 60_000
    }
  }
  name ??= await nameFromPhoton(lat, lon).catch(() => null)
  if (name) remember(key, name)
  return name
}
