import { formatTime } from './format.js'

/** Intensidad de lluvia por hora según los umbrales de AEMET: 0 seco, 1 débil, 2 moderada, 3 fuerte. */
export function rainLevel(mm) {
  if (mm == null || mm < 0.1) return 0
  if (mm <= 2) return 1
  return mm <= 15 ? 2 : 3
}

/**
 * Tiempo en un instante. Temperatura, viento y cielo son valores del momento;
 * la precipitación de Open-Meteo es la acumulada en la hora ANTERIOR a su marca,
 * así que lo que cae a las 17:30 está en la casilla de las 18:00.
 */
export function sampleHour(hourly, ts) {
  const { time } = hourly
  const i = Math.floor((ts - time[0]) / 3600)
  if (i < 0 || i + 1 >= time.length) return null
  const near = ts - time[i] < 1800 ? i : i + 1
  if (hourly.temperature_2m[near] == null) return null
  return {
    temperature: hourly.temperature_2m[near],
    code: hourly.weather_code[near],
    isDay: hourly.is_day[near] !== 0,
    wind: hourly.wind_speed_10m[near],
    gusts: hourly.wind_gusts_10m[near],
    windDirection: hourly.wind_direction_10m[near],
    visibility: hourly.visibility?.[near] ?? null,
    precipitation: hourly.precipitation[i + 1] ?? 0,
    probability: hourly.precipitation_probability?.[i + 1] ?? null,
  }
}

/** Pronóstico de toda la ruta para una hora de salida, o null si se sale del rango. */
export function forecastAt(points, hourly, departure) {
  const out = []
  for (let i = 0; i < points.length; i++) {
    const arrival = departure + points[i].offset
    const w = sampleHour(hourly[i], arrival)
    if (!w) return null
    out.push({ ...points[i], ...w, arrival, rain: rainLevel(w.precipitation) })
  }
  return out
}

const isSnow = (p) => (p.code >= 71 && p.code <= 77) || p.code === 85 || p.code === 86
const isFreezing = (p) => [56, 57, 66, 67].includes(p.code)
const isFog = (p) => p.code === 45 || p.code === 48 || (p.visibility != null && p.visibility < 1000)
const maxOf = (run, key) => Math.max(...run.map((p) => p[key]))

const HAZARDS = [
  { id: 'storm', severity: 5, title: () => 'Tormenta', test: (p) => p.code >= 95 },
  { id: 'snow', severity: 5, title: () => 'Nieve', test: isSnow },
  { id: 'ice', severity: 4, title: () => 'Posible hielo', test: (p) => isFreezing(p) || p.temperature <= 0 },
  { id: 'fog', severity: 4, title: () => 'Niebla', test: isFog },
  { id: 'wind', severity: 3, title: (run) => `Rachas de ${Math.round(maxOf(run, 'gusts'))} km/h`, test: (p) => p.gusts >= 70 },
  {
    id: 'rain',
    severity: 2,
    title: (run) => ['', 'Lluvia débil', 'Lluvia moderada', 'Lluvia fuerte'][maxOf(run, 'rain')],
    test: (p) => p.rain > 0 && !isSnow(p) && p.code < 95,
  },
]

function describe(hazard, run, isWhole) {
  const a = run[0]
  const b = run[run.length - 1]
  let where = `entre ${a.name} y ${b.name}`
  if (isWhole) where = 'en toda la ruta'
  else if (a.name === b.name) where = `en ${a.name}`
  const when = run.length === 1
    ? `hacia las ${formatTime(a.arrival)}`
    : `de ${formatTime(a.arrival)} a ${formatTime(b.arrival)}`
  const boost = hazard.id === 'rain' ? maxOf(run, 'rain') - 1 : 0
  return { id: hazard.id, severity: hazard.severity + boost, title: hazard.title(run), where, when, index: a.index, endIndex: b.index }
}

/** Avisos agrupados por tramos seguidos, del más serio al menos. */
export function findAlerts(forecast) {
  const alerts = []
  for (const hazard of HAZARDS) {
    let run = []
    forecast.forEach((p, index) => {
      const hit = hazard.test(p)
      if (hit) run.push({ ...p, index })
      if (run.length && (!hit || index === forecast.length - 1)) {
        alerts.push(describe(hazard, run, run.length === forecast.length))
        run = []
      }
    })
  }
  return alerts.sort((a, b) => b.severity - a.severity || a.index - b.index)
}

/** Penalización media de un viaje: cuanto más alta, peor tiempo. */
function tripCost(forecast) {
  const sum = forecast.reduce((acc, p) => {
    const rain = Math.min(p.precipitation, 15) + (p.probability ?? 0) / 200
    const other = HAZARDS.filter((h) => h.id !== 'rain' && h.test(p)).reduce((a, h) => a + h.severity, 0)
    return acc + rain + other
  }, 0)
  return sum / forecast.length
}

/** Compara salidas hora a hora alrededor de la elegida. */
export function compareDepartures(points, hourly, base, now) {
  const options = []
  for (let k = -6; k <= 17; k++) {
    const departure = base + k * 3600
    if (k < 0 && departure < now) continue
    const forecast = forecastAt(points, hourly, departure)
    if (!forecast) continue
    options.push({
      departure,
      cost: tripCost(forecast),
      wet: forecast.filter((p) => p.rain > 0).length / forecast.length,
      rain: maxOf(forecast, 'rain'),
      hazards: findAlerts(forecast).filter((a) => a.id !== 'rain').length,
    })
  }
  return options
}

/** La mejor salida, solo si mejora claramente la de partida. En empate, la más cercana. */
export function bestDeparture(options, base) {
  const current = options.find((o) => o.departure === base)
  if (!current) return null
  const lowest = Math.min(...options.map((o) => o.cost))
  if (current.cost - lowest <= 0.25) return null
  return options
    .filter((o) => o.cost <= lowest + 0.01)
    .reduce((a, b) => (Math.abs(b.departure - base) < Math.abs(a.departure - base) ? b : a))
}
