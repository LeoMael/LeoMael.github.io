// Demo de ASL Translator en el navegador.
// MediaPipe Hand Landmarker (21 puntos 3D) + la misma red del .tflite de la app Android
// (63 → 256 → 256 → 256 → 128 → 28), con los pesos int8 descuantizados y ejecutada en JS puro.
// Nada sale del navegador: ni cuadros de video ni puntos.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const base = new URL('assets/demos/asl/', document.baseURI).href;

const CONN = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

function b64(s, Type) {
  const bin = atob(s), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Type(u8.buffer);
}

async function loadNet() {
  const m = await (await fetch(base + 'model.json')).json();
  const layers = m.layers.map(L => {
    const q = b64(L.w, Int8Array), s = b64(L.s, Float32Array), b = b64(L.b, Float32Array);
    const W = new Float32Array(L.out * L.in);
    for (let o = 0; o < L.out; o++) for (let i = 0; i < L.in; i++) W[o * L.in + i] = q[o * L.in + i] * s[o];
    return { W, b, out: L.out, inp: L.in, relu: L.relu };
  });
  return {
    labels: m.labels,
    run(x) {
      for (const L of layers) {
        const y = new Float32Array(L.out);
        for (let o = 0; o < L.out; o++) {
          let acc = L.b[o]; const off = o * L.inp;
          for (let i = 0; i < L.inp; i++) acc += L.W[off + i] * x[i];
          y[o] = L.relu && acc < 0 ? 0 : acc;
        }
        x = y;
      }
      let mx = -Infinity; for (const v of x) mx = Math.max(mx, v);
      let sum = 0; const p = x.map(v => { const e = Math.exp(v - mx); sum += e; return e; });
      return p.map(v => v / sum);
    },
  };
}

// Igual que la app: coordenadas relativas a la muñeca, X invertida (la red se entrenó con la imagen en espejo)
// y escaladas a un cuadro 4:3 horizontal.
function features(lm, W, H) {
  const S = Math.min(W, H), kx = W / (S * 4 / 3), ky = H / S;
  const w = lm[0], f = new Float32Array(63);
  for (let i = 0; i < 21; i++) {
    f[i * 3] = (w.x - lm[i].x) * kx;
    f[i * 3 + 1] = (lm[i].y - w.y) * ky;
    f[i * 3 + 2] = (lm[i].z - w.z) * kx;
  }
  return f;
}

export async function startASL(root) {
  const $ = s => root.querySelector(s);
  const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
  const status = $('[data-asl=status]'), letter = $('[data-asl=letter]'), conf = $('[data-asl=conf]'),
    top3 = $('[data-asl=top]'), text = $('[data-asl=text]'), fps = $('[data-asl=fps]');

  status.textContent = 'Cargando MediaPipe y la red (≈ 23 MB, solo la primera vez)…';
  const [net, landmarker] = await Promise.all([
    loadNet(),
    (async () => {
      const files = await FilesetResolver.forVisionTasks(base + 'wasm');
      const opts = d => ({
        baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate: d },
        runningMode: 'VIDEO', numHands: 1,
        minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      try { return await HandLandmarker.createFromOptions(files, opts('GPU')); }
      catch { return await HandLandmarker.createFromOptions(files, opts('CPU')); }
    })(),
  ]);

  status.textContent = 'Pidiendo permiso para la cámara…';
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
  video.srcObject = stream;
  await video.play();
  root.classList.add('live');
  status.textContent = 'En vivo · todo se procesa en este navegador';

  let typed = '', buf = [], lastCommitted = '', lastTs = -1, frames = 0, fpsT = performance.now(), lastPred = null;
  const emit = (type, detail) => root.dispatchEvent(new CustomEvent(type, { detail }));
  const pred = (label) => { if (label !== lastPred) { lastPred = label; emit('asl:pred', { label }); } };
  const stop = () => { stream.getTracks().forEach(t => t.stop()); root.classList.remove('live'); status.textContent = 'Cámara apagada.'; running = false; pred(null); emit('asl:stop'); };
  $('[data-asl=stop]').onclick = stop;
  $('[data-asl=clear]').onclick = () => { typed = ''; text.textContent = '▍'; };
  let running = true;

  function loop() {
    if (!running) return;
    const W = video.videoWidth, H = video.videoHeight;
    if (W && video.currentTime !== lastTs) {
      lastTs = video.currentTime;
      if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
      const res = landmarker.detectForVideo(video, performance.now());
      ctx.clearRect(0, 0, W, H);
      const lm = res.landmarks && res.landmarks[0];
      if (lm) {
        ctx.strokeStyle = '#f1eee5'; ctx.lineWidth = 2;
        for (const [a, b] of CONN) { ctx.beginPath(); ctx.moveTo(lm[a].x * W, lm[a].y * H); ctx.lineTo(lm[b].x * W, lm[b].y * H); ctx.stroke(); }
        ctx.fillStyle = '#d24a12';
        for (const p of lm) { ctx.fillRect(p.x * W - 3, p.y * H - 3, 6, 6); }
        const p = net.run(features(lm, W, H));
        const order = [...p.keys()].sort((a, b) => p[b] - p[a]);
        const best = net.labels[order[0]], c = p[order[0]];
        letter.textContent = best === 'SPACE' ? '␣' : best === 'DELETE' ? '⌫' : best;
        conf.style.setProperty('--v', c.toFixed(3));
        conf.dataset.v = (c * 100).toFixed(0) + ' %';
        top3.innerHTML = order.slice(0, 3).map(i => `<li><span>${net.labels[i]}</span><span>${(p[i] * 100).toFixed(1)}</span></li>`).join('');
        // Como en la app: la seña debe mantenerse estable (~15 cuadros, 80 % de acuerdo) para escribirse
        pred(c > 0.75 ? best : null);
        if (c > 0.75) buf.push(best); else buf.push('-');
        if (buf.length > 15) buf.shift();
        const agree = buf.filter(x => x === best).length / buf.length;
        if (buf.length >= 15 && agree > 0.8 && best !== lastCommitted) {
          lastCommitted = best;
          emit('asl:commit', { label: best });
          if (best === 'SPACE') typed += ' ';
          else if (best === 'DELETE') typed = typed.slice(0, -1);
          else typed += best;
          text.textContent = typed + '▍';
        }
      } else {
        letter.textContent = '·'; conf.style.setProperty('--v', 0); conf.dataset.v = '—'; top3.innerHTML = '';
        buf = []; lastCommitted = ''; pred(null);
      }
      frames++;
      const now = performance.now();
      if (now - fpsT > 1000) { fps.textContent = frames + ' fps'; frames = 0; fpsT = now; }
    }
    requestAnimationFrame(loop);
  }
  loop();
  return stop;
}
