<script setup>
import { onUnmounted, ref, useId } from 'vue'
import { suggestLocations } from '../services/geocodingService.js'

const props = defineProps({
  modelValue: { type: Object, required: true }, // { name, lat, lon }
  label: { type: String, required: true },
  placeholder: { type: String, default: '' },
  required: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

const id = useId()
const suggestions = ref([])
const state = ref('closed') // closed | open | empty | failed
const active = ref(-1)
let timer = null
let request = null

function close() {
  clearTimeout(timer)
  request?.abort()
  state.value = 'closed'
  active.value = -1
}

function onInput(e) {
  const name = e.target.value
  emit('update:modelValue', { name, lat: null, lon: null })
  close()
  if (name.trim().length < 3) return
  timer = setTimeout(async () => {
    const current = (request = new AbortController())
    try {
      const found = await suggestLocations(name, current.signal)
      if (current.signal.aborted) return
      suggestions.value = found
      state.value = found.length ? 'open' : 'empty'
    } catch {
      if (!current.signal.aborted) state.value = 'failed'
    }
  }, 300)
}

function pick(s) {
  emit('update:modelValue', { name: s.displayName, lat: s.lat, lon: s.lon })
  close()
}

function onKeydown(e) {
  if (e.key === 'Escape') return close()
  if (state.value !== 'open') return
  const n = suggestions.value.length
  if (e.key === 'ArrowDown') active.value = (active.value + 1) % n
  else if (e.key === 'ArrowUp') active.value = (active.value - 1 + n) % n
  else if (e.key === 'Enter' && active.value >= 0) pick(suggestions.value[active.value])
  else return
  e.preventDefault()
}

onUnmounted(close)
</script>

<template>
  <div class="ac">
    <label :for="id" class="ac__label">{{ label }}</label>
    <input
      :id="id"
      class="ac__input"
      type="text"
      role="combobox"
      autocomplete="off"
      :value="modelValue.name"
      :placeholder="placeholder"
      :required="required"
      :aria-expanded="state === 'open'"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="active >= 0 ? `${id}-${active}` : undefined"
      @input="onInput"
      @keydown="onKeydown"
      @blur="close"
    />
    <ul v-if="state === 'open'" :id="`${id}-list`" class="ac__list" role="listbox">
      <li
        v-for="(s, i) in suggestions"
        :id="`${id}-${i}`"
        :key="i"
        class="ac__option"
        :class="{ 'ac__option--active': i === active }"
        role="option"
        :aria-selected="i === active"
        @mousedown.prevent="pick(s)"
      >{{ s.displayName }}</li>
    </ul>
    <p v-else-if="state === 'empty'" class="ac__list ac__note">Ningún lugar coincide</p>
    <p v-else-if="state === 'failed'" class="ac__list ac__note">El buscador no responde. Sigue escribiendo para reintentar.</p>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/mixins' as *;

.ac { position: relative; flex: 1; min-width: 0; }

.ac__label { display: block; font-size: 14px; color: var(--ink-soft); }

.ac__input {
  width: 100%; height: 40px;
  background: none; border: 0; border-bottom: 2px solid var(--line); border-radius: 0;
  font-size: 23px; font-weight: 700; letter-spacing: -0.01em; text-overflow: ellipsis;
  @include tablet { height: 36px; font-size: 19px; }
  &::placeholder { color: var(--ink-soft); opacity: 1; font-weight: 500; }
  &:focus { outline: none; border-bottom-color: var(--mark-line); }
}

.ac__list {
  position: absolute; z-index: 20; top: calc(100% + 4px); left: 0; min-width: 100%;
  @include tablet { width: max-content; max-width: 420px; }
  background: var(--panel); color: var(--ink);
  border: 1px solid var(--line); border-radius: 8px; overflow: hidden; list-style: none;
  box-shadow: 0 10px 28px rgb(0 20 50 / 0.35);
}
.ac__option {
  padding: 11px 14px; cursor: pointer; line-height: 1.3;
  & + & { border-top: 1px solid var(--line); }
  &:hover, &--active { background: var(--panel-alt); }
}
.ac__note { padding: 11px 14px; color: var(--ink-soft); }
</style>
