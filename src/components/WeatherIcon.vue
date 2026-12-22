<script setup>
import { weatherSvg } from '../utils/weatherIcons.js'

defineProps({ code: { type: Number, default: null }, isDay: { type: Boolean, default: true } })
</script>

<template>
  <!-- El SVG sale de una tabla propia, nunca de datos externos -->
  <span class="weather-icon" v-html="weatherSvg(code, isDay)" />
</template>

<style scoped>
.weather-icon { display: block; width: 40px; height: 40px; }
</style>
