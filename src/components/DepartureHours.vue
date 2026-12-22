<script setup>
import { computed } from 'vue'
import { formatTime, formatWeekday, sameDay } from '../utils/format.js'

const props = defineProps({
  options: { type: Array, required: true },
  best: { type: Object, default: null },
  base: { type: Number, required: true },
  modelValue: { type: Number, required: true },
})
const emit = defineEmits(['update:modelValue'])

const RAIN = ['sin lluvia', 'lluvia débil', 'lluvia moderada', 'lluvia fuerte']
const dayOf = (ts) => (sameDay(ts, props.base) ? '' : ` del ${formatWeekday(ts)}`)
const describe = (o) => {
  const pct = Math.round(o.wet * 100)
  const rain = pct ? `${RAIN[o.rain]} en el ${pct} % de la ruta` : RAIN[0]
  const other = o.hazards ? ` y ${o.hazards} ${o.hazards === 1 ? 'aviso' : 'avisos'} más` : ''
  return `Saliendo a las ${formatTime(o.departure)}${dayOf(o.departure)}: ${rain}${other}`
}
const current = computed(() => props.options.find((o) => o.departure === props.modelValue))
</script>

<template>
  <section class="hours">
    <h3 class="hours__title">¿Y si sales a otra hora?</h3>
    <div class="hours__bars" role="group" aria-label="Hora de salida">
      <button
        v-for="o in options"
        :key="o.departure"
        type="button"
        class="hour"
        :class="{ 'hour--current': o.departure === modelValue, 'hour--best': o.departure === best?.departure, 'hour--minor': new Date(o.departure * 1000).getHours() % 3 }"
        :aria-pressed="o.departure === modelValue"
        :aria-label="describe(o)"
        :title="describe(o)"
        @click="emit('update:modelValue', o.departure)"
      >
        <span class="hour__track">
          <span class="hour__bar" :class="`hour__bar--${o.rain}`" :style="{ height: `${o.wet * 100}%` }" />
          <span v-if="o.hazards" class="hour__hazard" />
        </span>
        <span class="hour__label">{{ new Date(o.departure * 1000).getHours() }}</span>
      </button>
    </div>
    <p class="hours__text">
      <template v-if="current">{{ describe(current) }}. </template>
      <button v-if="best && best.departure !== modelValue" type="button" class="hours__best" @click="emit('update:modelValue', best.departure)">
        Mejor a las {{ formatTime(best.departure) }}{{ dayOf(best.departure) }}
      </button>
      <template v-else-if="best">Es la mejor hora de las comparadas.</template>
      <template v-else-if="modelValue === base">Cambiar de hora no mejora mucho el viaje.</template>
    </p>
  </section>
</template>

<style lang="scss" scoped>
.hours { container-type: inline-size; }
.hours__title { font-size: 17px; font-weight: 800; }
.hours__bars { display: flex; margin-top: 6px; }
.hour { flex: 1; min-width: 0; padding: 4px 1px 2px; border-radius: 5px; }
.hour__track {
  position: relative; display: flex; align-items: flex-end; height: 46px;
  background: var(--panel-alt); border-bottom: 4px solid var(--road);
}
.hour:hover .hour__track { background: var(--line); }
.hour__bar {
  width: 100%; transition: height 0.25s;
  &--1 { background: var(--rain-1); }
  &--2 { background: var(--rain-2); }
  &--3 { background: var(--rain-3); }
}
.hour__hazard {
  position: absolute; top: 4px; left: 50%; translate: -50% 0;
  border: 5px solid transparent; border-top: 0; border-bottom: 9px solid var(--alert);
}
.hour__label { display: block; font-size: 13px; color: var(--ink-soft); line-height: 1.5; }
.hour--best .hour__label { color: var(--ink); font-weight: 800; }
.hour--current {
  background: var(--mark);
  .hour__label { color: #1a2027; font-weight: 800; }
}
// Sin sitio para las 24 etiquetas: una de cada tres, más la elegida y la mejor
@container (max-width: 520px) {
  .hour--minor:not(.hour--current, .hour--best) .hour__label { visibility: hidden; }
}
.hours__text { margin-top: 6px; font-size: 15px; color: var(--ink-soft); min-height: 2.8em; }
.hours__best {
  color: var(--ink); font-weight: 800; text-decoration: underline;
  text-decoration-color: var(--mark); text-decoration-thickness: 3px; text-underline-offset: 3px;
}
</style>
