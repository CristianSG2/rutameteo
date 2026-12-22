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
  <form class="form" @submit.prevent="submit">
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
.form { display: flex; flex-direction: column; gap: 18px; }

.places { list-style: none; display: flex; flex-direction: column; gap: 14px; }
.place {
  position: relative; display: flex; align-items: flex-end; gap: 14px;
  // La carretera que une los puntos
  &:not(:last-child)::before {
    content: ''; position: absolute; left: 7px; top: 47px; bottom: -28px; width: 2px;
    background: repeating-linear-gradient(#fff 0 7px, transparent 7px 13px);
  }
}
.place__node {
  flex: none; width: 16px; height: 16px; margin-bottom: 12px;
  border: 3px solid #fff; border-radius: 50%;
  &--end { background: #fff; }
}

.icon-btn {
  flex: none; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 8px;
  svg { width: 18px; stroke: #fff; stroke-width: 2.5; stroke-linecap: round; }
  &:hover { background: var(--sign-deep); }
}

.tools { display: flex; gap: 20px; padding-left: 30px; margin-top: -6px; }
.link-btn {
  min-height: 32px; font-weight: 600; text-decoration: underline;
  text-decoration-color: rgb(255 255 255 / 0.4); text-underline-offset: 4px;
  &:hover { text-decoration-color: #fff; }
}

.when { display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; }
.field {
  min-width: 0;
  span { display: block; font-size: 14px; color: var(--sign-soft); margin-bottom: 4px; }
  input {
    width: 100%; height: 44px; padding: 0 10px; color: #fff; color-scheme: dark; font-weight: 600;
    background: var(--sign-deep); border: 0; border-radius: 6px;
  }
}

.range {
  display: block;
  span { color: var(--sign-soft); font-size: 14px; }
  strong { color: #fff; font-size: 16px; }
  input { display: block; width: 100%; height: 28px; accent-color: #fff; cursor: pointer; }
}

.submit {
  min-height: 52px; background: #fff; color: #0a4a9e; border-radius: 8px;
  font-size: 19px; font-weight: 800;
  &:hover:not(:disabled) { background: #dfeafa; }
  &:active:not(:disabled) { transform: translateY(1px); }
  &:disabled { opacity: 0.6; cursor: progress; }
}
</style>
