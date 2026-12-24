# La Calle

Una calle de una ciudad inventada que se juega en el navegador.
Camina, entra a seis tiendas, súbete a cualquier auto y maneja, de tarde o de noche.

Hecho con [three.js](https://threejs.org) y JavaScript sin compilar: los archivos de este repositorio son el juego.

![La calle de tarde](recursos/portada.webp)

## Jugar en línea

https://carrizal1218.github.io/la-calle/

La página se publica sola con GitHub Pages cada vez que se suben cambios a `main` (`.github/workflows/pages.yml`).
La primera vez hay que elegir **GitHub Actions** en Settings → Pages → Source.

## Qué necesita

- Una computadora con una tarjeta de video razonable y una versión reciente de Chrome, Edge, Firefox o Safari, con WebGL 2.
- Descarga unos 25 MB antes de empezar; las tiendas llegan mientras juegas, hasta unos 40 MB.
- En teléfono descarga menos y corre con la calidad más baja. Necesita uno reciente, y se juega mejor con la pantalla acostada.

## Cómo ejecutarlo

Requiere Node.js 20 o superior. No hay nada que instalar.

```bash
node herramientas/servidor.mjs
```

Abre `http://localhost:8080/la-calle/`.
También sirve cualquier otro servidor de archivos; abrir `index.html` con doble clic no funciona, porque el navegador no deja cargar módulos así.

## Controles

| Tecla | Qué hace |
|---|---|
| W A S D o flechas | Caminar, o manejar dentro del auto |
| Ratón | Mirar |
| Shift | Correr |
| F | Subir a un auto o bajarse |
| Espacio | Freno de mano |
| E | Tomar algo de una tienda o dejarlo |
| Q | Asaltar; corriendo, derribar |
| V | Primera persona; en el auto, desde el techo |
| N | Tarde o noche |
| H | Esconder los letreros |
| Esc | Pausa |

En teléfono y tableta: palanca a la izquierda, arrastrar a la derecha para mirar, y botones de auto, correr, tomar, asaltar, vista, freno y pausa.

## Qué tiene

- Tránsito que frena, cede el paso y rodea; gente que camina, se asusta y se levanta si se cae.
- Nueve modelos de auto con puertas que abren, choques, abolladuras y derrapes.
- Seis tiendas a las que se entra, con cosas que se pueden tomar.
- Ladrones que arrebatan bolsas: derríbalos y regresa la bolsa.
- Sonido de ambiente, pasos, motores que siguen la velocidad, puertas, llantas y golpes.
- Opciones de sensibilidad, volumen, momento del día y calidad; se guardan en el navegador.
- Calidad automática: baja resolución, sombras, gente y autos si el equipo no alcanza, y los sube si le sobra.

## Estructura

| Carpeta | Qué hay |
|---|---|
| `index.html` | La página, los menús y los créditos |
| `src/main.js` | Menús, reloj, teclado y ratón |
| `src/juego.js` | Arma la calle y avanza su tiempo |
| `src/` | Lo demás: ciudad, luz, autos, gente, tiendas, sonido, calidad, controles táctiles |
| `recursos/` | Modelos, imágenes y sonidos |
| `lib/` | three.js y el lector de modelos comprimidos |
| `licencias/` | Avisos de las licencias de terceros |
| `herramientas/` | Servidor local y la lista de pesos |

Si cambias algo en `recursos/`, corre `node herramientas/pesos.mjs`: esa lista le dice a la barra de carga cuánto falta.

## Créditos

Los autos, la gente, los materiales y los sonidos tienen autores: están en [CREDITOS.md](CREDITOS.md).
La ciudad, sus negocios y sus anuncios son inventados.
