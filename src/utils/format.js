const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })
const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'long' })
const DIRECTIONS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste']

export const formatTime = (ts) => time.format(ts * 1000)
export const formatWeekday = (ts) => weekday.format(ts * 1000)
export const sameDay = (a, b) => new Date(a * 1000).toDateString() === new Date(b * 1000).toDateString()
export const formatKm = (m) => `${Math.round(m / 1000).toLocaleString('es-ES')} km`
export const formatMm = (mm) => mm.toFixed(1).replace('.', ',')
export const formatTemp = (t) => (t == null ? '?' : `${Math.round(t) || 0}°`)
export const windFrom = (deg) => DIRECTIONS[Math.round(deg / 45) % 8]
export const formatVisibility = (m) => {
  if (m == null) return 'sin dato'
  return m >= 1000 ? `${Math.min(Math.round(m / 1000), 50)} km` : `${Math.round(m / 50) * 50} m`
}

export function formatDuration(s) {
  const min = Math.round(s / 60)
  const h = Math.floor(min / 60)
  return h ? `${h}\u00a0h ${min % 60}\u00a0min` : `${min} min`
}
