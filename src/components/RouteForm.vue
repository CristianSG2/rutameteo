<script setup>
import { computed, ref } from 'vue'
import AutocompleteInput from './AutocompleteInput.vue'
import { FORECAST_DAYS } from '../services/weatherService.js'

const props = defineProps({
  loading: { type: Boolean, default: false },
  initial: { type: Object, default: null },
})
const emit = defineEmits(['search'])

const pad = (n) => String(n).padStart(2, '0')
const toDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

let nextId = 0
const place = (p) => ({ id: nextId++, value: { name: p?.name ?? '', lat: p?.lat ?? null, lon: p?.lon ?? null } })

const places = ref((props.initial?.places ?? [null, null]).map(place))
const start = new Date(props.initial?.departure ? props.initial.departure * 1000 : Date.now())
const date = ref(toDate(start))
const time = ref(toTime(start))
const intervalKm = ref(props.initial?.intervalKm ?? 30)
const minDate = toDate(new Date())
const maxDate = toDate(new Date(Date.now() + (FORECAST_DAYS - 2) * 86400000))

const labelFor = (i) => (i === 0 ? 'Origen' : i === places.value.length - 1 ? 'Destino' : 'Parada')
const departure = computed(() => Math.floor(new Date(`${date.value}T${time.value}`).getTime() / 1000))

const addStop = () => places.value.splice(-1, 0, place())
const removeStop = (i) => places.value.splice(i, 1)
const reverse = () => places.value.reverse()

function submit() {
  const filled = places.value.map((p) => ({ ...p.value, name: p.value.name.trim() }))
  const last = filled.length - 1
  if (!filled[0].name || !filled[last].name || !departure.value) return
  emit('search', {
    places: filled.filter((p, i) => p.name || i === 0 || i === last),
    departure: departure.value,
    intervalKm: intervalKm.value,
  })
}

function load(names) {
  places.value = names.map(place)
  submit()
}
/** Refleja en el formulario la hora elegida en la comparativa. */
function setDeparture(ts) {
  if (ts === departure.value) return
  const d = new Date(ts * 1000)
  date.value = toDate(d)
  time.value = toTime(d)
}
defineExpose({ load, setDeparture })
</script>

<template>
  <form class="form" :class="{ 'form--stops': places.length > 2, 'form--long': places.length > 3 }" @submit.prevent="submit">
    <ol class="places">
      <li v-for="(p, i) in places" :key="p.id" class="place">
        <span class="place__node" :class="{ 'place__node--end': i === places.length - 1 }" aria-hidden="true" />
        <AutocompleteInput
          v-model="p.value"
          :label="labelFor(i)"
          :placeholder="i === 0 ? '¿Desde dónde?' : i === places.length - 1 ? '¿A dónde?' : '¿Por dónde?'"
          :required="i === 0 || i === places.length - 1"
        />
        <button v-if="i > 0 && i < places.length - 1" type="button" class="icon-btn" aria-label="Quitar parada" @click="removeStop(i)">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
        </button>
      </li>
    </ol>

    <div class="tools">
      <button type="button" class="link-btn" @click="addStop">Añadir parada</button>
      <button type="button" class="link-btn" @click="reverse">Invertir ruta</button>
    </div>

    <div class="when">
      <label class="field"><span>Día de salida</span><input v-model="date" type="date" required :min="minDate" :max="maxDate" /></label>
      <label class="field"><span>Hora</span><input v-model="time" type="time" required /></label>
    </div>

    <label class="range">
      <span>Mirar el tiempo cada <strong>{{ intervalKm }} km</strong></span>
      <input v-model.number="intervalKm" type="range" min="20" max="100" step="10" />
    </label>

    <button type="submit" class="submit" :disabled="loading">{{ loading ? 'Calculando' : 'Ver el tiempo en la ruta' }}</button>
  </form>
</template>

<style lang="scss" scoped>
@use '../assets/styles/mixins' as *;

// Móvil: todo en vertical. Tableta: los lugares arriba. Escritorio: una barra.
@mixin stacked {
  grid-template: 'places places places' auto 'when tools submit' auto 'when range submit' auto / 290px 1fr auto;
  gap: 2px 24px; align-items: end;
}
.form {
  display: grid; grid-template: 'places' auto 'tools' auto 'when' auto 'range' auto 'submit' auto / minmax(0, 1fr); gap: 18px;
  @include tablet { @include stacked; }
}
.form:not(.form--stops) {
  @include desktop {
    grid-template: 'places when submit' auto 'tools range .' auto / minmax(0, 1fr) 290px auto;
    gap: 4px 22px;
  }
}
// Con paradas, los lugares ocupan la fila entera; en pantallas anchas cabe una sola sin apretar
.form--stops:not(.form--long) {
  @media (min-width: 1400px) {
    grid-template: 'places when submit' auto 'tools range .' auto / minmax(0, 1fr) 290px auto;
    gap: 4px 22px;
  }
}

.places {
  grid-area: places; min-width: 0; list-style: none; display: flex; flex-direction: column; gap: 14px;
  @include tablet { flex-direction: row; gap: 18px; }
}
.place {
  position: relative; display: flex; align-items: flex-end; gap: 14px;
  @include tablet { flex: 1; min-width: 0; gap: 9px; }
  // La carretera que une los puntos
  &:not(:last-child)::before {
    content: ''; position: absolute; left: 7px; top: 47px; bottom: -28px; width: 2px;
    background: repeating-linear-gradient(var(--ink) 0 7px, transparent 7px 13px);
    @include tablet { display: none; }
  }
}
.place__node {
  flex: none; width: 16px; height: 16px; margin-bottom: 12px;
  border: 3px solid var(--ink); border-radius: 50%;
  @include tablet { width: 13px; height: 13px; margin-bottom: 11px; }
  &--end { background: var(--ink); }
}

.icon-btn {
  flex: none; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 8px;
  @include tablet { width: 32px; margin-left: -6px; }
  svg { width: 16px; stroke: var(--ink); stroke-width: 2.5; stroke-linecap: round; }
  &:hover { background: var(--panel-alt); }
}

.tools {
  grid-area: tools; display: flex; gap: 20px; padding-left: 30px; margin-top: -6px;
  @include tablet { padding: 0; margin: 0; }
}
.link-btn {
  min-height: 32px; font-weight: 600; white-space: nowrap; text-decoration: underline;
  text-decoration-color: var(--line); text-decoration-thickness: 2px; text-underline-offset: 4px;
  &:hover { text-decoration-color: currentColor; }
}

.when { grid-area: when; display: grid; grid-template-columns: 1.35fr 1fr; gap: 10px; }
.field {
  min-width: 0;
  span { display: block; font-size: 14px; color: var(--ink-soft); margin-bottom: 4px; }
  input {
    width: 100%; height: 44px; padding: 0 10px; font-weight: 600;
    background: var(--panel-alt); border: 0; border-radius: 6px;
    @include tablet { height: 40px; }
  }
}

.range {
  grid-area: range; display: block; white-space: nowrap;
  @include tablet { display: flex; align-items: center; gap: 12px; min-height: 32px; }
  span { color: var(--ink-soft); font-size: 14px; }
  strong { display: inline-block; min-width: 3.6em; color: var(--ink); font-size: 16px; }
  input {
    display: block; width: 100%; min-width: 0; height: 28px; accent-color: var(--ink); cursor: pointer;
    @include tablet { flex: 1; max-width: 160px; }
  }
}

.submit {
  grid-area: submit; min-height: 52px; padding: 2px 22px 0; background: var(--mark); color: #1a2027; border-radius: 8px;
  font-size: 19px; font-weight: 800; white-space: nowrap;
  @include tablet { min-height: 40px; font-size: 17px; }
  &:hover:not(:disabled) { background: #ffdb57; }
  &:focus-visible { outline-color: var(--ink); }
  &:active:not(:disabled) { transform: translateY(1px); }
  &:disabled { opacity: 0.6; cursor: progress; }
}
</style>
