# rutameteo

El tiempo en cada punto de tu viaje en coche, a la hora a la que pasas. Sin registro, sin anuncios y sin API keys.

**[rutameteo.cristiansg.dev](https://rutameteo.cristiansg.dev)**

![Ruta de Santiago de Compostela a Bilbao con parada en Oviedo: mapa, avisos, comparador de horas y perfil del tiempo](docs/claro.jpg)

## Qué hace

Pones origen, destino y hora de salida. rutameteo traza la ruta por carretera, calcula a qué hora pasas por cada punto y consulta el tiempo de ese lugar a esa hora.

- **Titular con lo importante.** "Niebla entre Santiago de Compostela y Ordes, de 09:00 a 09:24". Avisa de lluvia, niebla, nieve, posible hielo, tormenta y rachas fuertes de viento.
- **¿Y si sales a otra hora?** Compara hasta 24 horas de salida y señala la mejor. Al elegir otra, todo se recalcula al momento.
- **Perfil de la ruta.** Temperatura, lluvia en mm, probabilidad, viento y visibilidad, sobre una carretera que se tiñe de azul donde llueve.
- **Mapa sincronizado.** El trazado usa los mismos colores, y al pulsar un punto se marca en los dos sitios.
- **Paradas intermedias**, con las horas de paso ajustadas al desvío.
- **Rutas compartibles.** La URL guarda el recorrido, las paradas y la hora.
- **Modo oscuro**, diseño adaptable y navegación con teclado.

| Modo oscuro | Móvil |
|---|---|
| ![Interfaz en modo oscuro](docs/oscuro.jpg) | ![Interfaz en pantalla estrecha](docs/movil.jpg) |

## El diseño

La interfaz toma prestada la señalética de las autopistas españolas: panel azul con filete blanco, triángulos de peligro, hitos kilométricos y [Overpass](https://overpassfont.org), una tipografía inspirada en la de las señales de tráfico. El amarillo se reserva para lo seleccionado o recomendado.

## Cómo funciona

Todo corre en el navegador, sin backend propio.

1. **OSRM** devuelve la ruta con el tiempo y la distancia de cada segmento. De ahí sale la hora de paso por cualquier punto.
2. Se toma un punto cada 20 a 100 km, más el origen, las paradas y el destino.
3. **Open-Meteo** devuelve las series horarias de todos los puntos en una sola petición. Se guardan enteras, y por eso comparar horas de salida no necesita pedir nada más.
4. Los nombres de los municipios llegan después, a una petición por segundo para respetar el límite de Nominatim.

Dos detalles que importan:

- Open-Meteo da la precipitación acumulada en la hora **anterior** a cada marca. Lo que cae a las 17:30 está en la casilla de las 18:00.
- La intensidad de lluvia usa los umbrales de AEMET: débil hasta 2 mm/h, moderada hasta 15 y fuerte por encima.

## Stack

Vue 3, Vite, Leaflet y SCSS. Desplegado en Vercel.

| Servicio | Uso |
|---|---|
| [Open-Meteo](https://open-meteo.com) | Pronóstico horario y buscador de reserva |
| [OSRM](https://project-osrm.org) | Ruta y tiempos de viaje |
| [Photon](https://photon.komoot.io) | Autocompletado de direcciones |
| [Nominatim](https://nominatim.org) | Nombre de los municipios de paso |
| [OpenStreetMap](https://www.openstreetmap.org) | Mapa base |

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # pruebas de pronóstico, ruta y URL
npm run build    # build de producción
```

```
src/
  components/    formulario, mapa, avisos, comparador y perfil
  composables/   useRoutePlanner: estado y flujo de la búsqueda
  services/      OSRM, Open-Meteo y geocodificación
  utils/         cálculo del pronóstico, formato, iconos y URL
```

El pronóstico es orientativo. Antes de un viaje con mal tiempo, consulta los avisos de [AEMET](https://www.aemet.es) y el estado de las carreteras en la [DGT](https://www.dgt.es).
