<script setup>
import { computed, ref } from 'vue'
import { formatDuration, formatTemp, formatTime, formatWeekday, sameDay } from '../utils/format.js'

const props = defineProps({
  forecast: { type: Array, required: true },
  alerts: { type: Array, required: true },
  plan: { type: Object, required: true },
})
defineEmits(['select'])

const main = computed(() => props.alerts[0])
const rest = computed(() => props.alerts.slice(1, 4))
const hidden = computed(() => props.alerts.length - 1 - rest.value.length)

const summary = computed(() => {
  const temps = props.forecast.map((p) => p.temperature)
  const first = props.forecast[0]
  const last = props.forecast[props.forecast.length - 1]
  const day = sameDay(first.arrival, last.arrival) ? '' : ` del ${formatWeekday(last.arrival)}`
  return `Sales a las ${formatTime(first.arrival)} y llegas a las ${formatTime(last.arrival)}${day}. `
    + `${props.plan.label} en ${formatDuration(props.plan.duration)}, entre ${formatTemp(Math.min(...temps))} y ${formatTemp(Math.max(...temps))}.`
})

const shareLabel = ref('Compartir ruta')
async function share() {
  const url = location.href
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ title: 'rutameteo', url }).catch(() => {})
    return
  }
  try {
    await navigator.clipboard.writeText(url)
    shareLabel.value = 'Enlace copiado'
  } catch {
    shareLabel.value = 'Copia la dirección del navegador'
  }
  setTimeout(() => { shareLabel.value = 'Compartir ruta' }, 2500)
}
</script>

<template>
  <div class="verdict" aria-live="polite">
    <h2 v-if="main" class="verdict__title">{{ main.title }} {{ main.where }}, {{ main.when }}</h2>
    <h2 v-else class="verdict__title">Carretera seca en todo el recorrido</h2>
    <p class="verdict__summary">{{ summary }}</p>

    <ul v-if="rest.length" class="alerts">
      <li v-for="a in rest" :key="a.id + a.index">
        <button type="button" class="alert" @click="$emit('select', a.index)">
          <!-- Señal de peligro: triángulo blanco con borde rojo -->
          <svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 2.500 22 20H2z" /><path class="alert__bang" d="M12 9v5m0 2.500v.500" /></svg>
          <span><strong>{{ a.title }}</strong> {{ a.where }}, {{ a.when }}</span>
        </button>
      </li>
    </ul>
    <p v-if="hidden > 0" class="verdict__summary">Y {{ hidden }} {{ hidden === 1 ? 'aviso' : 'avisos' }} más, marcados en el perfil.</p>
    <button type="button" class="share" @click="share">{{ shareLabel }}</button>
  </div>
</template>

<style lang="scss" scoped>
.verdict__title { font-size: clamp(21px, 1.9vw, 27px); font-weight: 800; line-height: 1.15; letter-spacing: -0.015em; text-wrap: balance; }
.verdict__summary { margin-top: 6px; color: var(--ink-soft); max-width: 62ch; }

.alerts { list-style: none; margin-top: 8px; }
.alert {
  display: flex; align-items: flex-start; gap: 9px; text-align: left; padding: 4px 0; line-height: 1.3;
  &:hover span { text-decoration: underline; text-underline-offset: 3px; }
  svg { flex: none; width: 21px; margin-top: -1px; fill: #fff; stroke: var(--alert); stroke-width: 2.6; stroke-linejoin: round; }
  .alert__bang { stroke: #1a2027; stroke-width: 2; stroke-linecap: round; }
}
.share {
  margin-top: 6px; min-height: 32px; font-weight: 700; text-decoration: underline;
  text-decoration-color: var(--line); text-decoration-thickness: 2px; text-underline-offset: 4px;
  &:hover { text-decoration-color: currentColor; }
}
</style>
