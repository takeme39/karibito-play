// 狩り場の戦い。1/30秒ずつ進める。画面には触らず、起きたことを ev に積む
import { FOES, AREAS, JOBS, SKILLS } from '../data.js';
import { stats, loot, rank, chainOf, openChest, areaOpen } from './game.js'; import { WORLD, zoneAt, pushOut, inRiver, campOf } from './land.js';

export const DT = 1 / 30, W = 1300, H = 2640, BOX = { x0: 100, x1: 1200, y0: 900, y1: 1950 };
const CROWD = 2, REST = .07;                      // 同時にかみついてくる数の上限と、1頭倒すごとにもどる体力
const FLAT = 1.5, RUN = 290;                      // 縦は見下ろしなので、奥行きを1.5倍に数える
export const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * FLAT);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 予告の中に入っているか
export function inZone(z, p, pad = 0) {
  if (z.k === 'circle') return dist(z, p) < z.r + pad;
  const dx = p.x - z.x, dy = (p.y - z.y) * FLAT, c = Math.cos(z.ang), s = Math.sin(z.ang), u = dx * c + dy * s, v = -dx * s + dy * c;
  return u > -40 - pad && u < z.len + pad && Math.abs(v) < z.w / 2 + pad;
}

// areaId が 'world' なら地続きの世界。それ以外は、釣り合いを見るための1画面の狩り場
export function createField(g, areaId, rng, at = null) {
  const world = areaId === 'world', area = AREAS[areaId], s0 = stats(g), B = world ? { x0: WORLD.box[0], x1: WORLD.box[1], y0: WORLD.box[2], y1: WORLD.box[3] } : BOX;
  const inBox = (p, from) => { if (world) pushOut(p, 24, from); p.x = clamp(p.x, B.x0, B.x1); p.y = clamp(p.y, B.y0, B.y1); };
  const f = {
    world, area: world ? zoneAt(at.x, at.y) : areaId, t: 0, ev: [], foes: [], target: null, kind: null, over: null, potions: s0.potions, potionCd: 0,
    hero: { x: at?.x ?? 270, y: at?.y ?? 1700, dir: 1, hp: s0.hp, max: s0.hp, act: null, atkCd: 0, hayate: 0, safe: 0, stun: 0, next: 1, nextMul: 1, moving: false, fresh: null },
    cds: {}, stats: s0,
  };
  let ids = 0;
  const emit = (type, x = {}) => f.ev.push({ type, ...x });
  const spawn = (kind, far, home) => {
    const d = FOES[kind]; let p, n = 0;
    if (!home) do p = { x: rng.int(400, BOX.x1 - 30), y: rng.int(BOX.y0 + 40, BOX.y1 - 40) }; while (n++ < 20 && (dist(p, f.hero) < (far ? 400 : 300) || f.foes.some(o => dist(o, p) < 170)));
    if (d.boss) p = world ? { x: 2600, y: 900 } : { x: 850, y: 1330 };
    else if (home) { do { const w = 1 + n * .12; p = { x: home[1] + rng.int(-170, 170) * w, y: home[2] + rng.int(-110, 110) * w }; inBox(p); } while (n++ < 16 && dist(p, f.hero) < 280); }
    const foe = { id: ++ids, kind, ...p, hx: p.x, hy: p.y, dir: -1, hp: d.hp, max: d.hp, st: 'calm', t: rng.next() * 3, bite: 1 + rng.next(), heavy: d.heavy ? d.heavy[0] * (.45 + rng.next() * .4) : 0, soft: 0, softMul: 1, stop: 0, cast: null, home, born: f.t, hitAt: -9, wx: p.x, wy: p.y, moving: false, step: 0 };
    f.foes.push(foe); return foe;
  };
  const again = [];
  if (world) { for (const q of WORLD.packs) for (let i = 0; i < q[3]; i++) spawn(q[0], false, q); if (areaOpen(g, 'iwaba')) spawn('nushi'); }
  else for (let i = 0; i < area.count; i++) spawn(area.foes[i % area.foes.length]);

  const refresh = () => { const s = stats(g), h = f.hero; if (s.hp !== h.max) { h.hp += Math.max(0, s.hp - h.max); h.max = s.hp; h.hp = Math.min(h.hp, h.max); } f.stats = s; };
  const alive = foe => foe && foe.hp > 0;
  const near = (r, at = f.hero) => f.foes.filter(o => alive(o) && dist(o, at) < r + FOES[o.kind].size);

  function kill(foe) {
    foe.st = 'dead'; const was = chainOf(g).mul, got = loot(g, foe.kind, rng), c = chainOf(g); emit('kill', { foe, got }); if (c.mul > was) emit('chain', c);
    f.hero.hp = Math.min(f.hero.max, f.hero.hp + f.hero.max * REST);
    if (got.ups) { refresh(); f.hero.hp = f.hero.max; emit('up', { n: got.ups }); }
    f.foes = f.foes.filter(o => o !== foe); f.kind ??= foe.kind; // 襲ってきた別の獣を倒しても、狙いは変えない
    if (f.target === foe) f.target = null;
    if (!FOES[foe.kind].boss) again.push({ kind: foe.kind, home: foe.home, at: f.t + (world ? 8 : 3.5) }); else if (world) emit('win'); else f.over = 'win';
    if (world && foe.kind === 'ojika' && areaOpen(g, 'iwaba') && !f.foes.some(o => FOES[o.kind].boss) && !g.seen.boss) { g.seen.boss = 1; spawn('nushi'); emit('tracks'); }
  }
  // 当てる。mul は倍率、big は技かどうか
  function strike(foe, mul, o = {}) {
    if (!alive(foe)) return;
    const h = f.hero, s = f.stats; let m = mul * h.nextMul; h.nextMul = 1;
    if (h.fresh !== foe.id && !o.side) { h.fresh = foe.id; const r = rank(g, 'fumi'); if (r) { m *= r > 1 ? 2 : 1.6; o.first = true; } }
    const crit = rng.chance(s.crit); if (crit) m *= s.critDmg;
    const n = Math.max(1, Math.round(s.atk * m * (foe.soft > 0 ? foe.softMul : 1) * (.92 + rng.next() * .16)));
    foe.hp -= n; foe.hitAt = f.t; if (foe.st === 'calm') { foe.st = 'angry'; }
    if (s.leech) h.hp = Math.min(h.max, h.hp + h.max * s.leech * (o.leech ?? 1));
    emit('hit', { foe, n, crit, big: !!o.big, skill: o.skill, x: foe.x, y: foe.y });
    if (crit) { const r = rank(g, 'mikiri'); if (r > 1) { for (const k in f.cds) f.cds[k] -= .6; if (r > 2 && !o.bonus) later(.12, () => strike(foe, .5, { bonus: true, skill: 'mikiri' })); } }
    if (foe.hp <= 0) kill(foe);
  }
  const timers = []; const later = (s, fn) => timers.push({ at: f.t + s, fn });

  function hurt(n, foe, heavy) {
    const h = f.hero; if (h.safe > 0 || f.over) { if (h.safe > 0) { emit('dodge'); if (rank(g, 'tobi') > 2 && h.tobi) h.nextMul = 3; } return; }
    const r = rank(g, 'funbari'), d = Math.max(1, Math.round(n * (r > 1 ? .75 : r ? .85 : 1) * (.9 + rng.next() * .2)));
    h.hp -= d; emit('hurt', { n: d, heavy }); if (heavy && r > 2) h.nextMul = 2.5;
    const hold = (r && h.act?.skill) || (rank(g, 'hayate') > 2 && h.hayate > 0);
    if (heavy && !hold) { h.act = null; h.stun = .45; }
    if (h.hp <= 0) { h.hp = 0; f.over = 'ko'; f.broke = g.chain ?? 0; g.chain = 0; emit('ko'); }
    if (!f.target && !h.moving && foe) f.target = foe;
  }

  // --- 技 ---
  const act = (skill, dur, hits, o = {}) => { f.hero.act = { skill, t: 0, dur, hits, ...o }; };
  const USE = {
    kabuto(r, t) { act('kabuto', .5, [[.25, () => { const list = r > 2 ? near(190, t) : [t]; for (const o of list) { if (!alive(o)) continue; o.soft = 8; o.softMul = r > 1 ? 1.45 : 1.3; strike(o, 1.1, { big: true, skill: 'kabuto', side: o !== t }); } }]]); },
    hayate(r) { f.hero.hayate = f.hero.hayateMax = r > 1 ? 8 : 6; act('hayate', .3, []); },
    tobi(r) { const h = f.hero; h.safe = .55; h.tobi = true; act('tobi', .4, [], { vx: -h.dir * 620 }); },
    tame(r, t) { const c = r > 2 ? .45 : .9; act('tame', c + .4, [[c, () => { const m = r > 1 ? 5 : 4; if (r > 2) for (const o of near(170, t)) if (o !== t) strike(o, m * .5, { big: true, side: true, skill: 'tame' }); strike(t, m, { big: true, skill: 'tame' }); emit('boom', { x: t.x, y: t.y, r: 170 }); }]], { charge: c }); },
    nagi(r) { const spin = () => { emit('spin'); for (const o of near(150)) strike(o, r > 1 ? 2.8 : 2.2, { big: true, skill: 'nagi', side: true }); }; act('nagi', r > 2 ? .85 : .55, r > 2 ? [[.22, spin], [.55, spin]] : [[.22, spin]]); },
    jiware(r, t) { act('jiware', .65, [[.35, () => { const h = f.hero, a = Math.atan2((t.y - h.y) * FLAT, t.x - h.x); for (const da of r > 2 ? [-.45, 0, .45] : [0]) { const z = { k: 'line', x: h.x, y: h.y, ang: a + da, len: 380, w: 90 }; emit('crack', { z }); for (const o of [...f.foes]) if (!o.cracked && inZone(z, o, FOES[o.kind].size * .6)) { o.cracked = true; o.stop = (r > 1 ? 2.2 : 1.5) * (FOES[o.kind].boss ? .5 : 1); if (o.cast && !FOES[o.kind].boss) o.cast = null; strike(o, 2, { big: true, skill: 'jiware', side: true }); } } for (const o of f.foes) o.cracked = false; }]]); },
    renge(r, t) { const n = r > 2 ? 6 : 4, m = r > 1 ? 1.4 : 1.1; act('renge', .2 + n * .13, Array.from({ length: n }, (_, i) => [.1 + i * .13, () => strike(t, m, { big: i === n - 1, skill: 'renge', leech: .5 })])); },
    midare(r, t) { act('midare', 2, [], { hold: true, beat: .1, r, on: t }); },
    sure(r, t) { const go = () => { const h = f.hero, d = Math.sign(t.x - h.x) || h.dir; h.x = t.x + d * (FOES[t.kind].size + 70); h.y = t.y; inBox(h); h.dir = -d; h.safe = .4; emit('dash', { from: d }); strike(t, r > 1 ? 2.9 : 2.3, { big: true, skill: 'sure' }); }; act('sure', r > 2 ? .75 : .4, r > 2 ? [[.12, go], [.45, () => alive(t) && go()]] : [[.12, go]]); },
  };
  const REACH = { kabuto: 40, tame: 45, nagi: 60, jiware: 260, renge: 40, midare: 40, sure: 230 };
  f.ready = id => rank(g, id) > 0 && !(f.cds[id] > 0) && !f.over && !f.hero.act?.skill && f.hero.stun <= 0;
  // 相手が遠いときは、近づいてから自動で出す
  f.useSkill = id => {
    if (!f.ready(id)) return false; const h = f.hero;
    if (['hayate', 'tobi'].includes(id)) { fire(id, null); return true; }
    const t = alive(f.target) ? f.target : f.foes.filter(alive).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (!t) return false;
    f.target = t; f.want = { id, until: f.t + 2.5 }; tryWant(); return true;
  };
  function tryWant() { const w = f.want; if (!w) return; if (f.t > w.until || !f.ready(w.id)) { f.want = null; return; } const t = f.target; if (alive(t) && dist(t, f.hero) < JOBS[g.job].range + FOES[t.kind].size * .6 + REACH[w.id]) { f.want = null; fire(w.id, t); } }
  function fire(id, t) { const h = f.hero, r = rank(g, id); if (t) h.dir = Math.sign(t.x - h.x) || h.dir; f.cds[id] = (SKILLS[id].cd - (id === 'tobi' && r > 1 ? 2 : 0)) * (1 - f.stats.cdr); emit('skill', { id }); USE[id](r, t); }
  f.potion = () => { const h = f.hero; if (f.potions < 1 || f.potionCd > 0 || h.hp >= h.max || f.over) return false; f.potions--; f.potionCd = 5; const n = Math.round(h.max * .5); h.hp = Math.min(h.max, h.hp + n); emit('heal', { n }); return true; };
  f.aimAt = foe => { f.target = foe; f.kind = foe.kind; };

  function heroStep(input) {
    const h = f.hero, j = JOBS[g.job], s = f.stats, fast = h.hayate > 0 ? 2 : 1, free = world && !f.foes.some(o => o.st === 'angry' && dist(o, h) < 700), run = RUN * (rank(g, 'hayate') > 2 && fast > 1 ? 1.4 : 1) * (free ? 1.38 : 1) * (h.wet ? .78 : 1); h.moving = false;
    for (const k of ['hayate', 'safe', 'stun']) if (h[k] > 0) h[k] -= DT;
    if (h.safe <= 0) h.tobi = false;
    h.atkCd -= DT * s.speed * fast; if (f.potionCd > 0) f.potionCd -= DT; for (const k in f.cds) if (f.cds[k] > 0) f.cds[k] -= DT;
    if (h.stun > 0) return;
    if (h.act) {
      const a = h.act, was = a.t; a.t += DT * (a.skill ? 1 : s.speed * fast); if (a.vx) { h.x += a.vx * DT; inBox(h); }
      for (const [at, fn] of a.hits) if (was < at && a.t >= at) fn();
      if (a.hold) { const reach = alive(a.on) && dist(a.on, h) < j.range + FOES[a.on.kind].size + 90; a.beat -= DT; if (a.beat <= 0 && reach) { a.beat = .11; strike(a.on, a.r > 1 ? .55 : .43, { skill: 'midare', leech: .35 }); emit('slash'); } if (input.hold !== 'midare' || !reach || a.t >= a.dur) { if (a.r > 2 && reach) strike(a.on, 2.5, { big: true, skill: 'midare' }); h.act = null; } }
      if (h.act === a && a.t >= a.dur) h.act = null;
      if (h.act) { if ((!a.skill || a.hold) && input.move) h.act = null; else return; }
    }
    if (input.move) { const vx = input.move.x * run * DT, vy = input.move.y * run * DT / 1.25; h.x += vx; h.y += vy; if (Math.abs(input.move.x) > .15) h.dir = Math.sign(input.move.x); h.moving = true; inBox(h, { x: h.x - vx, y: h.y - vy, vx, vy }); f.want = null; return; }
    if (!alive(f.target)) { const by = (a, b) => dist(a, h) - dist(b, h); f.target = f.foes.filter(o => alive(o) && o.st === 'angry' && dist(o, h) < 260).sort(by)[0] ?? f.foes.filter(o => alive(o) && o.kind === f.kind && f.t - o.born > .3 && (!world || dist(o, h) < 1700)).sort(by)[0] ?? null; }
    tryWant(); if (h.act) return;
    const t = f.target; if (!t) return;
    const reach = j.range + FOES[t.kind].size * .6, d = dist(t, h), side = h.x < t.x ? -1 : 1;
    if (d > reach || Math.abs(t.y - h.y) > 34) {
      if (rank(g, 'fumi') > 2 && h.fresh !== t.id && d < 330 && d > reach + 40 && h.atkCd <= 0) { h.x = t.x + side * (reach - 12); h.y = t.y; inBox(h); emit('leap'); }
      else { const gx = t.x + side * (reach - 14), dx = gx - h.x, dy = t.y - h.y, l = Math.hypot(dx, dy) || 1, v = Math.min(run * DT, l); const ox = h.x, oy = h.y; h.x += dx / l * v; h.y += dy / l * v; h.moving = l > 3; if (Math.abs(dx) > 4) h.dir = Math.sign(dx); inBox(h, { x: ox, y: oy, vx: dx / l * v, vy: dy / l * v }); if (world && Math.hypot(h.x - ox, h.y - oy) < .6) { h.jam = (h.jam ?? 0) + DT; if (h.jam > .5 && dist(t, h) < reach + 60) h.moving = false; } else h.jam = 0; if (h.moving) return; }
    }
    h.dir = Math.sign(t.x - h.x) || h.dir;
    if (h.atkCd <= 0) { h.atkCd = j.gap; h.act = { skill: null, t: 0, dur: Math.min(j.gap * .9, j.hit + .22), n: (h.combo = (h.combo ?? 0) + 1), hits: [[j.hit, () => strike(t, j.mult)]] }; emit('swing', { n: h.combo }); }
  }

  const crowd = o => f.foes.filter(q => q !== o && q.st === 'angry').length;
  function foeStep(o) {
    const d = FOES[o.kind], h = f.hero, far = dist(o, h); o.moving = false; o.t += DT; if (o.soft > 0) o.soft -= DT;
    if (o.stop > 0) { o.stop -= DT; return; }
    if (o.cast) {
      const c = o.cast; c.t -= DT; if (c.t > 0) return;
      if (c.go) { o.x = c.go.x; o.y = c.go.y; inBox(o); }
      emit('slam', { z: c.z, foe: o }); if (inZone(c.z, h)) hurt(d.atk * d.heavy[1] * (c.mul ?? 1), o, true); o.cast = null; o.bite = Math.max(o.bite, 1); return;
    }
    if (o.st === 'calm') {
      if (d.angry && far < (d.boss && world ? 520 : 210) && f.t > 1.5 && crowd(o) < CROWD) { o.st = 'angry'; emit('notice', { foe: o }); }
      if (dist(o, { x: o.wx, y: o.wy }) < 8) { if (o.t > 2.5) { o.t = 0; o.wx = clamp(o.hx + rng.int(-90, 90), B.x0, B.x1); o.wy = clamp(o.hy + rng.int(-60, 60), B.y0, B.y1); } } else walk(o, o.wx, o.wy, d.speed * (world && dist(o, { x: o.hx, y: o.hy }) > 260 ? 1 : .4));
      return;
    }
    if (world && d.boss && far > 1150) { o.st = 'calm'; o.hp = o.max; o.wx = o.hx; o.wy = o.hy; o.cast = null; emit('leash', { foe: o }); return; }
    if (far > 620 && !d.boss) { o.wx = o.hx; o.wy = o.hy; o.st = 'calm'; o.hp = Math.min(o.max, o.hp + o.max * .3); return; }
    const reach = d.size + 84, rage = d.boss && o.hp < o.max * .5; o.bite -= DT * (rage ? 1.25 : 1); if (d.heavy) o.heavy -= DT * (rage ? 1.3 : 1);
    if (d.heavy && o.heavy <= 0 && far < 420 && !f.foes.some(q => q.cast)) { o.heavy = d.heavy[0]; o.dir = Math.sign(h.x - o.x) || o.dir; o.cast = d.boss ? bossCast(o) : { t: 1.05, full: 1.05, z: { k: 'circle', x: h.x, y: h.y, r: d.heavy[2] }, go: { x: h.x + (o.x < h.x ? -1 : 1) * (d.size + 20), y: h.y } }; emit('warn', { foe: o }); return; }
    if (far > reach) return walk(o, h.x + (Math.sign(o.x - h.x) || 1) * (reach - 10), h.y, d.speed);
    o.dir = Math.sign(h.x - o.x) || o.dir;
    if (o.bite <= 0 && f.foes.filter(q => q !== o && f.t - (q.lunge ?? -9) < .9).length >= CROWD) { o.bite = .3; return; }
    if (o.bite <= 0) { o.bite = d.bite; o.lunge = f.t; emit('bite', { foe: o }); if (rank(g, 'mikiri') && rng.chance(.34)) emit('miss'); else hurt(d.atk, o, false); }
  }
  function bossCast(o) {
    const h = f.hero, k = ['pound', 'leap', 'charge'][(o.step++) % 3], ang = Math.atan2((h.y - o.y) * FLAT, h.x - o.x);
    if (k === 'pound') return { t: 1.2, full: 1.2, mul: 1, z: { k: 'circle', x: o.x, y: o.y, r: 235 } };
    if (k === 'leap') return { t: 1.1, full: 1.1, mul: 1.1, z: { k: 'circle', x: h.x, y: h.y, r: 160 }, go: { x: h.x + (o.x < h.x ? -60 : 60), y: h.y } };
    const len = 620; return { t: 1.15, full: 1.15, mul: 1.25, z: { k: 'line', x: o.x, y: o.y, ang, len, w: 170 }, go: { x: o.x + Math.cos(ang) * len * .85, y: o.y + Math.sin(ang) * len * .85 / FLAT } };
  }
  function walk(o, x, y, v) { const dx = x - o.x, dy = y - o.y, l = Math.hypot(dx, dy); if (l < 3) return; const k = Math.min(v * DT, l), vx = dx / l * k, vy = dy / l * k, from = { x: o.x, y: o.y, vx, vy }; o.x += vx; o.y += vy; if (world) pushOut(o, 20, from); o.moving = true; if (Math.abs(dx) > 6) o.dir = Math.sign(dx); }

  f.step = (input = {}) => {
    if (f.over) return; f.t += DT; g.time += DT; heroStep(input);
    for (let i = timers.length; i--;) if (f.t >= timers[i].at) { const [x] = timers.splice(i, 1); x.fn(); }
    const near2 = world ? f.foes.filter(o => o.st === 'angry' || Math.abs(o.y - f.hero.y) < 1500 && Math.abs(o.x - f.hero.x) < 1300) : [...f.foes];
    for (const o of near2) if (!f.over && alive(o)) foeStep(o);
    for (const [i, a] of near2.entries()) for (const b of near2.slice(i + 1)) { const d = dist(a, b), m = (FOES[a.kind].size + FOES[b.kind].size) * .9; if (d < m && d > 0) { const k = (m - d) / d * .04; b.x += (b.x - a.x) * k; b.y += (b.y - a.y) * k; a.x -= (b.x - a.x) * k; a.y -= (b.y - a.y) * k; inBox(a); inBox(b); } }
    for (let i = again.length; i--;) if (f.t >= again[i].at) { const [x] = again.splice(i, 1); spawn(x.kind, true, x.home); }
    if (world && !f.over) visit();
    const h = f.hero; if (!near2.some(o => o.st === 'angry') && h.hp > 0) h.hp = Math.min(h.max, h.hp + h.max * .04 * DT);
  };
  // --- 世界の中の出来事: 場所が変わる、焚き火で休む、宝箱、家の戸口 ---
  let zoneT = 0; const at2 = {}, by = (x, y) => Math.hypot(x - f.hero.x, (y - f.hero.y) * 1.2), calm = () => !f.foes.some(o => o.st === 'angry' && dist(o, f.hero) < 600);
  f.rest = () => { const s = f.stats, h = f.hero; f.potions = s.potions; h.hp = h.max; if (areaOpen(g, 'iwaba') && !f.foes.some(o => FOES[o.kind].boss)) spawn('nushi'); };
  function visit() {
    const h = f.hero, z = zoneAt(h.x, h.y); h.wet = inRiver(h.x, h.y);
    if (z === f.area) zoneT = 0; else if ((zoneT += DT) > .4) { f.area = z; zoneT = 0; const first = !g.zones[z]; g.zones[z] = 1; emit('zone', { id: z, first }); }
    if (f.area === 'machi' && f.potions < f.stats.potions) f.potions = f.stats.potions;
    for (const [id,, x, y] of WORLD.camps) { const d = by(x, y); if (d < 190 && !at2[id] && calm()) { at2[id] = 1; const first = !g.camps[id]; g.camps[id] = 1; g.camp = id; f.rest(); emit('camp', { id, first }); } else if (d > 330) at2[id] = 0; }
    WORLD.chests.forEach(([, x, y], i) => { if (!g.chests[i] && by(x, y) < 125) { const got = openChest(g, i); emit('chest', { i, x, y, got }); } });
    for (const [id, x, y] of WORLD.doors) { const d = by(x, y); if (d < 78 && !at2[id]) { at2[id] = 1; emit('door', { id }); } else if (d > 150) at2[id] = 0; }
  }
  // 焚き火へ移る。倒れたあとも、ここから立ち上がる
  f.travel = id => { const c = campOf(id), h = f.hero; Object.assign(h, { x: c.x, y: c.y, act: null, stun: 0, safe: 0, hayate: 0, nextMul: 1, fresh: null }); f.over = null; f.target = f.want = null; f.kind = null; f.cds = {}; f.potionCd = 0; f.area = zoneAt(c.x, c.y); refresh(); for (const o of f.foes) { if (o.st === 'angry') { o.st = 'calm'; o.x = o.wx = o.hx; o.y = o.wy = o.hy; } o.cast = null; o.hp = o.max; } at2[id] = 1; g.camp = id; g.camps[id] = 1; f.rest(); };
  f.visit = visit; f.refresh = refresh; f.spawn = spawn;
  return f;
}
