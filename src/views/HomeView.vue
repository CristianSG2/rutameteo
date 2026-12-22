<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import RouteForm from '../components/RouteForm.vue'
import MapView from '../components/MapView.vue'
import RouteVerdict from '../components/RouteVerdict.vue'
import DepartureHours from '../components/DepartureHours.vue'
import RouteProfile from '../components/RouteProfile.vue'
import { useRoutePlanner } from '../composables/useRoutePlanner.js'
import { fromQuery } from '../utils/shareUrl.js'

const { status, step, error, plan, forecast, alerts, options, best, departure, selected, search } = useRoutePlanner()

const shared = fromQuery(location.search)
// Un enlace antiguo se abre con la hora actual
if (shared && shared.departure < Date.now() / 1000 - 3600) shared.departure = Math.floor(Date.now() / 1000)

const form = ref(null)
const results = ref(null)

const EXAMPLES = [
  [{ name: 'Málaga', lat: 36.7213, lon: -4.4214 }, { name: 'Santiago de Compostela', lat: 42.8782, lon: -8.5448 }],
  [{ name: 'Madrid', lat: 40.4168, lon: -3.7038 }, { name: 'Santander', lat: 43.4623, lon: -3.8100 }],
  [{ name: 'Sevilla', lat: 37.3891, lon: -5.9845 }, { name: 'Valencia', lat: 39.4699, lon: -0.3763 }],
]

// ¿La ruta es más alta que ancha? Los grados de longitud encogen con la latitud
const isTall = computed(() => {
  if (!plan.value) return false
  const path = plan.value.points.flatMap((p) => p.path)
  const lats = path.map((p) => p[0])
  const lons = path.map((p) => p[1])
  const span = (v) => v.reduce((a, b) => Math.max(a, b)) - v.reduce((a, b) => Math.min(a, b))
  return span(lats) > 1.1 * span(lons) * Math.cos((lats[0] * Math.PI) / 180)
})

// En móvil el perfil se desliza con el dedo; con sitio, se reparte en filas
const wide = matchMedia('(min-width: 820px)')
const isWide = ref(wide.matches)
const onWide = (e) => { isWide.value = e.matches }
wide.addEventListener('change', onWide)
onUnmounted(() => wide.removeEventListener('change', onWide))

onMounted(() => { if (shared) search(shared) })

watch(departure, (ts) => form.value?.setDeparture(ts))

// En móvil el resultado queda debajo del formulario
watch(status, async (s) => {
  if (s !== 'ready' || !matchMedia('(max-width: 819px)').matches) return
  await nextTick()
  results.value?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
})
</script>

<template>
  <div class="home">
    <header class="top">
      <div class="top__brand">
        <h1 class="top__logo">rutameteo</h1>
        <p class="top__tagline">El tiempo en cada punto de tu viaje, a la hora a la que pasas.</p>
      </div>
      <RouteForm ref="form" :loading="status === 'loading'" :initial="shared" @search="search" />
      <p v-if="status === 'error'" class="top__error" role="alert">{{ error }}</p>
    </header>

    <main class="content" :class="{ 'content--tall': isTall, 'content--empty': !plan }">
      <div class="content__map">
        <MapView :forecast="forecast" :selected="selected" :route-key="plan" @select="selected = $event" />
        <div v-if="status === 'loading'" class="notice" role="status">
          <span class="notice__road" aria-hidden="true" />{{ step }}
        </div>
        <div v-else-if="!plan" class="notice notice--examples">
          <p>Escribe tu ruta o prueba con una de estas</p>
          <button v-for="e in EXAMPLES" :key="e[1].name" type="button" @click="form.load(e)">{{ e[0].name }} a {{ e[1].name }}</button>
        </div>
      </div>

      <section v-if="plan && forecast.length" ref="results" class="results">
        <div class="results__head">
          <RouteVerdict :forecast="forecast" :alerts="alerts" :plan="plan" @select="selected = $event" />
          <DepartureHours v-model="departure" :options="options" :best="best" :base="plan.base" />
        </div>
        <RouteProfile :forecast="forecast" :selected="selected" :wrap="isTall && isWide" @select="selected = $event" />
      </section>
    </main>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/mixins' as *;

.home {
  display: flex; flex-direction: column; min-height: 100%;
  @include tablet { height: 100%; }
}

.top {
  position: relative; z-index: 10; flex: none; padding: 18px 16px 22px;
  background: var(--panel); border-bottom: 1px solid var(--line);
  @include tablet { padding: 14px 20px 12px; }
  @include desktop { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 30px; align-items: center; }
}
.top__brand {
  display: flex; align-items: center; gap: 14px; margin-bottom: 20px;
  @include tablet { margin-bottom: 10px; }
  @include desktop { margin: 0; }
}
// El logo es una señal de autopista, con su filete blanco
.top__logo {
  flex: none; padding: 13px 16px 8px; background: var(--sign); color: #fff; border-radius: 10px;
  box-shadow: inset 0 0 0 3px var(--sign), inset 0 0 0 5px #fff;
  font-size: 27px; font-weight: 900; line-height: 1; letter-spacing: -0.03em;
}
.top__tagline {
  color: var(--ink-soft); font-size: 15px; line-height: 1.3; text-wrap: balance;
  @include desktop { display: none; }
}
.top__error {
  margin-top: 14px; padding: 10px 14px; border: 2px solid var(--alert); border-radius: 8px; font-weight: 600; line-height: 1.35;
  @include desktop { grid-column: 1 / -1; }
}

.content {
  flex: 1; min-width: 0; display: flex; flex-direction: column;
  @include tablet { min-height: 0; overflow-y: auto; }
}
.content__map {
  position: relative; height: 340px; flex: none; order: 1;
  @include tablet { order: 0; flex: 1 0 280px; height: auto; }
}
// Sin ruta todavía, el mapa llena lo que quede de pantalla
.content--empty .content__map { flex: 1 0 340px; height: auto; }
// Rutas más altas que anchas: el mapa necesita altura, no anchura
.content--tall {
  .content__map { height: min(500px, 75svh); }
  @include tablet {
    display: grid; grid-template: minmax(0, 1fr) / minmax(300px, 36%) minmax(0, 1fr); overflow: hidden;
    .content__map { height: auto; }
    .results { overflow-y: auto; border-top: 0; border-left: 1px solid var(--line); }
  }
}

.notice {
  position: absolute; z-index: 5; left: 16px; right: 16px; bottom: 28px; margin: auto; width: fit-content;
  display: flex; align-items: center; gap: 14px; padding: 14px 20px;
  background: var(--panel); border-radius: 10px; font-size: 18px; font-weight: 700; box-shadow: 0 6px 24px rgb(0 20 50 / 0.25);
}
.notice__road {
  width: 72px; height: 16px; border-radius: 3px;
  background: repeating-linear-gradient(90deg, #fff 0 10px, transparent 10px 20px) 0 50% / 40px 2px repeat-x #343a41;
  animation: drive 0.5s linear infinite;
}
@keyframes drive { to { background-position-x: -20px; } }
.notice--examples {
  @media (max-width: 819px) { display: none; } // en estrecho tapan el mapa
  flex-wrap: wrap; gap: 6px 18px; max-width: 620px; font-size: 16px; font-weight: 500;
  p { width: 100%; color: var(--ink-soft); }
  button {
    min-height: 34px; font-weight: 800; text-align: left; text-decoration: underline; text-decoration-color: var(--mark);
    text-decoration-thickness: 3px; text-underline-offset: 4px;
    &:hover { text-decoration-color: currentColor; }
  }
}

.results { flex: none; min-width: 0; container-type: inline-size; background: var(--panel); border-top: 1px solid var(--line); }
.results__head {
  display: grid; gap: 20px; padding: 20px 16px 16px; border-bottom: 1px solid var(--line);
  @include tablet { padding: 18px 20px 12px; }
  @container (min-width: 860px) { grid-template-columns: 1fr minmax(380px, 0.8fr); gap: 36px; }
}
</style>
