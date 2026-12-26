// 地続きの世界の形。場所の名前、木や岩のよけ方、道案内。画面には触らない
import { WORLD } from '../world.js';
export { WORLD };
const F = 1.5, C = 320, grid = new Map(), hyp = Math.hypot;
for (const o of WORLD.obst) { const [x, y, r] = o; for (let i = Math.floor((x - r - 60) / C); i <= Math.floor((x + r + 60) / C); i++) for (let j = Math.floor((y - r - 60) / C); j <= Math.floor((y + r + 60) / C); j++) { const k = i * 1000 + j; grid.has(k) ? grid.get(k).push(o) : grid.set(k, [o]); } }

export const zoneAt = (x, y) => hyp((x - 2600) / 1.28, (y - 1000) / .98) < 1180 ? 'iwaba' : hyp((x - 2560) / 1.2, y - 6100) < 760 ? 'machi' : y > 4250 ? 'michi' : x < 2560 ? 'mori' : 'tani';

// 木や岩に重なったら外へ出す。進んでいた向きへ、まわりこむように滑らせる
export function pushOut(p, r = 24, from = null) {
  const list = grid.get(Math.floor(p.x / C) * 1000 + Math.floor(p.y / C)); if (!list) return;
  for (const [x, y, R] of list) {
    let dx = p.x - x, dy = (p.y - y) * F, d = hyp(dx, dy); const q = R + r; if (d >= q) continue; if (d < 1) { dx = 1; dy = .3; d = hyp(dx, dy); }
    const nx = dx / d, ny = dy / d; p.x = x + nx * q; p.y = y + ny * q / F;
    if (from) { const mx = p.x - from.x, my = (p.y - from.y) * F, wx = from.vx ?? mx, wy = (from.vy ?? 0) * F, s = Math.sign(-ny * wx + nx * wy) || 1, v = hyp(wx, wy) * .75; p.x += -ny * s * v; p.y += nx * s * v / F; }
  }
}
const RV = WORLD.river;
export function inRiver(x, y) { for (let i = 1; i < RV.length; i++) { const [ax, ay] = RV[i - 1], [bx, by] = RV[i]; if (y < ay - 60 || y > by + 60) continue; const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); if (hyp(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < 128) return true; } return false; }

// 道の点と、つながり
const N = [[2690, 6170], [2540, 5800], [2650, 5480], [2450, 4950], [2600, 4500], [2560, 4250], [2250, 4080], [1950, 3900], [1500, 3700], [1250, 3250], [1500, 2800], [1980, 2480], [2420, 2330], [2900, 4100], [3250, 3900], [3560, 3560], [3500, 3050], [3200, 2700], [2850, 2450], [2560, 2100], [2600, 1850], [2560, 1500]];
const L = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [5, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 12], [12, 19], [19, 20], [20, 21]], d2 = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
export function route(a, b) {
  const A = [a.x, a.y], B = [b.x, b.y], direct = d2(A, B); if (direct < 950) return [{ x: b.x, y: b.y }];
  const n = N.length, cost = N.map(p => d2(A, p) * 1.25), prev = Array(n).fill(-1), left = new Set(N.keys());
  while (left.size) { let u = -1; for (const i of left) if (u < 0 || cost[i] < cost[u]) u = i; left.delete(u); for (const [i, j] of L) { const v = i === u ? j : j === u ? i : -1; if (v < 0) continue; const c = cost[u] + d2(N[u], N[v]); if (c < cost[v]) { cost[v] = c; prev[v] = u; } } }
  let e = 0; for (let i = 1; i < n; i++) if (cost[i] + d2(N[i], B) * 1.25 < cost[e] + d2(N[e], B) * 1.25) e = i;
  const out = [{ x: b.x, y: b.y }]; for (let u = e; u >= 0; u = prev[u]) out.unshift({ x: N[u][0], y: N[u][1] }); return out;
}
// いちばん近い群れの場所
export const den = (kind, at) => kind === 'nushi' ? { x: 2560, y: 1480 } : WORLD.packs.filter(p => p[0] === kind).map(p => ({ x: p[1], y: p[2] })).sort((p, q) => hyp(p.x - at.x, p.y - at.y) - hyp(q.x - at.x, q.y - at.y))[0];
export const campOf = id => { const c = WORLD.camps.find(c => c[0] === id) ?? WORLD.camps[0]; return { id: c[0], name: c[1], x: c[2] + (c[0] === 'machi' ? 0 : 20), y: c[3] + (c[0] === 'machi' ? 0 : 90) }; };
