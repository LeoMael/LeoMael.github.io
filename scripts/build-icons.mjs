// Genera public/assets/icons/tech.svg (sprite) y src/icons.js (nombre + color de marca) desde Simple Icons (CC0).
import fs from 'node:fs';
import * as si from 'simple-icons';
const slugs = 'kotlin jetpackcompose android firebase sqlite rust tauri react typescript nodedotjs express mysql langchain qdrant python tensorflow keras mediapipe laravel postgresql podman docker pytorch kaggle jupyter go wails electron mongodb fastify javascript dotnet supabase nextdotjs php cplusplus openjdk springboot githubactions linux opencv claude gnubash latex vite tailwindcss arduino espressif hono bun redis socketdotio zod drizzle html5 nestjs prisma threedotjs fastapi vite bootstrap leaflet'.split(' ');
const all = Object.values(si).filter(i => i && i.slug);
const by = Object.fromEntries(all.map(i => [i.slug, i]));
let sym = '', meta = {};
for (const s of slugs) {
  const i = by[s]; if (!i) { console.error('falta', s); continue; }
  sym += `<symbol id="${s}" viewBox="0 0 24 24"><path d="${i.path}"/></symbol>`;
  meta[s] = { t: i.title, c: '#' + i.hex };
}
fs.writeFileSync('public/assets/icons/tech.svg', `<svg xmlns="http://www.w3.org/2000/svg"><!-- Simple Icons (CC0 1.0) -->${sym}</svg>`);
fs.writeFileSync('src/icons.js', '// Generado por scripts/build-icons.mjs\nexport const ICONS = ' + JSON.stringify(meta, null, 0) + ';\n');
console.log(Object.keys(meta).length, 'iconos');
