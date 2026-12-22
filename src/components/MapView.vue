<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { formatTemp, formatTime } from '../utils/format.js'
import { weatherLabel, weatherSvg } from '../utils/weatherIcons.js'

const props = defineProps({
  forecast: { type: Array, default: () => [] },
  selected: { type: Number, default: null },
  routeKey: { type: Object, default: null }, // cambia solo cuando hay ruta nueva
})
const emit = defineEmits(['select'])

const el = ref(null)
let map, lines, markers, observer
let markerList = []

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function markerIcon(p, isSelected) {
  return L.divIcon({
    className: `pin pin--${p.role}${isSelected ? ' pin--selected' : ''}`,
    html: `<span class="pin__plate">${weatherSvg(p.code, p.isDay)}<b>${formatTemp(p.temperature)}</b></span>`,
    iconSize: [62, 34],
    iconAnchor: [31, 40],
  })
}

function draw() {
  lines.clearLayers()
  markers.clearLayers()
  markerList = []
  if (!props.forecast.length) return

  const whole = props.forecast.flatMap((p) => p.path)
  L.polyline(whole, { className: 'route-casing', weight: 11, interactive: false }).addTo(lines)
  props.forecast.forEach((p) => {
    L.polyline(p.path, { className: `route route--${p.rain}`, weight: 7, lineCap: 'butt', interactive: false }).addTo(lines)
  })
  L.polyline(whole, { className: 'route-dash', weight: 1.5, dashArray: '7 8', interactive: false }).addTo(lines)

  markerList = props.forecast.map((p, i) => {
    const marker = L.marker([p.lat, p.lon], {
      icon: markerIcon(p, i === props.selected),
      zIndexOffset: i === props.selected ? 2000 : p.role === 'way' ? 0 : 1000,
      alt: `${p.name}, ${formatTime(p.arrival)}, ${weatherLabel(p.code)}`,
    })
    marker.on('click', () => emit('select', i))
    return marker.addTo(markers)
  })
  declutter()
}

/** Oculta los carteles que se pisarían; origen, destino, paradas y el elegido van primero. */
function declutter() {
  const taken = []
  const rank = (i) => (i === props.selected ? 0 : props.forecast[i].role !== 'way' ? 1 : 2)
  markerList
    .map((m, i) => ({ m, i, at: map.latLngToLayerPoint(m.getLatLng()) }))
    .sort((a, b) => rank(a.i) - rank(b.i) || a.i - b.i)
    .forEach(({ m, i, at }) => {
      const clash = taken.some((t) => Math.abs(t.x - at.x) < 66 && Math.abs(t.y - at.y) < 38)
      const show = i === props.selected || !clash
      if (show) taken.push(at)
      m.getElement()?.classList.toggle('pin--hidden', !show)
    })
}

function fit() {
  if (!props.forecast.length) return
  map.fitBounds(L.latLngBounds(props.forecast.flatMap((p) => p.path)), { paddingTopLeft: [44, 56], paddingBottomRight: [44, 24], animate: false })
}

onMounted(() => {
  map = L.map(el.value, {
    center: [40.2, -3.7], zoom: 6, zoomControl: false, zoomSnap: 0.25,
    // Con el dedo, un toque desplaza la página y dos mueven el mapa
    dragging: !matchMedia('(pointer: coarse)').matches,
  })
  L.control.zoom({ position: 'topright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(map)
  map.attributionControl.setPrefix(false)
  lines = L.layerGroup().addTo(map)
  markers = L.layerGroup().addTo(map)
  map.on('zoomend', declutter)
  draw()
  fit()
  observer = new ResizeObserver(() => { map.invalidateSize(); fit() })
  observer.observe(el.value)
})

onUnmounted(() => {
  observer?.disconnect()
  map?.remove()
})

watch(() => props.forecast, draw)
watch(() => props.routeKey, fit, { flush: 'post' })
watch(() => props.selected, (i) => {
  draw()
  const p = props.forecast[i]
  if (p) map.panInside([p.lat, p.lon], { padding: [70, 70], animate: !reducedMotion() })
})
</script>

<template>
  <div ref="el" class="map" role="application" aria-label="Mapa de la ruta" />
</template>

<style lang="scss">
.map { width: 100%; height: 100%; isolation: isolate; }

.route-casing { stroke: #fff; stroke-linejoin: round; }
.route { stroke: #343a41; stroke-linejoin: round; transition: stroke 0.25s; }
.route--1 { stroke: var(--rain-1); }
.route--2 { stroke: var(--rain-2); }
.route--3 { stroke: var(--rain-3); }
.route-dash { stroke: #fff; }

.pin { filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.35)); }
.pin--hidden { display: none; }
.pin__plate {
  position: relative; display: flex; align-items: center; justify-content: center; gap: 2px; height: 34px;
  background: var(--panel); color: var(--ink); border-radius: 7px; font-size: 15px;
  b { font-weight: 800; }
  svg { width: 26px; height: 26px; }
  &::after {
    content: ''; position: absolute; top: 100%; left: 50%; translate: -50% 0;
    border: 6px solid transparent; border-top-color: var(--panel); border-bottom: 0;
  }
}
.pin--origin .pin__plate, .pin--destination .pin__plate, .pin--stop .pin__plate {
  background: var(--sign); color: #fff;
  &::after { border-top-color: var(--sign); }
}
.pin--selected .pin__plate {
  background: var(--mark); color: #1a2027;
  &::after { border-top-color: var(--mark); }
}
</style>
