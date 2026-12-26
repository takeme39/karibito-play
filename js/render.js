// 世界の絵。画面は横1200（V）で、縦は端末に合わせて変わる。地面は横長の帯に分けてある
import { FOES, JOBS } from './data.js'; import { WORLD, inRiver } from './core/land.js'; 
const W = WORLD.W, H = WORLD.H, CH = WORLD.CHUNK, PX = WORLD.PX;
const V = 1200, U = 4, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ez = v => 1 - (1 - cl(v)) ** 3, sn = v => Math.round(v / 2) * 2;
const load = u => new Promise((r, no) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => no(new Error(u)); i.src = u; });
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function white(i) { const c = mk(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return c; }
function bits(i) { const c = mk(i.width, i.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data, o = []; for (let y = 0; y < i.height; y += 2) for (let q = 0; q < i.width; q += 2) { const n = (y * i.width + q) * 4; if (d[n + 3]) o.push([q, y, `rgb(${d[n]},${d[n + 1]},${d[n + 2]})`, Math.sin(q * 91.7 + y * 37.3) * .5 + .5, Math.sin(q * 13.1 + y * 71.9) * .5 + .5]); } return o; }
// 落とし物の小さな絵
const ICON = { mat: ['..kkkkk..', '.kwggggk.', 'kwggggddk', 'kgggggddk', '.kkkkkkk.'], stone: ['...kkk...', '..kwgdk..', '.kwggddk.', 'kwgggdddk', '.kggdddk.', '..kgddk..', '...kkk...'] };
const TONE = { mat: ['#fff3d8', '#d8b483', '#9c7446'], stone: ['#ffffff', '#7fd0e8', '#3a7fa8'], core: ['#ffffff', '#ffd76a', '#c98a1c'], coin: ['#fff6c0', '#f0c040', '#b07a18'] };

export async function createView(canvas) {
  const x = canvas.getContext('2d'), hero = {}, foe = {}, flash = {}, dust = {};  let atlas, mapImg, mark = null, M, Hv = 2400, k = 1, cam = null, shake = 0, freeze = 0;
  const fx = []; // {t, life, draw(p)}  p は 0→1
  M = await (await fetch('art/hero.json')).json();
  await Promise.all([...['minarai', 'kenshi', 'futago'].map(async n => { hero[n] = await load(`art/${n}.png`); }), ...Object.keys(FOES).map(async n => { foe[n] = await load(`art/${n}.png`); flash[n] = white(foe[n]); dust[n] = bits(foe[n]); }), load('art/props.png').then(i => { atlas = i; }), load('art/map.jpg').then(i => { mapImg = i; })]);
  function fit() { const w = canvas.clientWidth || 375, h = canvas.clientHeight || 760, d = Math.min(3, Math.max(1, devicePixelRatio || 1)); k = w * d / V; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); Hv = canvas.height / k; }
  fit(); addEventListener('resize', fit);
  const add = (life, draw, front = true) => { if (fx.length < 70) fx.push({ t: 0, life, draw, front }); };
  const sh = (a, b, w) => { x.fillStyle = 'rgba(16,34,24,.36)'; for (let i = -3; i <= 3; i++) { const q = w * Math.sqrt(1 - (i / 3.6) ** 2); x.fillRect(sn(a - q), sn(b + i * U - 2), sn(q * 2), U); } };
  const T = (t, a, b, z, f, o, al = 1) => { z *= 1.35; x.globalAlpha = al; x.font = `${z}px DotGothic16, monospace`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = z * .24; x.strokeStyle = o; x.strokeText(t, a, b); x.fillStyle = f; x.fillText(t, a, b); x.globalAlpha = 1; };
  const arc = (cx, cy, r, p, a0, a1, w, dir, tone) => { if (p <= 0 || p >= 1) return; const h = a0 + (a1 - a0) * ez(p * 1.8), l = (a1 - a0) * .75 * (1 - p * .5); for (let i = 0; i < 64; i++) { const q = i / 63, a = h - l * (1 - q), ww = w * Math.sin(q * 2.7 + .2) * (1 - p * .7); x.globalAlpha = (1 - p) * .9; for (let e = 0; e < ww; e += U * 1.5) { x.fillStyle = e < U * 2 ? '#fff' : e < ww * .6 ? tone[0] : tone[1]; x.fillRect(sn(cx + dir * Math.cos(a) * (r - e)), sn(cy + Math.sin(a) * (r - e) * .72), U * 1.5, U * 1.5); } } x.globalAlpha = 1; };
  const item = (kind, a, b, s = 6) => { const D = ICON[kind === 'mat' ? 'mat' : 'stone'], c = TONE[kind]; D.forEach((r, j) => [...r].forEach((q, i) => { const f = { k: '#2b2430', w: c[0], g: c[1], d: c[2] }[q]; if (f) { x.fillStyle = f; x.fillRect(sn(a + (i - 4.5) * s), sn(b + (j - D.length) * s), s, s); } })); };
  const spark = (X, Y, n, far) => add(.32, p => { for (let i = 0; i < n; i++) { const a = i * 2.4 + X, d = far * ez(p) * (.5 + .5 * Math.sin(i * 5.1) ** 2), z = (far > 100 ? 12 : 8) * (1 - p * .6); x.globalAlpha = 1 - p; x.fillStyle = ['#fff', '#ffe08a', '#f0a050'][i % 3]; x.fillRect(sn(X + Math.cos(a) * d), sn(Y + Math.sin(a) * d * .8), z, z); } x.globalAlpha = 1; });
  // レアの合図: 画面を暗くし、白い線が横に突っ切り、十字の星と輪が開く。名前はこのあと main.js が出す
  function glint(X, Y, gold) {
    const L = 1.25, A = gold ? '#ffdf80' : '#dff2ff'; freeze = .7; shake = 0;
    add(L, p => { const q = p * L, l = cam?.x ?? 0, t = cam?.y ?? 0, out = cl((L - q) / .4), go = ez(q / .14);
      x.globalAlpha = .42 * cl(q / .08) * out; x.fillStyle = '#0a0f1c'; x.fillRect(l - 40, t - 40, V + 80, Hv + 80);
      for (const [h, a, c] of [[60, .1, A], [34, .22, A], [18, .55, '#fff'], [10, 1, '#fff']]) { const v = h * (1 - .5 * cl((q - .3) / .8)); x.globalAlpha = a * out; x.fillStyle = c; x.fillRect(X - (X - l + 40) * go, Y - v / 2, (X - l + 40 + (l + V + 40 - X)) * go, v); }
      const g = cl((q - .06) / .16) * out; if (g > 0) { const c = x.createRadialGradient(X, Y, 0, X, Y, 210); c.addColorStop(0, '#ffffff'); c.addColorStop(.22, gold ? '#fff2c4cc' : '#f2f9ffcc'); c.addColorStop(1, '#ffffff00'); x.globalAlpha = g; x.fillStyle = c; x.fillRect(X - 210, Y - 210, 420, 420); }
      const s = cl((q - .08) / .14), w = 1 + .14 * Math.sin(q * 40); x.fillStyle = '#fff'; x.globalAlpha = s * out; for (const [dx, dy, len, th] of [[0, 1, 400, 34], [1, 0, 260, 26]]) { x.beginPath(); const a = len * s, b = th * w / 2; if (dy) { x.moveTo(X, Y - a); x.lineTo(X + b, Y); x.lineTo(X, Y + a); x.lineTo(X - b, Y); } else { x.moveTo(X - a, Y); x.lineTo(X, Y - b); x.lineTo(X + a, Y); x.lineTo(X, Y + b); } x.fill(); }
      for (const [d, R0] of [[.1, 150], [.2, 230], [.32, 320]]) { const r = cl((q - d) / .6); if (r > 0 && r < 1) for (const [lw, a] of [[34, .18], [16, .45], [5, 1]]) { x.globalAlpha = (1 - r) * a; x.strokeStyle = a === 1 ? '#fff' : A; x.lineWidth = lw; x.beginPath(); x.arc(X, Y, 30 + R0 * ez(r), 0, 7); x.stroke(); } }
      { const r = cl((q - .14) / .9), R1 = 120 + 470 * ez(r); x.globalAlpha = (1 - r) * .95; x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283 + q * .5; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * R1, Y + Math.sin(a) * R1); } x.stroke(); }
      x.globalAlpha = 1; });
  }
  const zone = (z, p, hot) => { x.save(); x.translate(z.x, z.y); x.scale(1, 1 / 1.5); const f = hot ? '255,240,200' : '214,58,40'; if (z.k === 'line') { x.rotate(z.ang); x.fillStyle = `rgba(${f},.2)`; x.fillRect(-40, -z.w / 2, z.len + 40, z.w); x.fillStyle = `rgba(${f},.34)`; x.fillRect(-40, -z.w / 2, (z.len + 40) * p, z.w); x.strokeStyle = `rgba(${f},.95)`; x.lineWidth = 5; x.strokeRect(-40, -z.w / 2, z.len + 40, z.w); } else { x.fillStyle = `rgba(${f},.2)`; x.beginPath(); x.arc(0, 0, z.r, 0, 7); x.fill(); x.fillStyle = `rgba(${f},.34)`; x.beginPath(); x.arc(0, 0, z.r * p, 0, 7); x.fill(); x.strokeStyle = `rgba(${f},.95)`; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, z.r, 0, 7); x.stroke(); } x.restore(); };
  const swings = [], nums = []; let cutN = 0, numN = 0;
  const COMBO = { futago: ['c1', 'c2', 'c3', 'c4'], kenshi: ['k1', 'k2'], minarai: ['c1', 'c3'] }, TEAL = ['#e2fbf6', '#7fd6cc'], GOLD = ['#fbeec2', '#d9a860'];
  // 1振りぶんの軌跡。形はコマに合わせる: 振りおろし / 突き / 斬りあげ / 両手
  function sweep(row, delay = 0, big = false) { const tone = row[0] === 'c' ? TEAL : GOLD; if (swings.length > 8) swings.shift(); swings.push({ t: -delay, row, big, tone }); }
  function drawSweep(q, h) {
    const L = q.big ? .3 : q.row[0] === 'k' ? .3 : .2, p = q.t / L; if (p <= 0) return; const X = h.x + h.dir * 40, Y = h.y - 124, R = q.big ? 1.18 : 1;
    if (q.row === 'c2') { x.globalAlpha = (1 - p) * .95; for (const [w, c] of [[30, q.tone[1]], [18, q.tone[0]], [8, '#fff']]) { x.fillStyle = c; const len = 250 * R * ez(p * 2.4), y = Y + 6; for (let i = 0; i < len; i += 8) { const v = Math.sin(i / len * 3.0 + .1) * w * (1 - p * .6); x.fillRect(sn(X + h.dir * (30 + i) - 4), sn(y - v / 2), 9, Math.max(2, v)); } } x.globalAlpha = 1; }
    else if (q.row === 'c4') { arc(X, Y, 200 * R, p, -2.2, 1.1, 34, h.dir, q.tone); arc(X + h.dir * 26, Y - 26, 168 * R, cl(p * 1.15), -2.4, .7, 26, h.dir, q.tone); }
    else if (q.row === 'c3' || q.row === 'k2') arc(X, Y, (q.row === 'k2' ? 235 : 180) * R, p, 1.25, -1.95, q.row === 'k2' ? 58 : 32, h.dir, q.tone);
    else arc(X, Y, (q.row === 'k1' ? 235 : 180) * R, p, -2.1, 1.05, q.row === 'k1' ? 58 : 32, h.dir, q.tone);
  }
  // 敵の上に走る、細い切り傷の線
  function cut(X, Y, a, len = 230, c = '#fff') { add(.2, p => { x.save(); x.translate(X, Y); x.rotate(a); x.globalAlpha = 1 - p * p; const l = len * ez(p * 3), w = 15 * (1 - p); x.fillStyle = TEAL[1]; for (let i = -l / 2; i < l / 2; i += 8) { const v = w * (1 - (2 * i / l) ** 2); x.fillRect(i, -v / 2 - 2, 9, v + 4); } x.fillStyle = c; for (let i = -l / 2; i < l / 2; i += 8) { const v = w * .6 * (1 - (2 * i / l) ** 2); x.fillRect(i, -v / 2, 9, v); } x.restore(); }); }
  const topOf = o => o.y - foe[o.kind].height * U;

  // 戦いで起きたことを、見た目に変える。戻り値は止める秒数
  function event(e, f, job) {
    const h = f.hero;
    if (e.type === 'swing') { const c = COMBO[job]; sweep(c[(e.n - 1) % c.length], JOBS[job].hit * .72 / f.stats.speed / (h.hayate > 0 ? 2 : 1)); }
    if (e.type === 'slash') sweep(COMBO.futago[Math.floor(f.t / .11) % 4]);
    if (e.type === 'hit' && job === 'futago' && ['renge', 'midare', 'sure', 'mikiri'].includes(e.skill)) { const n = cutN++; cut(e.x, e.y - foe[e.foe.kind].height * U * .5, [-.7, .6, -.15, 1.1, -1.2, .25][n % 6], e.skill === 'sure' ? 420 : e.big ? 320 : 230); if (e.skill === 'renge') sweep(COMBO.futago[n % 4], 0, e.big); }
    if (e.type === 'hit') { const Y = e.y - foe[e.foe.kind].height * U * .5, n = numN++ % 5; nums.push({ t: 0, n: e.n + (e.big || e.crit ? '!' : ''), x: e.x + [0, 92, -84, 130, 40][n], y: topOf(e.foe) - 12 - [0, 34, 22, -26, 70][n], z: e.big ? (e.n > 60 ? 74 : 62) : e.crit ? 56 : 42, c: e.big || e.crit ? '#ffe48a' : '#fff', o: e.big || e.crit ? '#7a2a18' : '#26403c' }); if (nums.length > 14) nums.shift(); spark(e.x, Y, e.big ? 14 : 6, e.big ? 140 : 80); shake = Math.max(shake, e.big ? 12 : e.crit ? 7 : 2.5); freeze = Math.max(freeze, e.big ? .07 : e.crit ? .04 : 0); }
    if (e.type === 'skill') { cutN = 0; if (['kabuto', 'tame', 'jiware'].includes(e.id)) sweep(job === 'futago' ? 'c1' : 'k1', e.id === 'tame' ? (f.hero.act?.charge ?? .9) - .05 : .2, true); }
    if (e.type === 'spin') add(.42, p => { arc(h.x, h.y - 90, 215, p, -2.6, 3.4, 54, h.dir, ['#fbeec2', '#d9a860']); });
    if (e.type === 'boom') { add(.45, p => { x.globalAlpha = 1 - p; x.strokeStyle = '#fff3cf'; x.lineWidth = 14 * (1 - p); x.beginPath(); x.ellipse(e.x, e.y, 60 + e.r * ez(p), (60 + e.r * ez(p)) / 1.5, 0, 0, 7); x.stroke(); x.globalAlpha = 1; }); shake = 20; freeze = .11; }
    if (e.type === 'crack') { const z = e.z; add(.8, p => { x.globalAlpha = 1 - p; const c = Math.cos(z.ang), s = Math.sin(z.ang) / 1.5; for (let i = 0; i < 22; i++) { const d = i / 22 * z.len; if (d > z.len * p * 5) break; const j = Math.sin(i * 7.7) * 16, up = Math.max(0, Math.sin((p * 5 - i / 22) * 2)) * 34; x.fillStyle = '#3b2c22'; x.fillRect(sn(z.x + c * d - s * j - 10), sn(z.y + s * d + j * .6 - 4), 22, 10); x.fillStyle = i % 2 ? '#a08560' : '#6e573d'; x.fillRect(sn(z.x + c * d + j - 7), sn(z.y + s * d - up - 12), 15, 15); } x.globalAlpha = 1; }, false); shake = 14; }
    if (e.type === 'dash' || e.type === 'leap') add(.25, p => { x.globalAlpha = (1 - p) * .7; x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) x.fillRect(sn(h.x - h.dir * -1 * (i * 46 + 40)), sn(h.y - 60 - i * 22 % 90), 50 * (1 - p), 6); x.globalAlpha = 1; });
    if (e.type === 'slam') { add(.22, p => { x.globalAlpha = 1 - p; zone(e.z, 1, true); x.globalAlpha = 1; }, false); shake = Math.max(shake, 10); }
    if (e.type === 'hurt') { nums.push({ t: 0, n: '-' + e.n, x: h.x, y: h.y - 290, z: e.heavy ? 60 : 40, c: '#ff9a86', o: '#5a1410' }); if (e.heavy) { shake = 18; freeze = .08; } }
    if (e.type === 'dodge') nums.push({ t: 0, n: 'かわした', x: h.x, y: h.y - 300, z: 34, c: '#c9f0ff', o: '#1f3f55' });
    if (e.type === 'miss') nums.push({ t: 0, n: '見きり', x: h.x, y: h.y - 300, z: 30, c: '#c9f0ff', o: '#1f3f55' });
    if (e.type === 'heal') nums.push({ t: 0, n: '+' + e.n, x: h.x, y: h.y - 290, z: 50, c: '#c5f2a0', o: '#23451a' });
    if (e.type === 'warn') nums.push({ t: 0, n: '！', x: e.foe.x, y: topOf(e.foe) - 24, z: 60, c: '#ff6a4a', o: '#fff' });
    if (e.type === 'up') { add(1.1, p => { for (let i = 0; i < 16; i++) { const a = i * 2.39, q = (p * 1.4 + i / 16) % 1; x.globalAlpha = (1 - p) * (1 - q); x.fillStyle = i % 2 ? '#ffe9a0' : '#fff'; x.fillRect(sn(h.x + Math.cos(a) * 80), sn(h.y + Math.sin(a) * 26 - q * 300), 8, 26); } x.globalAlpha = 1; T('レベルアップ！', h.x, h.y - 320 - ez(p * 2) * 26, 50, '#ffe9a0', '#5a3a10', cl((1 - p) * 4)); }); }
    if (e.type === 'kill') { const o = e.foe, w = foe[o.kind].width, H0 = foe[o.kind].height, g = e.got; freeze = Math.max(freeze, .09); shake = Math.max(shake, 10);
      add(.55, p => { for (const [a, b, c, r1, r2] of dust[o.kind]) { const z = 8 * (1 - p * .6); x.globalAlpha = 1 - p; x.fillStyle = p < .12 ? '#fff' : c; x.fillRect(sn(o.x + (a - w / 2) * U * (1 + p) + (r1 - .3) * 130 * h.dir * ez(p)), sn(o.y + (b - H0) * U - r2 * 130 * Math.sin(p * 2.4) + p * 40), z, z); } x.globalAlpha = 1; });
      if (g.stone || g.core) glint(o.x, o.y - H0 * U * .45, g.core);
      const drops = [g.mat && 'mat', g.stone && 'stone', g.core && 'core'].filter(Boolean); drops.forEach((d, i) => { const rare = d !== 'mat', life = rare ? 2.4 : .95, X0 = o.x + (i - (drops.length - 1) / 2) * 90; add(life, p => { const q = p * life, b = q < .4 ? Math.sin(q / .4 * 3.14) * 110 : q < .6 ? Math.sin((q - .4) / .2 * 3.14) * 26 : 0; let X = X0, Y = o.y - b; const end = life - .3; if (q > end) { const z = ((q - end) / .3) ** 2; X += (h.x - X) * z; Y += (h.y - 130 - Y) * z; } item(d, X, Y, rare ? 8 : 6); }); });
    }
    return freeze;
  }

  // --- 地面。横長の帯11枚を最初に全部読む。まだ届いていない所は、全体地図を引きのばして出しておく ---
  const band = Array.from({ length: H / CH }, (_, j) => { const q = { im: new Image(), ok: false, n: 0 }, go = () => { q.im.src = `art/world/${j}.jpg${q.n ? '?' + q.n : ''}`; }; q.im.onload = () => { q.ok = true; }; q.im.onerror = () => { if (q.n++ < 5) setTimeout(go, 1500 * q.n); }; go(); return q; });
  function floor() {
    x.imageSmoothingEnabled = true; const l = Math.max(0, cam.x - 24), r = Math.min(W, cam.x + V + 24);
    for (let j = Math.max(0, Math.floor((cam.y - 24) / CH)); j <= Math.min(H / CH - 1, Math.floor((cam.y + Hv + 24) / CH)); j++) { const q = band[j]; if (q.ok) x.drawImage(q.im, l * PX, 0, (r - l) * PX, 374, l, j * CH, r - l, CH * 374 / 372); else x.drawImage(mapImg, l / 8, j * 80, (r - l) / 8, 80, l, j * CH, r - l, CH + 1); }
  }
  const props = WORLD.props.map(([n, a, b, fl, s]) => { const m = WORLD.sheet[n]; return { n, x: a, y: b, fl, w: m[2] / PX * s, h: m[3] / PX * s, m, a: 1 }; });
  const chestAt = new Map(WORLD.chests.map(([, a, b], i) => [a + ',' + b, i]));
  const TALL = { oak: 1, birch: 1, fir: 1, dead: 1, crag: 1, arch: 1, pillar: 1, forge: 1, house: 1, stall: 1, well: 1 };
  function prop(p, g, t, dt, hide) {
    let m = p.m, w = p.w, hh = p.h, i; if (p.n === 'chest' && g.chests[i = chestAt.get(p.x + ',' + p.y)]) { m = WORLD.sheet.opened; w = m[2] / PX; hh = m[3] / PX; }
    p.a += (hide - p.a) * Math.min(1, dt * 9); x.globalAlpha = p.a; x.imageSmoothingEnabled = true;
    if (p.n === 'fire') { const u = .56, fl = 1 + Math.sin(t * 13) * .05 + Math.sin(t * 7.3) * .05, c = x.createRadialGradient(p.x, p.y - 80, 10, p.x, p.y - 60, 330); c.addColorStop(0, 'rgba(255,190,90,.42)'); c.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = c; x.fillRect(p.x - 330, p.y - 390, 660, 660); x.drawImage(atlas, m[0], m[1] + m[3] * u, m[2], m[3] * (1 - u), p.x - w / 2, p.y - hh * (1 - u), w, hh * (1 - u)); x.drawImage(atlas, m[0], m[1], m[2], m[3] * u, p.x - w / 2 + Math.sin(t * 9) * 3, p.y - hh * (1 - u) - hh * u * fl, w, hh * u * fl + 2); for (let q = 0; q < 6; q++) { const e = (t * .7 + q / 6) % 1; x.globalAlpha = 1 - e; x.fillStyle = q % 2 ? '#ffd070' : '#ff8a3a'; x.fillRect(sn(p.x + Math.sin(q * 4 + t * 3) * 34), sn(p.y - 110 - e * 210), 7, 7); } }
    else { x.save(); x.translate(p.x, p.y); if (p.fl) x.scale(-1, 1); x.drawImage(atlas, m[0], m[1], m[2], m[3], -w / 2, -hh, w, hh); x.restore(); }
    if (p.n === 'chest' && m === p.m) for (let q = 0; q < 3; q++) { const e = (t * .8 + q / 3) % 1, a = q * 2.1 + Math.floor(t * .8 + q / 3) * 1.7; x.globalAlpha = Math.sin(e * 3.14); x.fillStyle = '#fff6c8'; const X = p.x + Math.cos(a) * 66, Y = p.y - 60 + Math.sin(a) * 50, z = 16 * Math.sin(e * 3.14); x.fillRect(sn(X - z), sn(Y - 2), z * 2, 4); x.fillRect(sn(X - 2), sn(Y - z), 4, z * 2); }
    if (p.n === 'forge') for (let q = 0; q < 5; q++) { const e = (t * .22 + q / 5) % 1; x.globalAlpha = .34 * (1 - e) * p.a; x.fillStyle = '#e8e4dc'; const z = 26 + e * 60; x.beginPath(); x.arc(p.x + w * .24 + Math.sin(e * 5 + q) * 26 + e * 70, p.y - hh * .95 - e * 300, z, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  const plate = (s, X, Y, hot, t) => { x.font = '46px DotGothic16, monospace'; const w = x.measureText(s).width + 44, y = Y + (hot ? Math.sin(t * 5) * 8 : 0); x.fillStyle = '#1c2620e8'; x.fillRect(X - w / 2, y - 62, w, 72); x.strokeStyle = hot ? '#ffd98a' : '#f4efe2'; x.lineWidth = 5; x.strokeRect(X - w / 2, y - 62, w, 72); x.textAlign = 'center'; x.fillStyle = hot ? '#ffd98a' : '#fff'; x.fillText(s, X, y - 9); };
  // その場所の空気: 花びら、木もれ日のほこり、草の種、火の粉
  const AIR = { michi: ['#fff', '#ffd9e4', 26], machi: ['#fff', '#ffe9a8', 14], mori: ['#e6ff9a', '#9adf7a', 40], tani: ['#fff', '#d8f4ff', 20], iwaba: ['#ffb060', '#ff7a40', 60] };
  function air(area, t) { const [c1, c2, v] = AIR[area] ?? AIR.michi, red = area === 'iwaba'; for (let i = 0; i < 18; i++) { const s = Math.sin(i * 77.7) * .5 + .5, X = cam.x + (((i * 173 + t * v * (1 + s) * (red ? .5 : 1.6) - cam.x * .3) % (V + 80)) + V + 80) % (V + 80) - 40, Y = cam.y + (((i * 331 + t * (red ? -v * 1.6 : v) * (1 + s) - cam.y * .3) % (Hv + 80)) + Hv + 80) % (Hv + 80) - 40; x.globalAlpha = .35 + .4 * Math.sin(t * 2 + i); if (x.globalAlpha > 0) { x.fillStyle = i % 2 ? c1 : c2; const z = 5 + s * 6; x.fillRect(sn(X + Math.sin(t * 1.5 + i) * 18), sn(Y), z, area === 'michi' && i % 2 ? z * .6 : z); } } x.globalAlpha = 1; if (red) { x.fillStyle = 'rgba(255,110,40,.07)'; x.fillRect(cam.x - 40, cam.y - 40, V + 80, Hv + 80); } }
  const ripple = (X, Y, t) => { x.strokeStyle = '#e8fbff'; x.lineWidth = 5; for (let q = 0; q < 2; q++) { const e = (t * 1.6 + q / 2) % 1; x.globalAlpha = .7 * (1 - e); x.beginPath(); x.ellipse(X, Y - 4, 44 + e * 44, 15 + e * 14, 0, 0, 7); x.stroke(); } x.globalAlpha = 1; };
  // 行き先: 画面の中なら頭上に▼、外なら、はしに矢じり
  function guide(m, h, t) {
    const X = m.x - cam.x, Y = m.y - cam.y, T0 = Hv * .15, B0 = Hv * .7; if (X > 70 && X < V - 70 && Y > T0 && Y < B0) { if (!m.far) return; T('▼', m.x, m.y - 250 - Math.abs(Math.sin(t * 4)) * 26, 52, '#ffd98a', '#5a2812'); return; }
    const cx = h.x - cam.x, cy = h.y - cam.y - 100, a = Math.atan2(Y - cy, X - cx), c = Math.cos(a), s = Math.sin(a), k1 = Math.min(c > 0 ? (V - 80 - cx) / c : c < 0 ? (80 - cx) / c : 1e9, s > 0 ? (B0 - cy) / s : s < 0 ? (T0 - cy) / s : 1e9) - Math.abs(Math.sin(t * 4)) * 16;
    x.save(); x.translate(cam.x + cx + c * k1, cam.y + cy + s * k1); x.rotate(a); x.beginPath(); x.moveTo(44, 0); x.lineTo(-30, -36); x.lineTo(-14, 0); x.lineTo(-30, 36); x.closePath(); x.lineWidth = 14; x.strokeStyle = '#5a2812'; x.lineJoin = 'round'; x.stroke(); x.fillStyle = '#ffd98a'; x.fill(); x.restore();
  }

  function draw(f, job, dt, dest, g) {
    const h = f.hero, t = f.t, camX = cl(h.x - V / 2 + h.dir * 50, 0, W - V), camY = cl(h.y - Hv * .54, 0, Math.max(0, H - Hv)); if (!cam || cam.a !== f || Math.hypot(cam.x - camX, cam.y - camY) > 1500) cam = { a: f, x: camX, y: camY }; cam.x += (camX - cam.x) * Math.min(1, dt * 5); cam.y += (camY - cam.y) * Math.min(1, dt * 5); shake *= Math.max(0, 1 - dt * 11);
    const now = performance.now() / 1000, sx = Math.sin(now * 95) * shake, sy = Math.cos(now * 80) * shake * .6;
    x.setTransform(k, 0, 0, k, (-cam.x + sx) * k, (-cam.y + sy) * k); floor(); x.imageSmoothingEnabled = false;
    for (const o of f.foes) if (o.cast) zone(o.cast.z, 1 - o.cast.t / o.cast.full, false);
    if (dest) { x.globalAlpha = .7; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.ellipse(dest.x, dest.y, 26 + Math.sin(now * 8) * 4, 17, 0, 0, 7); x.stroke(); x.globalAlpha = 1; }
    for (const q of fx) if (!q.front) q.draw(q.t / q.life);
    const tg = f.target; if (tg) { x.strokeStyle = 'rgba(255,250,230,.85)'; x.lineWidth = 6; x.beginPath(); x.ellipse(tg.x, tg.y, FOES[tg.kind].size * 1.5, FOES[tg.kind].size * .62, 0, 0, 7); x.stroke(); }
    const seen = (X, Y, a, b) => X + a > cam.x - 20 && X - a < cam.x + V + 20 && Y > cam.y - 20 && Y - b < cam.y + Hv + 20, L = f.foes.filter(o => seen(o.x, o.y, 280, 600)).map(o => [o.y, () => { drawFoe(o, f, t); if (inRiver(o.x, o.y)) ripple(o.x, o.y, t + o.id); }]); L.push([h.y + 1, () => { drawHero(f, job, t); if (h.wet) ripple(h.x, h.y, t); }]);
    for (const p of props) if (seen(p.x, p.y, p.w / 2, p.h)) { const over = o => o && o.y < p.y - 6 && o.y > p.y - p.h * .92 && Math.abs(o.x - p.x) < p.w * .46; const near = TALL[p.n] && (over(h) || over(f.target)); L.push([p.y, () => prop(p, g, now, dt, near ? .38 : TALL[p.n] && f.foes.some(over) ? .62 : 1)]); } L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    for (const [id, X, Y] of WORLD.doors) if (seen(X, Y, 200, 700)) plate(id === 'forge' ? '工房' : '師匠', X, Y - 330, mark?.door === id, now);
    x.imageSmoothingEnabled = false; air(f.area, now); if (mark && !f.over) guide(mark, h, now);
    for (let i = swings.length; i--;) { const q = swings[i]; q.t += dt; if (q.t > .32) swings.splice(i, 1); else drawSweep(q, h); }
    for (let i = fx.length; i--;) { const q = fx[i]; if (q.front) q.draw(q.t / q.life); q.t += dt; if (q.t >= q.life) fx.splice(i, 1); }
    for (let i = nums.length; i--;) { const n = nums[i]; n.t += dt; if (n.t > .8) { nums.splice(i, 1); continue; } T(n.n, n.x, Math.max(cam.y + Hv * .19, n.y - ez(n.t / .35) * 58), n.z * (n.t < .1 ? 1 + 5 * (.1 - n.t) : 1), n.c, n.o, cl((.8 - n.t) / .2)); }
    if (freeze > 0) freeze -= dt;
  }
  function drawFoe(o, f, t) {
    const i = foe[o.kind], d = FOES[o.kind], q = f.t - o.hitAt, kb = q < .2 ? 14 * (1 - q / .2) * f.hero.dir * (d.boss ? .3 : 1) : 0, lunge = o.lunge && t - o.lunge < .3 ? Math.sin((t - o.lunge) / .3 * 3.14) * 46 * o.dir : 0, hop = o.moving ? Math.abs(Math.sin(t * (d.speed > 100 ? 9 : 7) + o.id)) * 16 : 0, cast = o.cast ? 1 - o.cast.t / o.cast.full : 0;
    const sq = (q < .16 ? 1 - .15 * (1 - q / .16) : 1 + Math.sin(t * 3 + o.id) * .018) * (cast ? 1 - .13 * Math.min(1, cast * 1.6) : 1), jump = o.cast?.go && o.cast.t < .22 ? (1 - o.cast.t / .22) : 0, X = o.x + kb + lunge + (o.cast?.go ? (o.cast.go.x - o.x) * jump : 0) + (cast && !jump ? Math.sin(t * 60) * 3 : 0), Y = o.y + (o.cast?.go ? (o.cast.go.y - o.y) * jump : 0), w = i.width * U * (2 - sq), H0 = i.height * U * sq, lift = hop + Math.sin(jump * 3.14) * 90, a = cl((t - o.born) / .4);
    sh(X, Y, w * .4); x.save(); x.globalAlpha = a; x.translate(sn(X), sn(Y - lift)); if (o.dir > 0) x.scale(-1, 1); x.drawImage(i, -w / 2, -H0, w, H0); if (q < .07) { x.globalAlpha = .6; x.drawImage(flash[o.kind], -w / 2, -H0, w, H0); } x.restore();
    if (o.soft > 0) { const y = Y - H0 - (d.boss ? 30 : 46); T('▼', X - 66, y + 12, 26, '#ffb07a', '#5a1f10'); x.fillStyle = '#20302ce0'; x.fillRect(sn(X - 52), sn(y), 104, 12); x.fillStyle = '#ff8a4a'; x.fillRect(sn(X - 50), sn(y + 2), 100 * cl(o.soft / 8), 8); } if (o.stop > 0) T('…', X, Y - H0 - 40, 44, '#fff', '#3b2c22');
    if (!d.boss && (o === f.target || o.hp < o.max)) { x.fillStyle = '#20302ce0'; x.fillRect(sn(X - 52), sn(Y - H0 - 28), 104, 13); x.fillStyle = '#e8c65a'; x.fillRect(sn(X - 50), sn(Y - H0 - 26), 100 * cl(o.hp / o.max), 9); }
  }
  function drawHero(f, job, t) {
    const h = f.hero, a = h.act, C = COMBO[job]; let row = 'idle', i = Math.floor(t * 5), step = 0, ghost = 0;
    // 当たる時刻に合わせてコマを選ぶ: ためは短くはっきり、振りぬきは速く、あとは少し残す
    const at = (u, hit) => u < hit * .32 ? 0 : u < hit * .72 ? 1 : u < hit ? 2 : u < hit + .06 ? 3 : u < hit + .15 ? 4 : 5, push = (u, hit, far) => far * (u < hit * .72 ? -.25 * u / hit : u < hit + .06 ? cl((u - hit * .72) / (hit * .28 + .02)) : cl(1 - (u - hit - .06) / .18));
    if (h.stun > 0 || f.over === 'ko') { row = 'hurt'; i = 0; }
    else if (a?.skill === 'tobi') { row = 'back'; ghost = 1; }
    else if (a?.charge && a.t < a.charge - .1) { row = 'charge'; i = Math.floor(t * 14); }
    else if (a?.skill === 'nagi') { row = 'spin'; i = Math.floor(a.t / .055); ghost = 1; }
    else if (a?.skill === 'sure') { row = a.t < .12 || (a.t > .4 && a.t < .47) ? 'dash' : 'c4'; i = row === 'dash' ? Math.floor(t * 16) : at((a.t < .4 ? a.t : a.t - .33), .1); ghost = 1; }
    else if (a?.skill === 'renge') { const n = Math.max(0, Math.floor((a.t - .02) / .13)), u = (a.t - .02) - n * .13; row = C[n % C.length]; i = u < .035 ? 1 : u < .07 ? 2 : u < .11 ? 3 : 4; step = 26 + (n % 2) * 14; ghost = 1; }
    else if (a?.skill === 'midare') { const n = Math.floor(a.t / .11), u = a.t - n * .11; row = C[n % C.length]; i = u < .035 ? 2 : u < .08 ? 3 : 4; step = 20 + (n % 3) * 12; ghost = 1; }
    else if (a?.skill) { row = C[0]; const c = a.charge ?? a.hits[0]?.[0] ?? .15; i = at(a.t - Math.max(0, c - .16), .16); step = push(a.t - Math.max(0, c - .16), .16, 50); }
    else if (a) { row = C[(a.n - 1) % C.length]; const hit = JOBS[job].hit; i = at(a.t, hit); step = push(a.t, hit, job === 'futago' ? 34 : 24); ghost = job === 'futago' && i >= 2 && i <= 3 ? 1 : 0; }
    else if (h.moving) { row = 'run'; i = Math.floor(t * (h.hayate > 0 ? 18 : 13)); }
    const [r, n] = M.rows[row]; i %= n; const X = h.x + h.dir * step, Y = h.y - (a?.skill === 'tobi' ? Math.sin(cl(a.t / a.dur) * 3.14) * 60 : 0); sh(X, h.y, 88);
    if (a?.charge && a.t < a.charge) { const p = a.t / a.charge; for (let q = 0; q < 10; q++) { const g = q * 2.39 + t * 3, d = 150 * (1 - (p * 1.5 + q / 10) % 1); x.globalAlpha = .8; x.fillStyle = q % 2 ? '#ffd98a' : '#fff'; x.fillRect(sn(X + Math.cos(g) * d), sn(Y - 130 + Math.sin(g) * d * .7), 9, 9); } x.globalAlpha = 1; }
    if (ghost || (h.hayate > 0 && (h.moving || a))) { x.globalAlpha = .16; body(X - h.dir * 58, Y); x.globalAlpha = .32; body(X - h.dir * 29, Y); x.globalAlpha = 1; } if (h.safe > 0) x.globalAlpha = .65; body(X, Y); x.globalAlpha = 1;
    if (h.moving) for (let q = 0; q < 3; q++) { const p = (t * 3 + q / 3) % 1; x.globalAlpha = .5 * (1 - p); x.fillStyle = '#e9dcb4'; const z = 8 + p * 10; x.fillRect(sn(h.x - h.dir * (56 + p * 46)), sn(h.y - 6 - p * (14 + q * 6)), z, z); } x.globalAlpha = 1;
    function body(px, py) { x.save(); x.translate(sn(px), sn(py)); if (h.dir < 0) x.scale(-1, 1); x.drawImage(hero[job], i * M.fw, r * M.fh, M.fw, M.fh, -M.ox * U, -M.oy * U, M.fw * U, M.fh * U); x.restore(); }
  }
  // 画面の場所 → 世界の場所
  const toWorld = (px, py) => ({ x: px * V / canvas.clientWidth + cam.x, y: py * V / canvas.clientWidth + cam.y });
  const pick = (f, px, py) => { const p = toWorld(px, py); return f.foes.filter(o => Math.abs(p.x - o.x) < Math.max(95, foe[o.kind].width * U * .6) && p.y < o.y + 60 && p.y > topOf(o) - 60).sort((a, b) => Math.hypot(a.x - p.x, a.y - 80 - p.y) - Math.hypot(b.x - p.x, b.y - 80 - p.y))[0] ?? null; };
  // 立ち絵（町や転職の場面）
  function portrait(c, job, row = 'idle', i = 0) { const g = c.getContext('2d'), [r] = M.rows[row]; c.width = 100; c.height = 86; g.imageSmoothingEnabled = false; g.drawImage(hero[job], i * M.fw + M.ox - 42, r * M.fh + M.oy - 78, 100, 86, 0, 0, 100, 86); }
  const doorAt = p => WORLD.doors.find(([, X, Y]) => Math.abs(p.x - X - (X < 2500 ? 40 : 0)) < 330 && p.y < Y + 40 && p.y > Y - 640);
  function icon(c, kind) { const im = foe[kind]; c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); }
  return { draw, event, toWorld, pick, portrait, icon, doorAt, fit, setMark(m) { mark = m; }, map: () => mapImg, foeImg: k => foe[k], heroSheet: j => [hero[j], M], clear() { fx.length = nums.length = swings.length = 0; shake = freeze = 0; }, frozen: () => freeze > 0 };
}
