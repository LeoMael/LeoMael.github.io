// Diagramas de arquitectura en SVG, dibujados a partir de datos.
// Cada nodo: {id, x, y, w, h, t (título), s (subtítulo), k: 'svc'|'core'|'ext'|'store'}
// Cada arista: {a, b, l (etiqueta), d (discontinua), via: 'h'|'v' (forzar codo)}

const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

function route(A, B, via) {
  const ac = { x: A.x + A.w / 2, y: A.y + A.h / 2 };
  const bc = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
  const dx = bc.x - ac.x, dy = bc.y - ac.y;
  const horiz = via ? via === 'h' : Math.abs(dx) >= Math.abs(dy) * 0.9;
  if (horiz) {
    const x1 = dx >= 0 ? A.x + A.w : A.x;
    const x2 = dx >= 0 ? B.x : B.x + B.w;
    const y1 = ac.y, y2 = bc.y;
    if (Math.abs(y1 - y2) < 2) return { d: `M${x1} ${y1} H${x2}`, mx: (x1 + x2) / 2, my: y1 };
    const mx = Math.round((x1 + x2) / 2);
    return { d: `M${x1} ${y1} H${mx} V${y2} H${x2}`, mx, my: (y1 + y2) / 2 };
  }
  const y1 = dy >= 0 ? A.y + A.h : A.y;
  const y2 = dy >= 0 ? B.y : B.y + B.h;
  const x1 = ac.x, x2 = bc.x;
  if (Math.abs(x1 - x2) < 2) return { d: `M${x1} ${y1} V${y2}`, mx: x1, my: (y1 + y2) / 2 };
  const my = Math.round((y1 + y2) / 2);
  return { d: `M${x1} ${y1} V${my} H${x2} V${y2}`, mx: (x1 + x2) / 2, my };
}

export function renderDiagram(host, spec) {
  const { w, h } = spec;
  const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, class: 'dg', role: 'img', 'aria-label': spec.label || 'Diagrama de arquitectura' });
  svg.style.setProperty('--minw', (spec.minw || Math.min(w, 760)) + 'px');
  const defs = el('defs', {}, svg);
  const mk = el('marker', { id: `ar-${spec.id}`, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
  el('path', { d: 'M0 0 L8 4 L0 8 z', class: 'dg-ah' }, mk);

  for (const g of spec.groups || []) {
    el('rect', { x: g.x, y: g.y, width: g.w, height: g.h, class: 'dg-group' }, svg);
    const t = el('text', { x: g.x + 10, y: g.y + 16, class: 'dg-glabel' }, svg);
    t.textContent = g.l;
  }

  const byId = Object.fromEntries(spec.nodes.map(n => [n.id, n]));
  const edgeLayer = el('g', { class: 'dg-edges' }, svg);
  const nodeLayer = el('g', { class: 'dg-nodes' }, svg);

  spec.edges.forEach((e, i) => {
    const A = byId[e.a], B = byId[e.b];
    const r = route(A, B, e.via);
    const g = el('g', { class: 'dg-edge', 'data-a': e.a, 'data-b': e.b }, edgeLayer);
    el('path', { d: r.d, class: 'dg-line' + (e.d ? ' dashed' : ''), 'marker-end': `url(#ar-${spec.id})`, pathLength: 100 }, g);
    el('path', { d: r.d, class: 'dg-flow', pathLength: 100, style: `animation-delay:${(i % 5) * -0.37}s` }, g);
    if (e.l) {
      const lx = e.lx ?? r.mx, ly = e.ly ?? r.my;
      const t = el('text', { x: lx, y: ly - 5, class: 'dg-elabel', 'text-anchor': 'middle' }, g);
      t.textContent = e.l;
    }
  });

  for (const n of spec.nodes) {
    const g = el('g', { class: `dg-node k-${n.k || 'svc'}`, 'data-id': n.id, tabindex: 0 }, nodeLayer);
    if (n.k === 'store') {
      el('rect', { x: n.x, y: n.y, width: n.w, height: n.h, class: 'dg-box' }, g);
      el('line', { x1: n.x, y1: n.y + 5, x2: n.x + n.w, y2: n.y + 5, class: 'dg-store' }, g);
    } else {
      el('rect', { x: n.x, y: n.y, width: n.w, height: n.h, class: 'dg-box' }, g);
      if (n.k === 'core') el('rect', { x: n.x + 4, y: n.y + 4, width: n.w - 8, height: n.h - 8, class: 'dg-inner' }, g);
    }
    const cy = n.y + n.h / 2 + (n.s ? -3 : 5);
    const t = el('text', { x: n.x + 12, y: cy, class: 'dg-t' }, g);
    t.textContent = n.t;
    if (n.s) {
      const s = el('text', { x: n.x + 12, y: cy + 16, class: 'dg-s' }, g);
      s.textContent = n.s;
    }
    if (n.tag) {
      const tg = el('text', { x: n.x + n.w - 8, y: n.y + 13, class: 'dg-tag', 'text-anchor': 'end' }, g);
      tg.textContent = n.tag;
    }
  }

  // Resalta las conexiones de un nodo al pasar el puntero o al enfocarlo
  const edges = [...edgeLayer.children];
  const focus = id => {
    svg.classList.toggle('has-focus', !!id);
    edges.forEach(e => e.classList.toggle('on', !!id && (e.dataset.a === id || e.dataset.b === id)));
    nodeLayer.querySelectorAll('.dg-node').forEach(n => {
      const rel = id && (n.dataset.id === id || edges.some(e => e.classList.contains('on') && (e.dataset.a === n.dataset.id || e.dataset.b === n.dataset.id)));
      n.classList.toggle('on', !!rel);
    });
  };
  nodeLayer.querySelectorAll('.dg-node').forEach(n => {
    n.addEventListener('pointerenter', () => focus(n.dataset.id));
    n.addEventListener('focus', () => focus(n.dataset.id));
    n.addEventListener('pointerleave', () => focus(null));
    n.addEventListener('blur', () => focus(null));
  });

  host.appendChild(svg);
  return svg;
}

// ---------- Datos de cada diagrama (solo lo verificado en el código o la documentación) ----------

export const DIAGRAMS = {
  uklass: {
    id: 'uklass', w: 900, h: 430, minw: 720,
    label: 'Arquitectura de UKlass',
    groups: [{ x: 16, y: 16, w: 484, h: 398, l: 'APP ANDROID · CLEAN ARCHITECTURE + MVVM' }],
    nodes: [
      { id: 'ui', x: 36, y: 50, w: 200, h: 58, t: 'Presentación', s: 'Compose · M3 · ViewModels' },
      { id: 'dom', x: 36, y: 170, w: 200, h: 58, t: 'Dominio', s: 'casos de uso · Kotlin puro', k: 'core' },
      { id: 'data', x: 36, y: 290, w: 200, h: 58, t: 'Datos', s: 'repositorios (Hilt)' },
      { id: 'room', x: 282, y: 50, w: 200, h: 58, t: 'Room', s: 'offline-first · migraciones', k: 'store' },
      { id: 'sec', x: 282, y: 130, w: 200, h: 58, t: 'Credenciales', s: 'AES-256 · biometría', k: 'store' },
      { id: 'net', x: 282, y: 230, w: 200, h: 58, t: 'Retrofit + JSoup', s: 'API REST · parsing HTML' },
      { id: 'fsdk', x: 282, y: 330, w: 200, h: 58, t: 'Firestore SDK', s: 'callbackFlow → StateFlow' },
      { id: 'una', x: 580, y: 40, w: 300, h: 62, t: 'UNA Puno', s: 'aula virtual · intranet', k: 'ext' },
      { id: 'unaj', x: 580, y: 140, w: 300, h: 62, t: 'UNAJ', s: 'aula virtual · intranet', k: 'ext' },
      { id: 'fire', x: 580, y: 260, w: 300, h: 62, t: 'Firebase', s: 'avisos por carrera y sede · Crashlytics', k: 'ext' },
      { id: 'admin', x: 580, y: 356, w: 300, h: 50, t: 'Panel de administración web', s: 'publica y segmenta avisos' },
    ],
    edges: [
      { a: 'ui', b: 'dom' }, { a: 'dom', b: 'data' },
      { a: 'data', b: 'room', via: 'h' }, { a: 'data', b: 'sec', via: 'h' }, { a: 'data', b: 'net', via: 'h' }, { a: 'data', b: 'fsdk', via: 'h' },
      { a: 'net', b: 'una', l: 'HTTP + sesión', lx: 531, ly: 128 }, { a: 'net', b: 'unaj' },
      { a: 'fire', b: 'fsdk', l: 'tiempo real', lx: 531, ly: 300 }, { a: 'admin', b: 'fire', via: 'v' },
    ],
  },

  avp: {
    id: 'avp', w: 900, h: 370, minw: 720,
    label: 'Arquitectura de Aula Virtual+',
    nodes: [
      { id: 'spa', x: 16, y: 150, w: 160, h: 62, t: 'React SPA', s: 'React 19 · Tailwind' },
      { id: 'api', x: 236, y: 150, w: 180, h: 62, t: 'API Express 5', s: 'JWT · /ai · /notes …', k: 'core' },
      { id: 'unap', x: 476, y: 24, w: 190, h: 58, t: 'Servicio UNAP', s: 'sesión con el aula oficial' },
      { id: 'mysql', x: 476, y: 112, w: 190, h: 58, t: 'MySQL', s: 'notas · marcadores', k: 'store' },
      { id: 'ing', x: 476, y: 200, w: 190, h: 58, t: 'Ingesta RAG', s: 'PDF → fragmentos → vectores' },
      { id: 'qd', x: 476, y: 292, w: 190, h: 58, t: 'Qdrant', s: 'filtrado por estudiante', k: 'store' },
      { id: 'aula', x: 724, y: 24, w: 160, h: 58, t: 'Aula virtual', s: 'UNA Puno', k: 'ext' },
      { id: 'llm', x: 724, y: 246, w: 160, h: 58, t: 'LLM', s: 'embeddings + chat', k: 'ext' },
    ],
    edges: [
      { a: 'spa', b: 'api', l: 'HTTPS' }, { a: 'api', b: 'unap', via: 'h' }, { a: 'api', b: 'mysql', via: 'h' }, { a: 'api', b: 'ing', via: 'h' },
      { a: 'api', b: 'qd', via: 'h', l: 'recupera', lx: 446, ly: 316 }, { a: 'ing', b: 'qd', via: 'v' }, { a: 'unap', b: 'aula' },
      { a: 'ing', b: 'llm', via: 'h' }, { a: 'qd', b: 'llm', via: 'h', l: 'contexto', lx: 700, ly: 316 },
    ],
  },

  trayecto: {
    id: 'trayecto', w: 900, h: 300, minw: 720,
    label: 'Arquitectura de Trayecto',
    groups: [{ x: 16, y: 16, w: 450, h: 268, l: 'ESCRITORIO · ELECTRON' }],
    nodes: [
      { id: 'ui', x: 36, y: 52, w: 170, h: 58, t: 'Interfaz React', s: 'renderer aislado' },
      { id: 'main', x: 266, y: 52, w: 180, h: 58, t: 'Proceso principal', s: 'Electron (Node)', k: 'core' },
      { id: 'ia', x: 266, y: 190, w: 180, h: 70, t: 'Adaptadores de IA', s: 'Claude · Codex · agy · API' },
      { id: 'mcp', x: 520, y: 196, w: 170, h: 58, t: 'Herramientas MCP', s: 'con permisos' },
      { id: 'srv', x: 520, y: 52, w: 190, h: 58, t: 'Servidor', s: 'puertos y adaptadores', k: 'core' },
      { id: 'db', x: 760, y: 52, w: 124, h: 58, t: 'MongoDB', s: '+ archivos', k: 'store' },
    ],
    edges: [
      { a: 'ui', b: 'main', l: 'IPC validado' }, { a: 'main', b: 'ia', via: 'v' }, { a: 'ia', b: 'mcp' },
      { a: 'main', b: 'srv', l: 'HTTP + token' }, { a: 'mcp', b: 'srv', via: 'v' }, { a: 'srv', b: 'db' },
    ],
  },

  fintrack: {
    id: 'fintrack', w: 900, h: 150, minw: 760,
    label: 'Arquitectura de FinTrack',
    nodes: [
      { id: 'src', x: 10, y: 40, w: 132, h: 66, t: 'Fuentes', s: 'billeteras · bancos', k: 'ext' },
      { id: 'con', x: 160, y: 40, w: 132, h: 66, t: 'Conectores', s: 'export · avisos' },
      { id: 'eng', x: 310, y: 40, w: 132, h: 66, t: 'Motor', s: 'modelo Transacción', k: 'core' },
      { id: 'an', x: 460, y: 40, w: 132, h: 66, t: 'Analítica + IA', s: 'categorías · alertas' },
      { id: 'ag', x: 610, y: 40, w: 132, h: 66, t: 'Agente', s: 'intención → acción' },
      { id: 'us', x: 760, y: 40, w: 130, h: 66, t: 'Usuario', s: 'app Android', k: 'ext' },
    ],
    edges: [{ a: 'src', b: 'con' }, { a: 'con', b: 'eng' }, { a: 'eng', b: 'an' }, { a: 'an', b: 'ag' }, { a: 'ag', b: 'us' }],
  },

  pucp: {
    id: 'pucp', w: 900, h: 150, minw: 760,
    label: 'Flujo del downscaling climático',
    nodes: [
      { id: 'gfs', x: 10, y: 40, w: 150, h: 66, t: 'GFS ~27 km', s: 'pronóstico global', k: 'ext' },
      { id: 'm', x: 186, y: 40, w: 190, h: 66, t: 'Modelos', s: 'ConvNeXt-UNet · U-FNO …' },
      { id: 'ens', x: 402, y: 40, w: 136, h: 66, t: 'Ensamble', s: '+ LightGBM · KRR', k: 'core' },
      { id: 'wrf', x: 564, y: 40, w: 170, h: 66, t: 'Campos a 3 km', s: 'humedad · T · viento' },
      { id: 'al', x: 760, y: 40, w: 130, h: 66, t: 'Alerta', s: 'de heladas', k: 'ext' },
    ],
    edges: [{ a: 'gfs', b: 'm' }, { a: 'm', b: 'ens' }, { a: 'ens', b: 'wrf' }, { a: 'wrf', b: 'al' }],
  },

  pathglow: {
    id: 'pathglow', w: 900, h: 150, minw: 760,
    label: 'Cómo funciona PathGlow',
    nodes: [
      { id: 'src', x: 10, y: 40, w: 150, h: 66, t: 'Código fuente', s: 'cualquier lenguaje', k: 'ext' },
      { id: 'py', x: 186, y: 40, w: 196, h: 66, t: 'pathglow.py', s: 'ctags · rutas · BD · reglas', k: 'core' },
      { id: 'js', x: 408, y: 40, w: 140, h: 66, t: 'Grafo JSON', s: 'nodos + recorridos', k: 'store' },
      { id: 'tp', x: 574, y: 40, w: 150, h: 66, t: 'Plantilla', s: '2D / 3D · en vivo' },
      { id: 'out', x: 750, y: 40, w: 140, h: 66, t: 'Un solo HTML', s: 'funciona sin red', k: 'ext' },
    ],
    edges: [{ a: 'src', b: 'py' }, { a: 'py', b: 'js' }, { a: 'js', b: 'tp' }, { a: 'tp', b: 'out' }],
  },

  alquilaya: {
    id: 'alquilaya', w: 900, h: 270, minw: 720,
    label: 'Arquitectura de AlquilaYA!',
    nodes: [
      { id: 'est', x: 10, y: 34, w: 170, h: 62, t: 'Estudiante', s: 'busca, califica, reseña', k: 'ext' },
      { id: 'arr', x: 10, y: 174, w: 170, h: 62, t: 'Arrendador', s: 'publica casas y cuartos', k: 'ext' },
      { id: 'web', x: 250, y: 100, w: 190, h: 70, t: 'Sitio PHP', s: 'sesiones por rol · hash', k: 'core' },
      { id: 'map', x: 510, y: 14, w: 200, h: 62, t: 'Búsqueda', s: 'filtros de precio · mapa' },
      { id: 'det', x: 510, y: 104, w: 200, h: 62, t: 'Casa / cuarto', s: 'reseñas · calificación' },
      { id: 'pan', x: 510, y: 194, w: 200, h: 62, t: 'Panel', s: 'alta y edición de anuncios' },
      { id: 'db', x: 770, y: 104, w: 120, h: 62, t: 'MySQL', s: 'usuarios · anuncios', k: 'store' },
    ],
    edges: [
      { a: 'est', b: 'web', via: 'h' }, { a: 'arr', b: 'web', via: 'h' },
      { a: 'web', b: 'map', via: 'h' }, { a: 'web', b: 'det' }, { a: 'web', b: 'pan', via: 'h' },
      { a: 'det', b: 'db' },
    ],
  },

  kipu: {
    id: 'kipu', w: 760, h: 270, minw: 720,
    label: 'Arquitectura de KIPU',
    nodes: [
      { id: 'web', x: 10, y: 104, w: 190, h: 62, t: 'Web React 19', s: 'Vite · 3D con three-fiber' },
      { id: 'api', x: 260, y: 100, w: 200, h: 70, t: 'API NestJS', s: 'JWT · WebSockets · Prisma', k: 'core' },
      { id: 'pg', x: 530, y: 14, w: 210, h: 62, t: 'PostgreSQL', s: 'pgvector · búsqueda semántica', k: 'store' },
      { id: 'llm', x: 530, y: 104, w: 210, h: 62, t: 'LLM', s: 'itinerarios según el clima', k: 'ext' },
      { id: 'voz', x: 530, y: 194, w: 210, h: 62, t: 'Agente de voz', s: 'FastAPI · Whisper' },
    ],
    edges: [
      { a: 'web', b: 'api', l: 'REST + WS' }, { a: 'api', b: 'pg', via: 'h' }, { a: 'api', b: 'llm' }, { a: 'api', b: 'voz', via: 'h' },
    ],
  },

  paperServer: {
    id: 'paperServer', w: 430, h: 250, minw: 360,
    label: 'Integración en el servidor',
    nodes: [
      { id: 'app', x: 10, y: 96, w: 120, h: 58, t: 'App móvil', s: 'consumidor' },
      { id: 'mw', x: 160, y: 88, w: 120, h: 74, t: 'Middleware', s: 'ESB / gateway', k: 'core' },
      { id: 's1', x: 310, y: 20, w: 110, h: 46, t: 'Sistema 1', k: 'ext' },
      { id: 's2', x: 310, y: 102, w: 110, h: 46, t: 'Sistema 2', k: 'ext' },
      { id: 's3', x: 310, y: 184, w: 110, h: 46, t: 'Sistema 3', k: 'ext' },
    ],
    edges: [{ a: 'app', b: 'mw' }, { a: 'mw', b: 's1', via: 'h' }, { a: 'mw', b: 's2' }, { a: 'mw', b: 's3', via: 'h' }],
  },

  paperClient: {
    id: 'paperClient', w: 430, h: 250, minw: 360,
    label: 'Agregación en el cliente',
    nodes: [
      { id: 'core', x: 10, y: 88, w: 138, h: 74, t: 'Núcleo', s: 'en el dispositivo', k: 'core' },
      { id: 's1', x: 190, y: 20, w: 100, h: 46, t: 'Servicio 1' },
      { id: 's2', x: 190, y: 102, w: 100, h: 46, t: 'Servicio 2' },
      { id: 's3', x: 190, y: 184, w: 100, h: 46, t: 'Servicio 3' },
      { id: 'b1', x: 318, y: 20, w: 102, h: 46, t: 'Backend 1', k: 'ext' },
      { id: 'b2', x: 318, y: 102, w: 102, h: 46, t: 'Backend 2', k: 'ext' },
      { id: 'b3', x: 318, y: 184, w: 102, h: 46, t: 'Backend 3', k: 'ext' },
    ],
    edges: [
      { a: 'core', b: 's1', via: 'h', d: 1 }, { a: 'core', b: 's2', d: 1 }, { a: 'core', b: 's3', via: 'h', d: 1 },
      { a: 's1', b: 'b1' }, { a: 's2', b: 'b2' }, { a: 's3', b: 'b3' },
    ],
  },
};
