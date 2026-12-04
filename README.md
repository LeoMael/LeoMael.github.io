# Portafolio de Leo Mael Chacca Charca

Sitio estático (Vite + Three.js, sin framework). Todas las rutas son relativas (`base: './'`), así que `dist/` funciona igual en GitHub Pages (`leomael.github.io`) o en un subdominio propio.

```bash
npm install
npm run dev       # desarrollo en http://localhost:5173
npm run build     # genera dist/
npm run preview   # sirve dist/ en http://localhost:4173
```

## Estructura

- `index.html`: hero con el 3D a pantalla completa, vista general tipo bento y los paneles de detalle (`<article class="pv" data-route="…">`). Cada panel tiene ruta propia: `#uklass`, `#investigacion`, `#sshorus`, `#demo-asl`, `#skills`, `#aula-virtual`, `#copysse`, `#trayecto`, `#fintrack`, `#downscaling`, `#logros`, `#indice`, `#formacion`.
- `src/main.js`: enrutador de paneles (hash, Esc, flechas ← →, foco atrapado), arranque inmediato del 3D, iconos, diagramas y demos que se cargan al hacer clic.
- `src/hero3d.js`: Fig. 0, el modelo de agregación en el cliente en Three.js. Simulación precalentada (se ve en movimiento desde el primer cuadro), se pausa fuera de pantalla y respeta `prefers-reduced-motion`.
- `src/diagrams.js`: diagramas de arquitectura en SVG generados desde datos.
- `src/asl.js`: demo de ASL con MediaPipe Hand Landmarker y la red del `.tflite` de la app Android, en JS puro. La cámara se apaga al cerrar el panel.
- `public/assets/`: imágenes (WebP q90+ a 2x), PDF del artículo, demos embebidas y recursos de la demo ASL (~23 MB; solo se descargan si el visitante activa la cámara).
- `scripts/build-icons.mjs`: regenera el sprite de iconos (`public/assets/icons/tech.svg`) desde Simple Icons (CC0).

## Publicar

Con GitHub Pages: crear el repositorio `leomael.github.io`, en *Settings → Pages* elegir *GitHub Actions* y hacer push a `main`; el flujo `.github/workflows/deploy.yml` construye y publica `dist/`.

Con un subdominio propio: subir el contenido de `dist/` a cualquier hosting estático (o agregar `public/CNAME` con el dominio si se usa GitHub Pages).

Cuando el dominio sea definitivo, cambiar `og:image` en `index.html` por la URL absoluta (`https://…/assets/og.png`) para que la vista previa funcione en LinkedIn y WhatsApp.
