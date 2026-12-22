const OSRM = 'https://router.project-osrm.org/route/v1/driving'

/** Distancia en metros entre dos puntos [lat, lon]. */
function haversine([lat1, lon1], [lat2, lon2]) {
  const rad = (d) => (d * Math.PI) / 180
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(a))
}

/** Interpola ys en x, con xs creciente. */
function interpolate(xs, ys, x) {
  if (x <= xs[0]) return ys[0]
  let lo = 0
  let hi = xs.length - 1
  if (x >= xs[hi]) return ys[hi]
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (xs[mid] <= x) lo = mid
    else hi = mid
  }
  const span = xs[hi] - xs[lo]
  return span ? ys[lo] + ((x - xs[lo]) / span) * (ys[hi] - ys[lo]) : ys[lo]
}

/**
 * Pide la ruta a OSRM. `profile` guarda distancia y tiempo acumulados a lo largo
 * del recorrido real, así las horas de paso respetan paradas y desvíos.
 */
export async function getRoute(waypoints) {
  const coords = waypoints.map(({ lat, lon }) => `${lon},${lat}`).join(';')
  const res = await fetch(`${OSRM}/${coords}?overview=full&geometries=geojson&annotations=duration,distance`, { signal: AbortSignal.timeout(20000) })
  const data = await res.json().catch(() => null)
  if (data?.code === 'NoRoute') throw new Error('No hay ruta por carretera entre esos lugares.')
  if (!res.ok || data?.code !== 'Ok') {
    throw new Error('El servicio de rutas no responde. Prueba otra vez en unos segundos.')
  }
  return parseRoute(data.routes[0])
}

export function parseRoute(route) {
  const profile = { distance: [0], duration: [0] }
  const legEnds = []
  let dist = 0
  let time = 0
  for (const leg of route.legs) {
    // La suma de tramos no incluye giros ni cruces: se reparte la diferencia.
    const { distance: ds, duration: ts } = leg.annotation
    const raw = ts.reduce((a, b) => a + b, 0)
    const scale = raw > 0 ? leg.duration / raw : 1
    ds.forEach((d, i) => {
      dist += d
      time += ts[i] * scale
      profile.distance.push(dist)
      profile.duration.push(time)
    })
    legEnds.push(dist)
  }
  return {
    geometry: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
    distance: dist,
    duration: route.duration,
    profile,
    legEnds,
  }
}

/**
 * Reparte puntos de consulta cada `intervalKm`, más origen, paradas y destino.
 * Cada punto incluye el trozo de geometría que representa (`path`).
 */
export function samplePoints(route, intervalKm) {
  const { geometry, profile, legEnds, distance: total } = route
  const step = intervalKm * 1000
  const fixed = [0, ...legEnds]
  const all = fixed.map((distance, i) => ({
    distance,
    role: i === 0 ? 'origin' : i === fixed.length - 1 ? 'destination' : 'stop',
  }))
  for (let d = step; d < total; d += step) {
    // Evita puntos casi pegados a una parada o al destino
    if (fixed.every((f) => Math.abs(f - d) > step * 0.4)) all.push({ distance: d, role: 'way' })
  }
  all.sort((a, b) => a.distance - b.distance)

  const cum = [0]
  for (let i = 1; i < geometry.length; i++) cum.push(cum[i - 1] + haversine(geometry[i - 1], geometry[i]))
  const scale = total ? cum[cum.length - 1] / total : 1
  const lats = geometry.map((g) => g[0])
  const lons = geometry.map((g) => g[1])
  const at = (d) => [interpolate(cum, lats, d * scale), interpolate(cum, lons, d * scale)]

  return all.map((p, i) => {
    const from = i ? (all[i - 1].distance + p.distance) / 2 : 0
    const to = i < all.length - 1 ? (p.distance + all[i + 1].distance) / 2 : total
    const inner = geometry.filter((_, k) => cum[k] > from * scale && cum[k] < to * scale)
    const [lat, lon] = at(p.distance)
    return {
      ...p,
      lat,
      lon,
      offset: interpolate(profile.distance, profile.duration, p.distance),
      path: [at(from), ...inner, at(to)],
    }
  })
}
