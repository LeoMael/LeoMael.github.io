// Fig. 0: el modelo de agregación en el cliente, en vivo.
// Un núcleo mínimo descubre servicios en tiempo de ejecución; cada traza naranja es un evento que
// viaja servicio → núcleo (el contrato) → servicio. Cuando un servicio falla, su fallo queda
// contenido y el resto sigue: es la hipótesis HE3 del artículo.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Fog, Vector3, CanvasTexture,
  IcosahedronGeometry, BoxGeometry, EdgesGeometry, LineSegments, LineBasicMaterial, LineLoop,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, Sprite, SpriteMaterial,
  AdditiveBlending, GridHelper, Mesh, MeshBasicMaterial, SphereGeometry, Matrix4,
} from 'three';

const BG = 0x0a0b0d, LINE = 0xe8e5dc, DIM = 0x4a4e57, ACC = 0xff5a1f, IDLE = 0x9a978f;

const SERVICES = [
  'Aula virtual · UNA Puno', 'Intranet · UNA Puno', 'Aula virtual · UNAJ', 'Intranet · UNAJ',
  'Biblioteca', 'Calendario académico', 'AlquilaYa · terceros', 'Avisos',
  'Horario offline', 'Notas', 'Apuntes', 'Servicio de terceros',
];
const SHELLS = [
  { r: 3.4, tilt: 0.35, rot: 0.0, speed: 0.16 },
  { r: 4.9, tilt: -0.28, rot: 1.1, speed: -0.1 },
  { r: 6.4, tilt: 0.12, rot: 2.2, speed: 0.06 },
];

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.18, 'rgba(255,255,255,.75)');
  r.addColorStop(0.45, 'rgba(255,255,255,.18)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

function circle(r, n = 160) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3)); return g;
}

export function startHero(host, ui) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(BG, 1);
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.fog = new Fog(BG, 14, 48);
  const camera = new PerspectiveCamera(38, 1, 0.1, 200);
  const glow = glowTexture();

  // Polvo de datos al fondo
  const n = 1800, dp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 14 + Math.random() * 30, t = Math.random() * Math.PI * 2, f = Math.acos(2 * Math.random() - 1);
    dp[i * 3] = r * Math.sin(f) * Math.cos(t); dp[i * 3 + 1] = r * Math.cos(f) * 0.6; dp[i * 3 + 2] = r * Math.sin(f) * Math.sin(t);
  }
  const dg = new BufferGeometry(); dg.setAttribute('position', new Float32BufferAttribute(dp, 3));
  const dust = new Points(dg, new PointsMaterial({ color: 0x8d8a82, size: 0.07, transparent: true, opacity: 0.7 }));
  scene.add(dust);

  // Piso de referencia (plano técnico)
  const grid = new GridHelper(90, 60, 0x34373e, 0x1b1d22);
  grid.position.y = -6.2;
  scene.add(grid);

  const world = new Group();
  scene.add(world);

  // Núcleo
  const core = new Group();
  core.add(new LineSegments(new EdgesGeometry(new IcosahedronGeometry(1.55, 2)), new LineBasicMaterial({ color: LINE, transparent: true, opacity: 0.95 })));
  const coreInner = new LineSegments(new EdgesGeometry(new IcosahedronGeometry(0.75, 0)), new LineBasicMaterial({ color: ACC }));
  core.add(coreInner);
  core.add(new Mesh(new SphereGeometry(0.42, 20, 14), new MeshBasicMaterial({ color: ACC })));
  const coreGlow = new Sprite(new SpriteMaterial({ map: glow, color: ACC, blending: AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false }));
  coreGlow.scale.setScalar(6.5);
  core.add(coreGlow);
  world.add(core);

  // Anillos tipo giroscopio alrededor del núcleo
  const gyro = [[2.1, 0], [2.35, 1], [2.6, 2]].map(([r, ax]) => {
    const l = new LineLoop(circle(r, 128), new LineBasicMaterial({ color: ax === 1 ? ACC : LINE, transparent: true, opacity: ax === 1 ? 0.9 : 0.45 }));
    l.rotation.set(ax === 0 ? 0.4 : 1.2, ax * 0.9, ax === 2 ? 0.8 : 0);
    world.add(l);
    return l;
  });

  // Órbitas (capas de servicios)
  const shellGroups = SHELLS.map(s => {
    const g = new Group();
    g.rotation.set(s.tilt, s.rot, 0);
    g.add(new LineLoop(circle(s.r, 220), new LineBasicMaterial({ color: DIM, transparent: true, opacity: 0.85 })));
    world.add(g);
    return g;
  });

  // Servicios
  const boxGeo = new EdgesGeometry(new BoxGeometry(0.62, 0.62, 0.62));
  const innerGeo = new BoxGeometry(0.26, 0.26, 0.26);
  const services = SERVICES.map((name, i) => {
    const shell = i % 3, S = SHELLS[shell];
    const node = new Group();
    const mat = new LineBasicMaterial({ color: LINE, transparent: true, opacity: 1 });
    node.add(new LineSegments(boxGeo, mat));
    const innerMat = new MeshBasicMaterial({ color: IDLE, transparent: true, opacity: 1 });
    node.add(new Mesh(innerGeo, innerMat));
    const halo = new Sprite(new SpriteMaterial({ map: glow, color: ACC, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false }));
    halo.scale.setScalar(2.4);
    node.add(halo);
    shellGroups[shell].add(node);
    const linkGeo = new BufferGeometry(); linkGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(6), 3));
    const linkMat = new LineBasicMaterial({ color: DIM, transparent: true, opacity: 0.9 });
    const link = new LineSegments(linkGeo, linkMat);
    world.add(link);
    const label = document.createElement('span');
    label.className = 'h3-label';
    label.textContent = name;
    ui.labels.appendChild(label);
    return {
      name, node, mat, innerMat, halo, link, linkMat, label, S,
      a: (Math.floor(i / 3) / 4) * Math.PI * 2 + shell * 0.7,
      state: i < 10 ? 'up' : 'off', t: i < 10 ? 1 : 0, heat: 0, failT: 0, lw: 0,
      pos: new Vector3(),
    };
  });

  // Eventos con estela
  const MAXP = 90, TRAIL = 6;
  const headPos = new Float32Array(MAXP * 3);
  const headGeo = new BufferGeometry(); headGeo.setAttribute('position', new Float32BufferAttribute(headPos, 3));
  world.add(new Points(headGeo, new PointsMaterial({ map: glow, color: ACC, size: 0.9, transparent: true, blending: AdditiveBlending, depthWrite: false })));
  const trailPos = new Float32Array(MAXP * TRAIL * 2 * 3);
  const trailGeo = new BufferGeometry(); trailGeo.setAttribute('position', new Float32BufferAttribute(trailPos, 3));
  world.add(new LineSegments(trailGeo, new LineBasicMaterial({ color: ACC, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false })));
  const pulses = [];
  const stats = { events: 0, contained: 0, rate: 0 };

  const tmp = new Vector3(), tmp2 = new Vector3(), proj = new Vector3(), inv = new Matrix4();

  function emit() {
    const up = services.filter(s => s.state === 'up' && s.t > 0.9);
    if (up.length < 2 || pulses.length >= MAXP) return;
    const from = up[(Math.random() * up.length) | 0];
    let to = up[(Math.random() * up.length) | 0];
    if (to === from) to = up[(up.indexOf(from) + 1) % up.length];
    pulses.push({ from, to, u: 0, sp: 0.55 + Math.random() * 0.35 });
  }

  function lifecycle() {
    const up = services.filter(s => s.state === 'up');
    const off = services.filter(s => s.state === 'off');
    const roll = Math.random();
    if (roll < 0.5 && up.length > 7) {
      const s = up[(Math.random() * up.length) | 0];
      s.state = 'fail'; s.failT = 0; stats.contained++;
      ui.log(`fallo en «${s.name}» · contenido en su proceso`, true);
    } else if (off.length && roll < 0.8) {
      const s = off[(Math.random() * off.length) | 0];
      s.state = 'up'; s.t = 0;
      ui.log(`descubierto «${s.name}» · 0 cambios en el núcleo`);
    } else if (up.length > 8) {
      const s = up[(Math.random() * up.length) | 0];
      s.state = 'off';
      ui.log(`retirado «${s.name}» · 0 cambios en el núcleo`);
    }
  }

  // Interacción: arrastrar para girar + paralaje con el puntero
  let rotY = 0.5, rotX = 0, vY = 0, dragging = false, lx = 0, ly = 0, px = 0, py = 0;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
  addEventListener('pointermove', e => {
    px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5;
    if (!dragging) return;
    vY = (e.clientX - lx) * 0.005; rotY += vY;
    rotX = Math.max(-0.35, Math.min(0.45, rotX + (e.clientY - ly) * 0.003));
    lx = e.clientX; ly = e.clientY;
  }, { passive: true });
  const end = () => { dragging = false; };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);

  let W = 1, H = 1, centerX = 0;
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const wide = camera.aspect > 1.15;
    // Escritorio: la escena ocupa la mitad derecha y casi todo el alto. Móvil: centrada arriba.
    const z = wide ? 6.5 / t : Math.max(5.6 / t, 4.6 / (t * camera.aspect));
    const offX = wide ? Math.min(z * t * camera.aspect * 0.4, 10) : 0;
    const offY = wide ? -0.5 : z * t * 0.16;
    camera.position.set(0, z * 0.36, z);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    world.position.set(offX, offY, 0);
    world.updateMatrixWorld(true);
    proj.set(0, 0, 0).applyMatrix4(world.matrixWorld).project(camera);
    centerX = (proj.x * 0.5 + 0.5) * W;
    scene.fog.near = z - 4; scene.fog.far = z + 26;
  }
  new ResizeObserver(resize).observe(host);
  resize();
  document.fonts?.ready.then(() => services.forEach(s => { s.lw = 0; }));

  function step(dt, now) {
    if (!dragging) { vY *= 0.95; rotY += vY + (reduce ? 0 : dt * 0.05); }
    world.rotation.set(rotX + py * 0.12, rotY + px * 0.25, 0);
    core.rotation.y += dt * 0.35; core.rotation.x += dt * 0.12;
    coreInner.rotation.y -= dt * 1.1;
    gyro.forEach((g, i) => { g.rotation.y += dt * (0.4 + i * 0.25) * (i % 2 ? -1 : 1); });
    dust.rotation.y += dt * 0.01;
    coreGlow.material.opacity = 0.7 + Math.sin(now * 0.002) * 0.12 + Math.min(0.2, pulses.length * 0.004);

    for (const s of services) {
      s.a += s.S.speed * dt;
      if (s.state === 'up') s.t = Math.min(1, s.t + dt * 1.4);
      if (s.state === 'off') s.t = Math.max(0, s.t - dt * 1.6);
      if (s.state === 'fail') { s.failT += dt; if (s.failT > 3.4) { s.state = 'up'; ui.log(`«${s.name}» se reinició · el resto nunca se detuvo`); } }
      s.heat = Math.max(0, s.heat - dt * 2.2);
      s.node.position.set(Math.cos(s.a) * s.S.r, 0, Math.sin(s.a) * s.S.r);
      s.node.rotation.y += dt * 0.8; s.node.rotation.x += dt * 0.3;
      s.node.scale.setScalar(0.001 + s.t);
      const failing = s.state === 'fail', blink = Math.sin(s.failT * 14) > 0;
      s.mat.color.setHex(failing ? ACC : LINE);
      s.mat.opacity = failing ? (blink ? 1 : 0.3) : s.t;
      s.innerMat.color.setHex(failing || s.heat > 0.05 ? ACC : IDLE);
      s.halo.material.opacity = failing ? (blink ? 0.9 : 0.2) : s.heat * 0.9;
    }
    world.updateMatrixWorld(true);
    inv.copy(world.matrixWorld).invert();
    for (const s of services) {
      s.node.getWorldPosition(s.pos).applyMatrix4(inv); // posición en el espacio de "world"
      const lp = s.link.geometry.attributes.position;
      tmp2.copy(s.pos).setLength(1.6);
      lp.setXYZ(0, tmp2.x, tmp2.y, tmp2.z); lp.setXYZ(1, s.pos.x, s.pos.y, s.pos.z); lp.needsUpdate = true;
      s.linkMat.opacity = s.state === 'fail' ? 0 : (0.55 + s.heat * 0.45) * s.t;
      s.linkMat.color.setHex(s.heat > 0.15 ? ACC : DIM);
    }

    let hn = 0, m = 0;
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.u += dt * p.sp;
      if (p.from.state === 'fail' && p.u < 0.5) { pulses.splice(i, 1); continue; }
      if (p.u >= 1) { pulses.splice(i, 1); stats.events++; p.to.heat = 1; continue; }
      const at = u => (u < 0.5 ? tmp.copy(p.from.pos).multiplyScalar(1 - u * 2) : tmp.copy(p.to.pos).multiplyScalar((u - 0.5) * 2));
      at(p.u);
      headPos[hn * 3] = tmp.x; headPos[hn * 3 + 1] = tmp.y; headPos[hn * 3 + 2] = tmp.z; hn++;
      for (let k = 0; k < TRAIL; k++) {
        at(Math.max(0, p.u - k * 0.018)); trailPos[m++] = tmp.x; trailPos[m++] = tmp.y; trailPos[m++] = tmp.z;
        at(Math.max(0, p.u - (k + 1) * 0.018)); trailPos[m++] = tmp.x; trailPos[m++] = tmp.y; trailPos[m++] = tmp.z;
      }
      if (p.u < 0.06) p.from.heat = Math.max(p.from.heat, 0.6);
    }
    headGeo.attributes.position.needsUpdate = true; headGeo.setDrawRange(0, hn);
    trailGeo.attributes.position.needsUpdate = true; trailGeo.setDrawRange(0, m / 3);
  }

  // Etiquetas HTML: no tapan el texto ni el HUD, no salen del cuadro y, si dos se pisan,
  // se oculta la del servicio más lejano.
  const placed = [];
  let frameN = 0;
  function labels() {
    if (++frameN % 120 === 0) services.forEach(s => { s.lw = 0; });
    const hb = host.getBoundingClientRect();
    placed.length = 0;
    for (const el of ui.avoid ? ui.avoid() : []) {
      const r = el.getBoundingClientRect();
      if (r.width) placed.push([r.left - hb.left - 8, r.top - hb.top - 8, r.right - hb.left + 8, r.bottom - hb.top + 8]);
    }
    const items = services.map(s => {
      proj.copy(s.pos).applyMatrix4(world.matrixWorld).project(camera);
      return { s, x: (proj.x * 0.5 + 0.5) * W, y: (-proj.y * 0.5 + 0.5) * H, z: proj.z };
    }).sort((a, b) => a.z - b.z);
    for (const { s, x, y, z } of items) {
      const lw = s.lw || (s.lw = s.label.offsetWidth);
      let left = x < centerX;
      if (!left && x + 22 + lw > W) left = true;
      else if (left && x - 22 - lw < 0) left = false;
      const lx = Math.max(4, Math.min(W - lw - 4, left ? x - 20 - lw : x + 20));
      const r = [lx - 2, y - 12, lx + lw + 2, y + 12];
      const hit = placed.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]);
      const out = z > 1 || y < 20 || y > H - 10 || s.t < 0.3 || hit;
      if (!out) placed.push(r);
      s.label.style.transform = `translate(${lx.toFixed(1)}px, ${y.toFixed(1)}px)`;
      s.label.classList.toggle('l', left);
      s.label.style.opacity = out ? 0 : s.t.toFixed(2);
      s.label.classList.toggle('fail', s.state === 'fail');
    }
  }

  let last = performance.now(), emitAcc = 0, lifeAcc = 0, visible = true, raf = 0, rateT = 0, rateBase = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    emitAcc += dt; lifeAcc += dt; rateT += dt;
    while (emitAcc > 0.07) { emitAcc -= 0.07; emit(); }
    if (lifeAcc > 3.6) { lifeAcc = 0; lifecycle(); }
    step(dt, now);
    labels();
    if (rateT > 1) { stats.rate = Math.round((stats.events - rateBase) / rateT); rateBase = stats.events; rateT = 0; }
    ui.stats({ services: services.filter(s => s.state === 'up').length, events: stats.events, contained: stats.contained, rate: stats.rate });
    renderer.render(scene, camera);
    if (visible && !reduce) raf = requestAnimationFrame(frame);
  }

  // Precalienta la simulación: el primer cuadro ya muestra eventos en vuelo.
  for (let i = 0; i < 90; i++) {
    emitAcc += 1 / 30; while (emitAcc > 0.07) { emitAcc -= 0.07; emit(); }
    step(1 / 30, i * 33);
  }
  stats.events = 0; stats.rate = 14;

  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was && !reduce) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!visible) cancelAnimationFrame(raf);
  }).observe(host);

  frame(performance.now());
  if (reduce) cv.addEventListener('pointermove', () => dragging && requestAnimationFrame(frame));
  ui.log('núcleo en línea · 10 servicios descubiertos');
  host.classList.add('ready');
}
