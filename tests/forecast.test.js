import test from 'node:test'
import assert from 'node:assert/strict'
import { bestDeparture, compareDepartures, findAlerts, forecastAt, rainLevel, sampleHour } from '../src/utils/forecast.js'
import { parseRoute, samplePoints } from '../src/services/routingService.js'
import { fromQuery, toQuery } from '../src/utils/shareUrl.js'

const T0 = 1_800_000_000
const series = (n, over = {}) => ({
  time: Array.from({ length: n }, (_, i) => T0 + i * 3600),
  temperature_2m: Array(n).fill(15), weather_code: Array(n).fill(1), is_day: Array(n).fill(1),
  wind_speed_10m: Array(n).fill(10), wind_gusts_10m: Array(n).fill(20), wind_direction_10m: Array(n).fill(90),
  visibility: Array(n).fill(20000), precipitation: Array(n).fill(0), precipitation_probability: Array(n).fill(0),
  ...over,
})

test('la lluvia sale de la casilla siguiente, que acumula la hora en curso', () => {
  const precipitation = Array(6).fill(0)
  precipitation[3] = 4
  const h = series(6, { precipitation })
  assert.equal(sampleHour(h, T0 + 2.5 * 3600).precipitation, 4)
  assert.equal(sampleHour(h, T0 + 3.1 * 3600).precipitation, 0)
})

test('fuera del rango del pronóstico no se inventa nada', () => {
  assert.equal(sampleHour(series(3), T0 - 1), null)
  assert.equal(sampleHour(series(3), T0 + 2 * 3600), null)
})

test('umbrales de lluvia', () => {
  assert.deepEqual([null, 0.05, 0.1, 2, 2.1, 15, 16].map(rainLevel), [0, 0, 1, 1, 2, 2, 3])
})

test('los avisos agrupan puntos seguidos', () => {
  const p = (name, rain) => ({ name, rain, code: rain ? 61 : 1, temperature: 10, gusts: 20, visibility: 9000, arrival: T0 })
  const alerts = findAlerts([p('A', 0), p('B', 1), p('C', 2), p('D', 0), p('E', 1)])
  assert.equal(alerts.length, 2)
  assert.match(alerts[0].title + ' ' + alerts[0].where, /Lluvia moderada entre B y C/)
  assert.match(alerts[1].where, /en E/)
})

test('recomienda la salida seca más cercana', () => {
  const precipitation = Array(40).fill(0)
  for (let i = 9; i <= 12; i++) precipitation[i] = 5
  const points = [{ offset: 0 }, { offset: 1800 }]
  const h = series(40, { precipitation })
  const base = T0 + 10 * 3600
  const best = bestDeparture(compareDepartures(points, [h, h], base, T0), base)
  assert.equal(best.departure, T0 + 12 * 3600)
  assert.equal(forecastAt(points, [h, h], best.departure).every((p) => p.rain === 0), true)
})

test('la hora de paso sigue el recorrido real, con sus paradas', () => {
  // Ida y vuelta: el último punto vuelve al origen, pero tarda el viaje entero
  const line = Array.from({ length: 11 }, (_, i) => [-4 + i * 0.1, 40])
  const leg = { duration: 6000, annotation: { distance: Array(10).fill(8500), duration: Array(10).fill(500) } }
  const route = parseRoute({ duration: 12000, legs: [leg, leg], geometry: { coordinates: [...line, ...line.slice(0, -1).reverse()] } })
  const pts = samplePoints(route, 30)
  assert.deepEqual(pts.map((p) => p.role).filter((r) => r !== 'way'), ['origin', 'stop', 'destination'])
  assert.equal(Math.round(pts.at(-1).offset), 12000)
  assert.equal(Math.round(pts.find((p) => p.role === 'stop').offset), 6000)
  assert.ok(pts.every((p, i) => !i || p.offset > pts[i - 1].offset))
})

test('la ruta sobrevive al viaje por la URL', () => {
  const places = [{ name: 'Málaga, España', lat: 36.72, lon: -4.42 }, { name: 'A Coruña & co', lat: 43.36, lon: -8.41 }]
  assert.deepEqual(fromQuery(toQuery({ places, departure: T0, intervalKm: 40 })), { places, departure: T0, intervalKm: 40 })
  assert.equal(fromQuery('?de=x&a=y'), null)
})
