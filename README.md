# Freddy Martoli

Primera versión de un plataformas lateral 3D para navegador. Freddy, un astronauta en un planeta alienígena, debe llegar a la baliza del primer nivel sorteando lava y aliens terrestres y voladores. El nivel introduce el movimiento, salto, agacharse, puñetazo y pistola láser, cuya energía se recarga con el tiempo. La espada láser queda reservada para niveles posteriores.

## Ejecutar

Requiere Go 1.26. Como en MineCloud, el servidor Go incorpora el cliente web en el binario y usa Three.js en el navegador.

```sh
make dev
```

Abrir <http://localhost:8080>. Para generar y ejecutar el binario: `make build` y `./bin/server`, o `./run.sh`. La dirección predeterminada es `:8080`; se puede cambiar con `ADDR=:3000 ./bin/server` o con el parámetro `-addr :3000` de goconfig. Para ejecutar las pruebas: `make test`.

Three.js se carga desde cdnjs y necesita conexión. El modo RTX, como el modo visual de MineCloud, activa iluminación y sombras mejoradas; no implementa trazado de rayos por hardware. Los ajustes de calidad se guardan en el navegador.

## Controles

- A/D o flechas: moverse.
- Espacio, W o ↑: saltar.
- S o ↓: agacharse.
- J o Z: puñetazo.
- K o X: disparar.
- Escape: pausa y ajustes.

En dispositivos táctiles se muestran botones en pantalla. El primer nivel es para un jugador; no necesita servicios ni estado de partida en el servidor.

## Estructura

- `cmd/server`: proceso HTTP Go y cierre controlado.
- `pkg/web`: recursos embebidos y servidor de archivos con compresión gzip, siguiendo Minecloud.
- `pkg/web/static`: interfaz, estilos, fuente y lógica del juego Three.js.
- `build.sh`, `run.sh` y `Makefile`: compilación, ejecución y pruebas.

La fuente Pixelify Sans y su licencia OFL proceden de Minecloud.
# freddy_martoli
