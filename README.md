# Freddy Martoli

Primera versión de un juego de plataformas lateral para navegador, con Freddy animado en 2D y escenarios 2D con profundidad por capas. Freddy, un astronauta en un planeta alienígena, debe alcanzar la nave del primer nivel sorteando lava, medusas terrestres y gorilas mecatrónicos. El nivel introduce el movimiento, el salto, la recogida de objetos y el combate con equipo intercambiable.

## Ejecutar

Requiere Go 1.26. Como en MineCloud, el servidor Go incorpora el cliente web en el binario y usa Three.js en el navegador.

```sh
make dev
```

Abrir <http://localhost:8080>. Para generar y ejecutar el binario: `make build` y `./bin/server`, o `./run.sh`. La dirección predeterminada es `:8080`; se puede cambiar con `ADDR=:3000 ./bin/server` o con el parámetro `-addr :3000` de goconfig. Para ejecutar las pruebas: `make test`.

## Despliegue en Fulldump Run

El servidor se distribuye como una imagen de contenedor y escucha en el puerto 8080. Para publicar una nueva versión en el proyecto, con las credenciales de la plataforma configuradas en el entorno:

```sh
echo "$HOLA_API_SECRET" | docker login run.fulldump.net --username "$HOLA_API_KEY" --password-stdin
docker build --platform linux/amd64 -t run.fulldump.net/project-9774ca77-1080-4afd-9f10-e500b67a7cab/freddy-martoli:latest .
docker push run.fulldump.net/project-9774ca77-1080-4afd-9f10-e500b67a7cab/freddy-martoli:latest
```

El enrutador del proyecto debe apuntar al servicio de contenedor `freddy-martoli`. La publicación de la imagen inicia el despliegue; un `git push` por sí solo no publica la imagen.

Three.js se carga desde una CDN y necesita conexión. Freddy es una ilustración 2D articulada, con animaciones de movimiento, cambio de equipo, navaja, disparo, espada, daño y derrota. Las armas se dibujan detrás del guante para que Freddy las sujete por la empuñadura; la espada apunta hacia arriba y sus dos golpes describen arcos distintos. La caminata tiene 24 fotogramas y las piernas se animan independientemente del torso para mantener el paso al atacar o cambiar de arma. Cada arma tiene una postura relajada y dos ataques elegidos de forma aleatoria; la pistola tiene retroceso y la espada deja una estela. Los fotogramas se generaron en Blender y se sirven como atlas transparentes; las fuentes y el rig editable están en `design/freddy_2d`. Las armas y el jetpack se dibujan en capas independientes, con la pistola en el cinto y la espada a la espalda mientras no se usan. El enemigo de clase 1 es una medusa 2D terrestre: emerge de cráteres, patrulla, ondula sus tentáculos y orienta su ojo en la dirección del movimiento. Sus fuentes y su rig de Blender están en `design/alien_clase1`. El enemigo de clase 2 es un gorila mecatrónico que salta desde los planos del fondo, persigue a Freddy y lanza rocas; su arte está en `design/alien_clase2`. El modo RTX, como el modo visual de MineCloud, activa iluminación y sombras mejoradas; no implementa trazado de rayos por hardware. Los ajustes de calidad se guardan en el navegador.

La lava se mueve y burbujea entre orillas rocosas irregulares. Una caída provoca una llamarada, descuenta una vida y deja a Freddy reaparecer si le quedan vidas; el disparo tiene núcleo y halo luminoso. Al recibir el golpe final, las medusas de clase 1 explotan en una salpicadura de gotas antes de desaparecer.

El disparo reproduce el patrón corto [a00bed2bcb del Secuenciador](https://secuenciador.app.fulldump.net/#p=a00bed2bcb), sintetizado localmente mediante Web Audio. El volumen y el silencio de efectos se ajustan en Pausa → Sonido y se guardan en el navegador. El audio se activa tras una interacción del jugador.

La explosión de la medusa, la derrota y la llamarada de lava tienen efectos de sonido propios generados con Sound. Se precargan durante la partida y comparten el volumen de efectos. Los archivos originales están en `design/sonido/fuentes` y las versiones ligeras para el juego en `pkg/web/static/audio`.

El nivel 1 tiene un recorrido que tarda aproximadamente tres minutos a velocidad de marcha, más el tiempo de combate y exploración. Sus cráteres y encuentros varían entre partidas. A partir de la mitad, un cráter marcado por un tenue brillo turquesa esconde una cámara: pulsa abajo para entrar, elimina las dos medusas, recoge la vida extra y vuelve a la entrada para salir con salto. La llegada a la nave inicia una secuencia en la que Freddy abre la puerta con un disparo y entra con cautela; el nivel interior queda para una próxima misión. El nivel combina un cielo espacial fijo, nubes translúcidas lejanas, tres capas rocosas de fondo y dos planos delanteros con velocidades distintas. Algunas medusas decorativas patrullan los fondos sin intervenir en el combate. El terreno del plano de juego incluye relieves decorativos que no alteran las colisiones. Las plataformas y el tramo de cueva son ilustraciones 2D; la cueva oculta visualmente a los personajes sin modificar las colisiones. Las imágenes del paisaje son originales, generadas para el juego; el cielo está inspirado en fotografía espacial, pero no es una fotografía de la NASA. Los recursos están en `pkg/web/static/levels/nivel1` y su composición en `pkg/web/static/js/nivel1.js`.

## Inventario y controles

El inventario tiene cuatro posiciones. Las armas se seleccionan con las teclas 1–3 o tocando sus iconos en pantalla:

1. Navaja: siempre disponible desde el inicio.
2. Pistola láser: aparece escondida en el nivel o puede dejarla una medusa eliminada. Su energía se recarga con el tiempo.
3. Espada láser: se recoge durante el nivel.
4. Posición libre para un objeto futuro.

El jetpack se recoge por separado y su energía aparece junto a la del arma. Con cualquier arma equipada, mantener el salto activa el impulso hasta agotar 1,5 segundos de energía; una pulsación corta o la rueda del ratón aplica un impulso breve. La energía se recupera en el suelo en unos 3 segundos. El jetpack prolonga el salto, pero no permite volar.

Basta pasar sobre un objeto para recogerlo. Los objetos desbloqueados se conservan al perder una vida y se reinician al comenzar una partida nueva.

- A/D o flechas izquierda/derecha: moverse.
- Espacio, W o ↑: saltar; mantener para impulsar el jetpack recogido.
- S o ↓: agacharse.
- K, X o Z: usar el arma seleccionada.
- J: ataque secundario con la navaja, sin cambiar el arma seleccionada.
- Escape: pausa y ajustes.

Con ratón, usa el botón izquierdo para disparar o atacar en la dirección en la que mira Freddy; la rueda hacia arriba salta, el botón central usa la navaja y el botón derecho indica hacia dónde caminar. El botón ⌨ del marcador muestra controles en pantalla. En dispositivos táctiles aparecen un joystick y botones de salto, agacharse, ataque y navaja secundaria; el inventario se cambia tocando las casillas. Con la pistola, toca el escenario o el botón de ataque para disparar en la dirección en la que mira Freddy. La interfaz se adapta a pantallas verticales y horizontales. El primer nivel es para un jugador; no necesita servicios ni estado de partida en el servidor.

## Animaciones de Freddy

El rig de Freddy está en `design/freddy_2d/freddy-2d-deformable.blend`. Tiene mallas deformables en brazos, piernas y torso, huesos para codos y rodillas, una columna que acompaña a la cabeza y los hombros y una trayectoria de apoyo para los pies. La cabeza, las manos y las botas conservan su ilustración y sus detalles. Las poses de reposo, movimiento, salto, caída, agacharse, ataque, cambio de equipo, daño y derrota se renderizan con este rig. Para regenerar todas las animaciones y los atlas desde el rig de origen:

```sh
blender -b design/freddy_2d/freddy-2d-animado.blend --python design/freddy_2d/animar_capas_v2.py -- --all-deform
python3 design/freddy_2d/empaquetar_capas_v2.py
```

El empaquetado conserva los anclajes de manos y caderas para que las armas y las dos capas del personaje sigan alineadas. Las animaciones de ataque no interrumpen el ciclo de caminar. El apoyo de los pies se calcula en el espacio del personaje; el movimiento del juego sigue siendo independiente de los fotogramas, por lo que no garantiza una fijación exacta al terreno a todas las velocidades. El archivo `design/freddy_2d/verificar_rig.py` comprueba en Blender los huesos, los controladores y el apoyo de los pies.

## Estructura

- `cmd/server`: proceso HTTP Go y cierre controlado.
- `pkg/web`: recursos embebidos y servidor de archivos con compresión gzip, siguiendo Minecloud.
- `pkg/web/static`: interfaz, estilos, fuente y lógica del juego Three.js.
- `build.sh`, `run.sh` y `Makefile`: compilación, ejecución y pruebas.

La fuente Pixelify Sans y su licencia OFL proceden de Minecloud.
# freddy_martoli
