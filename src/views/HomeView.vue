<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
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
    <aside class="sign">
      <div class="sign__board">
        <h1 class="sign__logo">rutameteo</h1>
        <p class="sign__tagline">El tiempo en cada punto de tu viaje, a la hora a la que pasas.</p>
        <RouteForm ref="form" :loading="status === 'loading'" :initial="shared" @search="search" />
        <p v-if="status === 'error'" class="sign__error" role="alert">{{ error }}</p>
      </div>
    </aside>

    <main class="content">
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
        <RouteProfile :forecast="forecast" :selected="selected" @select="selected = $event" />
      </section>
    </main>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/mixins' as *;

.home {
  display: flex; flex-direction: column; min-height: 100%;
  @include tablet { flex-direction: row; height: 100%; }
}

.sign {
  flex: none; padding: 7px; background: var(--sign); color: #fff;
  @include tablet { width: 350px; overflow-y: auto; }
  @include desktop { width: 384px; }
}
// Filete blanco de las señales de autopista
.sign__board {
  min-height: 100%; padding: 22px 20px 24px; border: 3px solid #fff; border-radius: 14px;
  @include desktop { padding: 26px 26px 28px; }
}
.sign__logo { font-size: 38px; font-weight: 900; line-height: 1; letter-spacing: -0.035em; }
.sign__tagline { margin: 6px 0 26px; color: var(--sign-soft); line-height: 1.35; text-wrap: balance; }
.sign__error { margin-top: 16px; padding: 12px 14px; background: #fff; color: #a50d25; border-radius: 8px; font-weight: 600; line-height: 1.35; }

.content {
  flex: 1; min-width: 0; display: flex; flex-direction: column;
  @include tablet { overflow-y: auto; }
}
.content__map {
  position: relative; height: 340px; flex: none; order: 1;
  @include tablet { order: 0; flex: 1 0 280px; height: auto; }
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
  flex-wrap: wrap; gap: 6px 18px; font-size: 16px; font-weight: 500;
  p { width: 100%; color: var(--ink-soft); }
  button {
    min-height: 34px; font-weight: 800; text-align: left; text-decoration: underline; text-decoration-color: var(--mark);
    text-decoration-thickness: 3px; text-underline-offset: 4px;
    &:hover { text-decoration-color: currentColor; }
  }
}

.results { flex: none; background: var(--panel); border-top: 1px solid var(--line); }
.results__head {
  display: grid; gap: 20px; padding: 20px 16px 16px; border-bottom: 1px solid var(--line);
  @include tablet { padding: 18px 20px 12px; }
  @include desktop { grid-template-columns: 1fr minmax(380px, 0.8fr); gap: 36px; }
}
</style>
