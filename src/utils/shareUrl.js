// La ruta viaja en la URL para poder compartirla o guardarla en favoritos.
const encode = (p) => `${p.name}@${p.lat.toFixed(4)},${p.lon.toFixed(4)}`

function decode(text) {
  const m = /^(.{1,120})@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(text ?? '')
  if (!m || Math.abs(m[2]) > 90 || Math.abs(m[3]) > 180) return null
  return { name: m[1], lat: Number(m[2]), lon: Number(m[3]) }
}

export function toQuery({ places, departure, intervalKm }) {
  const q = new URLSearchParams()
  q.set('de', encode(places[0]))
  places.slice(1, -1).forEach((p) => q.append('por', encode(p)))
  q.set('a', encode(places[places.length - 1]))
  q.set('salida', String(departure))
  q.set('cada', String(intervalKm))
  return `?${q}`
}

export function fromQuery(search) {
  const q = new URLSearchParams(search)
  const places = [q.get('de'), ...q.getAll('por'), q.get('a')].map(decode)
  if (places.some((p) => !p)) return null
  const interval = Math.round(Number(q.get('cada')) / 10) * 10
  return {
    places,
    departure: Number(q.get('salida')) || 0,
    intervalKm: interval >= 20 && interval <= 100 ? interval : 30,
  }
}
