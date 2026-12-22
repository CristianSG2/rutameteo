const BASE_URL = 'https://api.open-meteo.com/v1/forecast'
const HOURLY = [
  'temperature_2m', 'precipitation_probability', 'precipitation', 'weather_code',
  'wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m', 'visibility', 'is_day',
]

/** Días de pronóstico que ofrece Open-Meteo, contando hoy. */
export const FORECAST_DAYS = 16

const isoDay = (ts) => new Date(ts * 1000).toISOString().slice(0, 10)

/**
 * Descarga las series horarias de todos los puntos en una sola petición.
 * Se guardan enteras para poder probar otras horas de salida sin volver a pedir nada.
 */
export async function fetchHourly(points, from, to) {
  const lastDay = isoDay(Date.now() / 1000 + (FORECAST_DAYS - 1) * 86400)
  const end = isoDay(to)
  const params = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(4)).join(','),
    longitude: points.map((p) => p.lon.toFixed(4)).join(','),
    hourly: HOURLY.join(','),
    timeformat: 'unixtime',
    start_date: isoDay(from),
    end_date: end < lastDay ? end : lastDay,
  })
  let res
  try {
    res = await fetch(`${BASE_URL}?${params}`, { signal: AbortSignal.timeout(20000) })
  } catch {
    res = null
  }
  if (!res?.ok) throw new Error('El pronóstico no está disponible ahora mismo. Prueba otra vez en unos segundos.')
  const raw = await res.json()
  return (Array.isArray(raw) ? raw : [raw]).map((r) => r.hourly)
}
