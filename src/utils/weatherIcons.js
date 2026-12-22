// Iconos propios en SVG, compartidos por el perfil (Vue) y el mapa (Leaflet).
const CLOUD = 'M13 31a8 8 0 0 1 .8-16A11.5 11.5 0 0 1 36 17.5 7 7 0 0 1 35.500 31z'
const cloud = (y = 0, fill = '#9fb0c0') => `<path d="${CLOUD}" transform="translate(0 ${y})" fill="${fill}"/>`
const rays = (cx, cy, r, len) => Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4
  const p = (d) => `${(cx + Math.cos(a) * d).toFixed(1)} ${(cy + Math.sin(a) * d).toFixed(1)}`
  return `M${p(r)}L${p(r + len)}`
}).join('')
const sun = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f7b500"/><path d="${rays(cx, cy, r + 3, 4)}" stroke="#f7b500" stroke-width="3" stroke-linecap="round"/>`
const moon = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M20 4A15 15 0 1 0 36 25 13 13 0 0 1 20 4z" fill="#8d9fe0"/>`
const drops = (xs) => `<path d="${xs.map((x) => `M${x} 34l-3 8`).join('')}" stroke="#1b7fe0" stroke-width="3" stroke-linecap="round"/>`
const flakes = [[15, 36], [25, 36], [35, 36], [20, 43], [30, 43]]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#4fb3e8"/>`).join('')

const ART = {
  clear: (day) => (day ? sun(24, 24, 9) : moon(3, 3, 1)),
  partly: (day) => (day ? sun(31, 16, 7) : moon(17, 0, 0.7)) + cloud(8),
  cloudy: () => cloud(-3, '#c3ced8') + cloud(6, '#8697a8'),
  fog: () => cloud(-6) + '<path d="M9 32h30M13 39h22" stroke="#8697a8" stroke-width="3" stroke-linecap="round"/>',
  rain: () => cloud(-3, '#8697a8') + drops([17, 26, 35]),
  showers: (day) => (day ? sun(32, 12, 6) : moon(20, -2, 0.6)) + cloud(-1) + drops([20, 31]),
  snow: () => cloud(-3, '#8697a8') + flakes,
  storm: () => cloud(-3, '#6d7d8e') + '<path d="M26 26l-8 11h6l-2 9 10-13h-7l3-7z" fill="#f7b500"/>',
  unknown: () => cloud(2, '#c3ced8'),
}

const CODES = [
  [0, 0, 'clear', 'Despejado'],
  [1, 2, 'partly', 'Nubes y claros'],
  [3, 3, 'cloudy', 'Nublado'],
  [45, 48, 'fog', 'Niebla'],
  [51, 57, 'rain', 'Llovizna'],
  [61, 67, 'rain', 'Lluvia'],
  [71, 77, 'snow', 'Nieve'],
  [80, 82, 'showers', 'Chubascos'],
  [85, 86, 'snow', 'Chubascos de nieve'],
  [95, 99, 'storm', 'Tormenta'],
]
const find = (code) => CODES.find(([min, max]) => code != null && code >= min && code <= max)

export const weatherLabel = (code) => find(code)?.[3] ?? 'Sin datos'
export const weatherSvg = (code, isDay = true) =>
  `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">${ART[find(code)?.[2] ?? 'unknown'](isDay)}</svg>`
