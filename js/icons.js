// 武器・素材・石・技の小さな絵。全部プログラムで描くドット絵
const memo = new Map(), OUT = '#2a1f2e', { sin, cos, PI, abs, hypot, max, min, floor, round, sign } = Math;
function make(w, h, draw, out = OUT) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  const dot = (x, y, f) => { if (f) { g.fillStyle = f; g.fillRect(round(x), round(y), 1, 1); } }, fill = fn => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(x, y, fn(x + .5, y + .5)); };
  const disc = (X, Y, r, f, ky = 1) => fill((x, y) => hypot(x - X, (y - Y) / ky) < r ? f : null);
  const line = (x0, y0, x1, y1, a, f, b = a) => fill((x, y) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / l)); return hypot(x - x0 - t * dx, y - y0 - t * dy) < (a + (b - a) * t) / 2 ? f : null; });
  const slash = (x0, y0, x1, y1, w0, f) => fill((x, y) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = ((x - x0) * dx + (y - y0) * dy) / l; return t > 0 && t < 1 && hypot(x - x0 - t * dx, y - y0 - t * dy) < w0 / 2 * sin(t * PI) ** .7 ? f : null; });
  const arc = (X, Y, r, a0, a1, w0, f, ky = 1) => fill((x, y) => { let a = Math.atan2((y - Y) / ky, x - X); while (a < a0) a += 2 * PI; if (a > a1) return null; const t = (a - a0) / (a1 - a0); return abs(hypot(x - X, (y - Y) / ky) - r) < w0 / 2 * (.25 + .75 * sin(t * PI) ** .6) ? f : null; });
  const poly = (P, f) => fill((x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k ? f : null; });
  draw({ dot, fill, disc, line, slash, arc, poly });
  if (out) { const d = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0; g.fillStyle = out; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1); }
  return c;
}

// --- 武器。ななめの軸にそって、幅と色を決める ---
const STEEL = ['#f4f8fa', '#b9c6d0', '#7d8c9c', '#56657a'], BONE = ['#fffaf0', '#ecdcb8', '#c4a878', '#927248'], HORN = ['#ffe9b8', '#d99c4e', '#9c5f2c', '#6a3a20'], DAWN = ['#fffbe0', '#ffc65a', '#e8562e', '#9c2432'], FUR = ['#eafff6', '#8fd8c4', '#3f8f8a', '#2a5e68'], DUSK = ['#f6e8ff', '#b48af0', '#6644b8', '#382a78'], IRON = ['#d8dcd8', '#a0a8a4', '#707a78', '#4c5656'];
const SHAPE = {
  tanken: { L: 26, w: 5, c: STEEL, guard: ['#d8b060', 5], grip: '#7a4a2c' },
  ken0: { L: 41, w: 7, c: IRON, guard: ['#8a8f8c', 8], grip: '#5f4632' },
  ken1: { L: 43, w: 9, c: BONE, guard: ['#7a5638', 9], grip: '#a03c2c', saw: 1 },
  ken2: { L: 46, w: 11, c: HORN, guard: ['#5a3a26', 11], grip: '#3f6a4c', saw: 2, gem: '#6fe0a0', horn: 1 },
  ken3: { L: 49, w: 11, c: DAWN, guard: ['#ffd76a', 12], grip: '#6a2036', gem: '#fff2a0', core: 1, glow: '#ffb84a' },
  sou0: { L: 27, w: 5, c: IRON, guard: ['#8a8f8c', 5], grip: '#5f4632', two: 1 },
  sou1: { L: 29, w: 6, c: BONE, guard: ['#7a5638', 5], grip: '#4a5a80', two: 1, bend: -.007 },
  sou2: { L: 31, w: 7, c: FUR, guard: ['#d8c8a0', 7], grip: '#8a5a34', two: 1, bend: -.007, fur: 1 },
  sou3: { L: 34, w: 7, c: DUSK, guard: ['#ffd76a', 7], grip: '#2a2050', two: 1, bend: -.008, gem: '#ff9af0', core: 1, glow: '#a070ff' },
};
export function weapon(id) {
  if (memo.has(id)) return memo.get(id); const o = SHAPE[id], N = 50;
  const c = make(N, N, ({ fill, disc }) => {
    const one = (m) => fill((X, Y) => {
      const x = m ? N - X : X, L0 = o.two ? 8 : 5, dx = x - L0, dy = N - L0 - Y, u = (dx + dy) / 1.4142, v0 = (dx - dy) / 1.4142, B = o.two ? 8 : 12, b = u - B, v = v0 - (o.bend ? o.bend * b * b : 0);
      if (u < -1 || b > o.L) return null;
      if (abs(u) < 2.4 && abs(v0) < 2.4) return o.guard[0]; // 柄の先
      if (b < -1) { if (o.fur && b > -5 && abs(v0) < 3.4) return (floor(u * 1.3) + floor(v0)) % 2 ? '#fff4dc' : '#cbb58c'; return abs(v0) < 1.7 ? (floor(u) % 3 ? o.grip : OUT) : null; }
      if (b < 1.6) { const e = o.guard[1], s = o.horn ? abs(v0) * .35 : 0; return abs(v0) < e ? (o.gem && abs(v0) < 1.8 ? o.gem : abs(v0) > e - 1.4 ? OUT : v0 < 0 ? '#fff3cf' : o.guard[0]) : null; }
      if (o.horn && b < 9 && abs(abs(v0) - 4 - b * .62) < 1.5) return v0 < 0 ? '#ffe9b8' : '#b8763a';
      let w = o.w / 2 * (b > o.L * .74 ? max(0, (o.L - b) / (o.L * .26)) ** .75 : 1); if (o.saw && v > 0) w += (o.saw * 1.3) * (1 - ((b % 6) / 6)); if (abs(v) > w) return null;
      const q = v / w; if (o.core && abs(v) < 1 && b < o.L * .72) return '#fff'; return q < -.45 ? o.c[0] : q < .1 ? o.c[1] : q < .62 ? o.c[2] : o.c[3];
    });
    one(false); if (o.two) one(true); void disc;
  }); c.glow = o.glow ?? null; memo.set(id, c); return c;
}

// --- 素材 24×24 ---
const MAT = {
  ke: a => { for (const [x, y, r] of [[8, 14, 5], [15, 14, 5.4], [12, 10, 5.4], [6, 11, 3], [18, 10, 3]]) a.disc(x, y, r, '#c9a074'); for (const [x, y, r] of [[8, 13, 3.6], [14, 12, 4], [11, 9, 3.6]]) a.disc(x, y, r, '#ecd2a8'); for (const [x, y] of [[8, 11], [13, 9], [15, 12]]) a.disc(x, y, 1.5, '#fff6e2'); },
  shippo: a => { a.arc(15, 14, 7, 2.0, 5.3, 8, '#e08a3a'); a.arc(14.4, 13.4, 7, 2.4, 5, 4, '#f7b45e'); a.disc(18, 6.5, 3.4, '#fff4dc'); a.disc(12, 20, 2, '#a85a24'); },
  kiba: a => { a.arc(6, 5, 13, .1, 1.9, 7, '#d8c094'); a.arc(5.4, 4.4, 13, .3, 1.8, 3.4, '#fffaf0'); a.line(3, 17, 8, 21, 4, '#8a6a48'); },
  tsume: a => { for (let i = 0; i < 3; i++) { a.arc(-3 + i * 6, 6, 9, .05, 1.35, 4.4, '#8792a8'); a.arc(-3.6 + i * 6, 5.6, 9, .1, 1.2, 2, '#e8eef8'); } a.line(3, 17, 18, 17, 0.1, null); },
  kawa: a => { a.poly([[4, 3], [8, 5], [16, 5], [20, 3], [22, 7], [19, 10], [19, 15], [22, 20], [18, 22], [14, 20], [10, 20], [6, 22], [2, 20], [5, 15], [5, 10], [2, 7]], '#7d879c'); a.poly([[8, 7], [16, 7], [16, 17], [12, 19], [8, 17]], '#c2cad8'); a.disc(12, 11, 2.6, '#eef2f8'); },
  tsuno: a => { a.line(6, 22, 11, 12, 4, '#4f9cc8', 3); a.line(11, 12, 9, 3, 3, '#7fd0ee', 1.4); a.line(11, 13, 19, 6, 3, '#7fd0ee', 1.4); a.line(15, 9, 20, 13, 2.6, '#4f9cc8', 1.2); a.line(10, 7, 4, 6, 2.4, '#7fd0ee', 1); a.line(6, 20, 10, 12, 1.4, '#e4faff', 1); a.line(15, 9.4, 18, 7, 1.2, '#e4faff'); },
  nushi: a => { a.arc(3, 3, 16, .05, 1.6, 9, '#b98a4a'); a.arc(2, 2.4, 16, .15, 1.5, 5, '#ffe9b0'); a.line(4, 18, 9, 21, 5, '#6a3f28'); a.line(6, 17, 11, 20, 1.6, '#ffc65a'); },
  kaku: a => { a.poly([[12, 1], [18, 8], [16, 19], [8, 19], [6, 8]], '#e0a52c'); a.poly([[12, 1], [15, 8], [12, 19], [8, 19], [6, 8]], '#ffe28a'); a.poly([[12, 1], [12, 14], [9, 9]], '#fffbe6'); a.poly([[17, 12], [22, 16], [19, 22], [14, 21]], '#c4851c'); a.poly([[5, 13], [8, 18], [6, 22], [2, 19]], '#ffd05a'); },
};
export const mat = id => get('m-' + id, () => make(24, 24, MAT[id]));
const GEM = { haya: ['#e6ffd0', '#8fe06a', '#3f9c46'], suru: ['#fff0f0', '#ff8a8a', '#c03a4a'], omo: ['#ffe8c8', '#e0954a', '#8f4f2a'], kage: ['#e8e0ff', '#9a86e0', '#4a3a98'], chi: ['#ffd8dc', '#e8405a', '#8a1a34'], inochi: ['#eafff2', '#5fe0b0', '#1f8f78'], nushi: ['#fffbe0', '#ffc83a', '#b0721a'] };
export const stone = id => get('s-' + id, () => { const [a0, b, c] = GEM[id]; return make(20, 20, a => { a.poly([[6, 2], [14, 2], [18.5, 8], [10, 18.5], [1.5, 8]], b); a.poly([[14, 2], [18.5, 8], [10, 18.5], [13, 8]], c); a.poly([[6, 2], [10, 2], [7, 8], [1.5, 8]], a0); a.poly([[7, 8], [13, 8], [10, 17]], b); a.line(5, 5, 7, 4, 1.4, '#fff'); }); });
export const coin = () => get('coin', () => make(20, 20, a => { a.disc(10, 10, 8, '#d8942a'); a.disc(9.5, 9.5, 6.6, '#ffd35e'); a.disc(9, 9, 4, '#f0b03a'); a.line(9, 6, 9, 12, 2, '#fff0b0'); }));

// --- 技 28×28 ---
const W = '#fff', S1 = '#ffe9a8', S2 = '#ffb45a', T1 = '#bdf0ff', T2 = '#62b8e0';
const SKILL = {
  kabuto: a => { a.arc(14, 18, 9, PI, 2 * PI, 6, '#c9ced6'); a.poly([[5, 17], [23, 17], [23, 21], [5, 21]], '#8b94a4'); a.poly([[14, 6], [11, 13], [15, 15], [12, 22], [18, 13], [15, 12], [17, 6]], '#3a1a1a'); a.slash(21, 0, 13, 12, 5, W); },
  hayate: a => { for (const [y, r, x] of [[9, 5, 16], [16, 4, 20], [22, 3, 13]]) { a.line(2, y + r * .6, x, y + r * .6, 2.6, T1); a.arc(x, y - r * .2, r * .8, -2.8, 1.6, 3, W); } },
  tobi: a => { a.arc(15, 18, 10, PI * 1.05, PI * 1.95, 4.6, T1); a.poly([[1, 13], [10, 15], [4, 23]], W); for (const x of [18, 22]) a.line(x, 23, x + 3, 23, 2, T2); },
  fumi: a => { for (const [x, f] of [[3, S2], [10, S1], [17, W]]) a.poly([[x, 5], [x + 4, 5], [x + 10, 14], [x + 4, 23], [x, 23], [x + 5, 14]], f); },
  tame: a => { for (let i = 0; i < 8; i++) { const q = i * PI / 4; a.slash(14 + cos(q) * 5, 14 + sin(q) * 5, 14 + cos(q) * 13.5, 14 + sin(q) * 13.5, 4.4, i % 2 ? S2 : S1); } a.disc(14, 14, 5.6, '#ff7a3a'); a.disc(13.4, 13.4, 3.4, W); },
  nagi: a => { a.arc(14, 14, 9.6, .3, 5.6, 6, S2, .8); a.arc(14, 14, 10.4, .8, 5.5, 3, W, .8); a.disc(14, 14, 2.6, S1); },
  jiware: a => { a.poly([[2, 23], [6, 13], [9, 20], [13, 6], [17, 19], [21, 11], [26, 23]], '#b98a5a'); a.poly([[13, 6], [17, 19], [14, 22], [12, 14]], '#7a5636'); a.poly([[6, 13], [9, 20], [7, 22]], '#7a5636'); a.line(2, 24, 26, 24, 3, '#5a3c28'); a.line(8, 24, 13, 22, 1.4, S1); a.line(15, 24, 21, 23, 1.4, S1); },
  funbari: a => { a.poly([[14, 2], [24, 6], [23, 16], [14, 26], [5, 16], [4, 6]], '#c9ced6'); a.poly([[14, 5], [21, 8], [20, 15], [14, 22]], '#8b6a5a'); a.poly([[14, 5], [7, 8], [8, 15], [14, 22]], '#c06a5a'); a.line(14, 8, 14, 18, 2, S1); a.line(10, 12, 18, 12, 2, S1); },
  renge: a => { for (let i = 0; i < 4; i++) a.slash(3 + i * 4, 22 + (i % 2) * 3, 11 + i * 5, 2 + (i % 2) * 3, 4.6, i % 2 ? S1 : W); },
  midare: a => { a.slash(2, 6, 26, 20, 4, S1); a.slash(25, 5, 3, 23, 4, W); a.slash(13, 1, 16, 27, 3.6, S2); a.slash(2, 15, 26, 11, 3.4, W); },
  sure: a => { a.disc(19, 14, 6, '#4a6a7a'); a.disc(19, 14, 3.6, '#2f4656'); a.slash(1, 19, 27, 8, 5, W); a.line(2, 8, 11, 8, 1.6, T1); a.line(1, 13, 8, 13, 1.6, T1); },
  mikiri: a => { a.poly([[2, 14], [8, 7], [14, 5], [20, 7], [26, 14], [20, 21], [14, 23], [8, 21]], W); a.disc(14, 14, 6, T2); a.disc(14, 14, 3, '#1c2c48'); a.disc(12.4, 12.2, 1.5, W); },
};
export const skill = id => get('k-' + id, () => make(28, 28, SKILL[id]));
export const potion = () => get('potion', () => make(26, 26, a => { a.disc(13, 17, 8, '#e8f6ff'); a.disc(13, 17.5, 6.6, '#5fc85a'); a.disc(11, 15, 2.4, '#c8ffb0'); a.poly([[10, 4], [16, 4], [16, 11], [10, 11]], '#e8f6ff'); a.poly([[9, 1], [17, 1], [17, 5], [9, 5]], '#b0713a'); }));
export const hammer = () => get('hammer', () => make(30, 30, a => { a.line(4, 27, 19, 11, 3.6, '#8a5a34'); a.line(5, 25, 18, 11, 1.2, '#c08a54'); a.poly([[11, 5], [18, 0.5], [28, 12], [22, 18]], '#7d8794'); a.poly([[11, 5], [18, 0.5], [21, 4], [14, 9]], '#c3ccd4'); }));
function get(k, f) { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); }
// 画面に置く分は写しを返す（同じ絵を何か所にも出せるように）
export function pic(src, size, cls = 'px') { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.className = cls; c.style.width = c.style.height = size + 'px'; return c; }
