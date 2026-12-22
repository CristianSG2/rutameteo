<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import WeatherIcon from './WeatherIcon.vue'
import { formatMm, formatTemp, formatTime, formatVisibility, windFrom } from '../utils/format.js'
import { weatherLabel } from '../utils/weatherIcons.js'

const props = defineProps({
  forecast: { type: Array, required: true },
  selected: { type: Number, default: null },
  wrap: { type: Boolean, default: false }, // en filas, para ver el viaje entero sin desplazarse
})
const emit = defineEmits(['select'])

const TEMP_H = 62
const COL_W = 82
const LEGEND_W = 122
const root = ref(null)
const width = ref(0)
let observer

onMounted(() => {
  observer = new ResizeObserver(([entry]) => { width.value = entry.contentRect.width })
  observer.observe(root.value)
})
onUnmounted(() => observer?.disconnect())

const perRow = computed(() => {
  const total = props.forecast.length
  if (!props.wrap || !width.value) return total
  const max = Math.max(4, Math.floor((width.value - LEGEND_W) / COL_W))
  return Math.ceil(total / Math.ceil(total / max)) // filas equilibradas
})
const rows = computed(() => {
  const out = []
  for (let start = 0; start < props.forecast.length; start += perRow.value) {
    out.push({ start, points: props.forecast.slice(start, start + perRow.value) })
  }
  return out
})

const scale = computed(() => {
  const t = props.forecast.map((p) => p.temperature)
  const mid = (Math.min(...t) + Math.max(...t)) / 2
  // Al menos 8 grados de rango, para no exagerar variaciones pequeñas
  const half = Math.max(4, (Math.max(...t) - Math.min(...t)) / 2)
  return (v) => TEMP_H - 8 - ((v - mid + half) / (2 * half)) * (TEMP_H - 34)
})
const curve = (points) => points.map((p, i) => `${i * 100 + 50},${scale.value(p.temperature).toFixed(1)}`).join(' ')
// Raíz cuadrada: la llovizna se ve y el diluvio no se sale
const rainHeight = (mm) => (mm < 0.1 ? 0 : Math.min(100, 14 + Math.sqrt(mm) * 22))

const pretty = (name) => name.replace(/^el km/, 'km')
const describe = (p) =>
  `${pretty(p.name)} a las ${formatTime(p.arrival)}: ${weatherLabel(p.code)}, ${formatTemp(p.temperature)}, `
  + `${p.rain ? `${formatMm(p.precipitation)} milímetros de lluvia` : 'sin lluvia'}`
  + `${p.probability != null ? `, probabilidad ${p.probability} %` : ''}, `
  + `viento del ${windFrom(p.windDirection)} a ${Math.round(p.wind)} km/h, visibilidad ${formatVisibility(p.visibility)}`

watch(() => props.selected, async (i) => {
  if (i == null) return
  await nextTick()
  const col = root.value?.querySelectorAll('.col')[i]
  if (!col) return
  if (props.wrap) return col.scrollIntoView({ block: 'nearest' })
  const box = root.value
  const left = col.offsetLeft - box.clientWidth / 2 + col.offsetWidth / 2
  box.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
})
</script>

<template>
  <div ref="root" class="profile" tabindex="0" role="region" aria-label="Perfil del tiempo en la ruta">
    <div v-for="row in rows" :key="row.start" class="profile__track" :style="{ '--n': perRow }">
      <div class="legend" aria-hidden="true">
        <span class="legend__temp">Temperatura</span>
        <span class="legend__rain">Lluvia por hora</span>
        <span class="legend__road" />
        <span class="legend__row">Probabilidad</span>
        <span class="legend__row">Viento, km/h</span>
        <span class="legend__row">Visibilidad</span>
      </div>
      <div class="cols">
        <svg class="curve" :viewBox="`0 0 ${perRow * 100} ${TEMP_H}`" preserveAspectRatio="none" aria-hidden="true">
          <polyline :points="curve(row.points)" />
        </svg>
        <button
          v-for="(p, i) in row.points"
          :key="row.start + i"
          type="button"
          class="col"
          :class="[`col--${p.role}`, { 'col--selected': row.start + i === selected }]"
          :aria-pressed="row.start + i === selected"
          :aria-label="describe(p)"
          @click="emit('select', row.start + i === selected ? null : row.start + i)"
        >
          <span class="col__name">{{ pretty(p.name) }}</span>
          <span class="col__time">{{ formatTime(p.arrival) }}</span>
          <WeatherIcon class="col__icon" :code="p.code" :is-day="p.isDay" :title="weatherLabel(p.code)" />
          <span class="col__temp">
            <span class="col__dot" :style="{ top: `${scale(p.temperature)}px` }"><b>{{ formatTemp(p.temperature) }}</b></span>
          </span>
          <span class="col__rain">
            <span v-if="p.rain" class="col__mm">{{ formatMm(p.precipitation) }} mm</span>
            <span class="col__bar" :class="`col__bar--${p.rain}`" :style="{ height: `${rainHeight(p.precipitation) * 0.4}px` }" />
          </span>
          <span class="col__road" :class="`col__road--${p.rain}`"><span class="col__km">{{ Math.round(p.distance / 1000) }}</span></span>
          <span class="col__row">{{ p.probability != null ? `${p.probability} %` : 'sin dato' }}</span>
          <span class="col__row" :class="{ 'col__row--bad': p.gusts >= 70 }">
            <svg class="col__arrow" viewBox="0 0 16 16" :style="{ rotate: `${p.windDirection + 180}deg` }"><path d="M8 14V3M4 7l4-4 4 4" /></svg>
            {{ Math.round(p.wind) }}
          </span>
          <span class="col__row" :class="{ 'col__row--bad': p.visibility != null && p.visibility < 1000 }">{{ formatVisibility(p.visibility) }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/mixins' as *;

$name: 38px; $time: 22px; $icon: 42px; $temp: 62px; $rain: 58px; $road: 30px; $row: 25px;

.profile { overflow-x: auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
.profile__track {
  display: flex; width: max-content; min-width: 100%;
  & + & { border-top: 1px solid var(--line); }
}

.legend {
  display: none; position: sticky; left: 0; z-index: 3; flex: none; width: 122px; padding: calc(8px + #{$name + $time + $icon}) 10px 0 20px;
  background: var(--panel); color: var(--ink-soft); font-size: 14px; border-right: 1px solid var(--line);
  @include tablet { display: block; }
  &__temp, &__rain, &__road, &__row { display: flex; align-items: center; }
  &__temp { height: $temp; }
  &__rain { height: $rain; align-items: flex-end; padding-bottom: 6px; }
  &__road { height: $road; }
  &__row { height: $row; }
}

.cols { position: relative; flex: 1 0 calc(var(--n) * 82px); width: calc(var(--n) * 82px); display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }

.curve {
  position: absolute; z-index: 1; left: 0; top: 8px + $name + $time + $icon; width: 100%; height: $temp; pointer-events: none;
  polyline { fill: none; stroke: var(--temp); stroke-width: 3; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
}

.col {
  display: flex; flex-direction: column; align-items: stretch; padding: 8px 0 10px; text-align: center; line-height: 1.15;
  &:hover { background: var(--panel-alt); }
  &:focus-visible { outline-offset: -3px; }
  &--selected { background: var(--panel-alt); box-shadow: inset 0 5px 0 var(--mark); }
}
.col__name {
  height: $name - 4px; margin: 4px 4px 0; line-height: 17px; font-size: 14px; font-weight: 600; overflow: hidden;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; hyphens: auto; overflow-wrap: break-word;
}
.col--origin, .col--destination, .col--stop { .col__name { font-weight: 800; } }
.col__time { height: $time; padding-top: 3px; color: var(--ink-soft); }
.col__icon { align-self: center; height: $icon; }
.col__temp { position: relative; height: $temp; }
.col__dot {
  position: absolute; z-index: 2; left: 50%; width: 9px; height: 9px; margin: -4.5px; border-radius: 50%; background: var(--temp);
  b { position: absolute; bottom: 9px; left: 50%; translate: -45% 0; font-size: 18px; font-weight: 800; line-height: 1; }
}
.col__rain { height: $rain; display: flex; flex-direction: column; justify-content: flex-end; gap: 3px; }
.col__mm { font-size: 14px; font-weight: 700; color: var(--rain-ink); }
.col__bar {
  transition: height 0.25s;
  &--1 { background: var(--rain-1); }
  &--2 { background: var(--rain-2); }
  &--3 { background: var(--rain-3); }
}
// La carretera: asfalto con línea discontinua e hitos kilométricos
.col__road {
  height: $road; display: grid; place-items: center; transition: background-color 0.25s;
  background: repeating-linear-gradient(90deg, #fff 0 10px, transparent 10px 22px) center / 88px 2px repeat-x var(--road);
  &--1 { background-color: var(--rain-1); }
  &--2 { background-color: var(--rain-2); }
  &--3 { background-color: var(--rain-3); }
}
.col__km { min-width: 34px; padding: 3px 5px 1px; background: #fff; color: #1a2027; border-radius: 3px; font-size: 14px; font-weight: 800; }
.col__row {
  height: $row; display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 15px; padding-top: 4px;
  &--bad { color: var(--alert); font-weight: 800; }
}
.col__arrow { width: 14px; margin-top: -3px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
