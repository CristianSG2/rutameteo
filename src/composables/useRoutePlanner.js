import { computed, ref, shallowRef, watch } from 'vue'
import { reverseGeocode, searchLocation } from '../services/geocodingService.js'
import { getRoute, samplePoints } from '../services/routingService.js'
import { fetchHourly, FORECAST_DAYS } from '../services/weatherService.js'
import { bestDeparture, compareDepartures, findAlerts, forecastAt } from '../utils/forecast.js'
import { formatKm } from '../utils/format.js'
import { toQuery } from '../utils/shareUrl.js'

export function useRoutePlanner() {
  const status = ref('idle') // idle | loading | ready | error
  const step = ref('')
  const error = ref('')
  const plan = shallowRef(null)
  const names = ref([])
  const departure = ref(0)
  const selected = ref(null)
  let run = 0

  const points = computed(() => plan.value?.points.map((p, i) => ({ ...p, name: names.value[i] })) ?? [])
  const forecast = computed(() => (plan.value ? forecastAt(points.value, plan.value.hourly, departure.value) ?? [] : []))
  const alerts = computed(() => findAlerts(forecast.value))
  const options = computed(() =>
    plan.value ? compareDepartures(plan.value.points, plan.value.hourly, plan.value.base, plan.value.requestedAt) : [])
  const best = computed(() => (plan.value ? bestDeparture(options.value, plan.value.base) : null))

  // La URL siempre describe lo que se ve, incluida la hora elegida en la comparativa
  watch([plan, departure], ([p, at]) => {
    if (p) history.replaceState(null, '', toQuery({ places: p.places, departure: at, intervalKm: p.intervalKm }))
  })

  async function search({ places, departure: base, intervalKm }) {
    const id = ++run
    const stale = () => id !== run
    status.value = 'loading'
    error.value = ''
    plan.value = null
    selected.value = null

    try {
      const now = Date.now() / 1000
      if (base < now - 3600) throw new Error('Esa hora de salida ya ha pasado. Elige una posterior.')

      step.value = 'Buscando los lugares'
      const located = await Promise.all(places.map(async (p) =>
        p.lat != null ? p : { ...(await searchLocation(p.name)), name: p.name }))
      if (stale()) return

      step.value = 'Trazando la ruta'
      const route = await getRoute(located)
      if (stale()) return
      if (base + route.duration > now + (FORECAST_DAYS - 1) * 86400) {
        throw new Error(`El pronóstico llega a ${FORECAST_DAYS - 1} días. Elige una fecha más cercana.`)
      }

      step.value = 'Consultando el cielo'
      const sampled = samplePoints(route, intervalKm)
      const hourly = await fetchHourly(sampled, base - 7 * 3600, base + route.duration + 19 * 3600)
      if (stale()) return
      if (!forecastAt(sampled, hourly, base)) throw new Error('No hay pronóstico para esa fecha. Prueba con una más cercana.')

      const fixed = located.map((p) => p.name.split(',')[0])
      names.value = sampled.map((p) => (p.role === 'way' ? `el km ${Math.round(p.distance / 1000)}` : fixed.shift()))
      departure.value = base
      plan.value = {
        points: sampled, hourly, base, requestedAt: now,
        places: located, intervalKm, duration: route.duration, label: formatKm(route.distance),
      }
      status.value = 'ready'
      loadNames(sampled, stale)
    } catch (err) {
      if (stale()) return
      // Los fallos de red (TypeError) y los tiempos agotados (DOMException) no traen mensaje útil
      error.value = err instanceof TypeError || err instanceof DOMException ? 'No hay conexión con el servicio. Revisa tu red y prueba otra vez.' : err.message
      status.value = 'error'
    }
  }

  // Los nombres llegan poco a poco, empezando por los tramos con avisos
  async function loadNames(sampled, stale) {
    const flagged = new Set(alerts.value.flatMap((a) => [a.index, a.endIndex]))
    const queue = sampled
      .map((p, i) => ({ ...p, i }))
      .filter((p) => p.role === 'way')
      .sort((a, b) => flagged.has(b.i) - flagged.has(a.i) || a.i - b.i)
    for (const { lat, lon, i } of queue) {
      const name = await reverseGeocode(lat, lon, stale)
      if (stale()) return
      if (name) names.value[i] = name
    }
  }

  return { status, step, error, plan, forecast, alerts, options, best, departure, selected, search }
}
