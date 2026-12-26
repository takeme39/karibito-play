// 成長と持ち物。画面には触らない。g を書き換えて、起きたことを返す
import { FOES, MATS, AREAS, STONES, JOBS, WEAPONS, TEMPER, SKILLS, CHESTS, skillsOf, MAX_SLOTS, MAX_RANK, JOB_LEVEL, MAX_PLUS } from '../data.js';

export const expNext = lv => Math.round(16 * lv ** 1.72);

export function newGame(seed = 1) {
  return {
    seed, job: 'minarai', lv: 1, exp: 0, coin: 0, points: 1, ranks: {}, slots: [],
    weapons: { tanken: { plus: 0, stones: [] } }, hand: 'tanken', aim: null,
    mats: {}, stones: {}, kills: {}, miss: {}, seen: {}, done: false, lost: 0, time: 0, chain: 0, camp: 'machi', camps: { machi: 1 }, zones: { machi: 1 }, chests: {},
  };
}

// 前の版の記録に、世界のぶんを足す。行ったことのある狩り場は、地図に出しておく
export function settle(g) {
  g.camp ??= 'machi'; g.camps ??= { machi: 1 }; g.chests ??= {};
  if (!g.zones) { g.zones = { machi: 1 }; for (const k in g.kills) g.zones[FOES[k].area] = 1; for (const z in g.zones) g.camps[z === 'michi' ? 'machi' : z] = 1; }
  return g;
}
export function openChest(g, i) { const c = CHESTS[i]; g.chests[i] = 1; g.coin += c.coin ?? 0; for (const m in c.mats ?? {}) add(g.mats, m, c.mats[m]); if (c.stone) { add(g.stones, c.stone); g.seen[c.stone] = 1; } return c; }

export const slotCount = g => g.job === 'minarai' ? 2 : g.lv < 7 ? 3 : MAX_SLOTS;
export const holes = plus => (plus >= 3 ? 1 : 0) + (plus >= 6 ? 1 : 0);
export const weaponAtk = (id, plus) => WEAPONS[id].atk * (1 + .07 * plus);
export const rank = (g, id) => skillsOf(g.job).includes(id) ? g.ranks[id] ?? 0 : 0;

export function stats(g) {
  const j = JOBS[g.job], w = g.weapons[g.hand], sum = k => w.stones.reduce((n, s) => n + (STONES[s]?.[k] ?? 0), 0);
  return {
    atk: (weaponAtk(g.hand, w.plus) + g.lv * .8) * (1 + sum('dmg')),
    hp: Math.round((52 + g.lv * 12) * (j.hp ?? 1) * (1 + sum('hp'))),
    crit: j.crit + sum('crit') + (rank(g, 'mikiri') ? .08 : 0), critDmg: 1.7 + sum('critDmg'),
    speed: 1 + sum('speed'), cdr: sum('cdr'), leech: sum('leech'), potions: g.lv < 6 ? 3 : 4,
  };
}

export function gainExp(g, n) {
  let ups = 0;
  for (g.exp += n; g.exp >= expNext(g.lv); ups++) { g.exp -= expNext(g.lv); g.lv++; g.points++; }
  return ups;
}

// 倒れずに続けて狩ると、レアが出やすくなる。倒れると0にもどる
export const CHAIN = [[50, 3], [25, 2], [10, 1.5]];
export const chainOf = g => { const n = g.chain ?? 0; return { n, mul: CHAIN.find(([k]) => n >= k)?.[1] ?? 1, next: [...CHAIN].reverse().find(([k]) => n < k)?.[0] ?? null }; };

// 倒したときの落とし物。はずれが続いたら必ず出る
export function loot(g, kind, rng) {
  const f = FOES[kind], out = { coin: f.coin, exp: f.exp, mat: null, stone: null, core: false }, m = g.miss[kind] ??= { mat: 0, stone: 0, core: 0 };
  g.kills[kind] = (g.kills[kind] ?? 0) + 1; g.coin += f.coin; g.chain = (g.chain ?? 0) + 1; const lucky = f.boss ? 1 : chainOf(g).mul;
  if (f.boss || rng.chance(.5) || m.mat >= 2) { out.mat = f.mat; m.mat = 0; add(g.mats, f.mat); } else m.mat++;
  // ヌシ: 牙は必ず。石は初回は必ず、あとは4回に1回（5回目までに必ず）。まぼろしの鉄は7回に1回ほど（10回目までに必ず）
  const first = g.kills[kind] === 1, [ps, ns, pc, nc] = f.boss ? [first ? 1 : .25, 4, .15, 9] : [.05 * lucky, 24, .01 * lucky, 119];
  if (m.stone >= ns || rng.chance(ps)) { out.stone = f.stone; m.stone = 0; add(g.stones, f.stone); } else m.stone++;
  if (m.core >= nc || rng.chance(pc)) { out.core = true; m.core = 0; add(g.mats, 'kaku'); } else m.core++;
  out.ups = gainExp(g, f.exp);
  if (f.boss) g.done = true;
  return out;
}
const add = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };

export const areaOpen = (g, id) => id === 'michi' || (id === 'mori' && g.job !== 'minarai') || (id === 'tani' && madeAny(g)) || (id === 'iwaba' && (g.kills.ojika ?? 0) >= 3);
const madeAny = g => Object.keys(g.weapons).some(w => WEAPONS[w].tier >= 1);

// --- スキル ---
export function learn(g, id) {
  if (!skillsOf(g.job).includes(id) || g.points < 1 || (g.ranks[id] ?? 0) >= MAX_RANK) return false;
  g.points--; g.ranks[id] = (g.ranks[id] ?? 0) + 1;
  if (g.ranks[id] === 1 && !SKILLS[id].auto && g.slots.length < slotCount(g)) g.slots.push(id);
  return true;
}
// 入れると外すを1つのボタンで
export function toggleSlot(g, id) {
  if (!rank(g, id) || SKILLS[id].auto) return false;
  if (g.slots.includes(id)) g.slots = g.slots.filter(s => s !== id); else if (g.slots.length < slotCount(g)) g.slots.push(id); else return false;
  return true;
}
export function respec(g, only = () => true) {
  for (const id of Object.keys(g.ranks)) if (only(id)) { g.points += g.ranks[id]; delete g.ranks[id]; g.slots = g.slots.filter(s => s !== id); }
}

// --- 転職。専用の技に振った点だけ戻る ---
export const canChange = (g, job) => g.lv >= JOB_LEVEL && job !== 'minarai' && job !== g.job;
export function changeJob(g, job) {
  if (!canChange(g, job)) return false;
  respec(g, id => SKILLS[id].job);
  g.job = job; const base = job === 'kenshi' ? 'ken0' : 'sou0'; g.weapons[base] ??= { plus: 0, stones: [] };
  g.hand = mine(g).sort((a, b) => weaponAtk(b, g.weapons[b].plus) - weaponAtk(a, g.weapons[a].plus))[0];
  g.aim = nextWeapon(g); g.slots = g.slots.slice(0, slotCount(g));
  return true;
}
export const mine = g => Object.keys(g.weapons).filter(w => WEAPONS[w].job === g.job);
export const nextWeapon = g => Object.keys(WEAPONS).find(w => WEAPONS[w].job === g.job && WEAPONS[w].cost && !WEAPONS[w].special && !g.weapons[w]) ?? null;

// --- 工房 ---
export const lacks = (g, id) => Object.entries(WEAPONS[id].cost ?? {}).map(([m, n]) => ({ mat: m, have: g.mats[m] ?? 0, need: n })).filter(x => x.have < x.need);
export const canCraft = (g, id) => !!WEAPONS[id].cost && WEAPONS[id].job === g.job && !g.weapons[id] && !lacks(g, id).length && g.coin >= WEAPONS[id].coin;
export function craft(g, id) {
  if (!canCraft(g, id)) return false;
  for (const [m, n] of Object.entries(WEAPONS[id].cost)) g.mats[m] -= n;
  g.coin -= WEAPONS[id].coin; g.weapons[id] = { plus: 0, stones: [] }; g.hand = id; g.aim = nextWeapon(g);
  return true;
}
// 次の +1 に要る物。借りものの武器と短剣は鍛えられない
export function temperCost(g, id) {
  const w = WEAPONS[id], p = g.weapons[id]?.plus ?? 0; if (!w.tier || p >= MAX_PLUS) return null;
  return { mat: TEMPER[w.tier][w.job === 'kenshi' ? 'ken' : 'sou'], n: p < 3 ? 1 : p < 6 ? 2 : 3, coin: Math.round([0, 12, 30, 45][w.tier] * (1 + p * .5)) };
}
export const canTemper = (g, id) => { const c = temperCost(g, id); return !!c && (g.mats[c.mat] ?? 0) >= c.n && g.coin >= c.coin; };
// 作りたい武器の素材には手をつけない分だけ、まとめて鍛える
export function temper(g, id, times = 1) {
  let n = 0;
  for (; n < times && canTemper(g, id); n++) { const c = temperCost(g, id); g.mats[c.mat] -= c.n; g.coin -= c.coin; g.weapons[id].plus++; }
  return n;
}
export function setStone(g, id, hole, stone) {
  const w = g.weapons[id]; if (!w || hole >= holes(w.plus) || (stone && !(g.stones[stone] > 0))) return false;
  const old = w.stones[hole]; if (old) add(g.stones, old);
  w.stones[hole] = stone || null; if (stone) g.stones[stone]--;
  return true;
}

// まぼろしの鉄を手に入れたら、まぼろしの武器を次の目標にする（2本目を作ったあと）
const special = g => g.mats.kaku > 0 && !nextWeapon(g) ? Object.keys(WEAPONS).find(w => WEAPONS[w].job === g.job && WEAPONS[w].special && !g.weapons[w]) ?? null : null;

export const aimOf = g => g.aim && !g.weapons[g.aim] && WEAPONS[g.aim].job === g.job ? g.aim : special(g);

// --- 次にやること。いつも1つだけ返す ---
const hunt = (g, kind, why, extra = '') => ({ title: why, text: `${AREAS[FOES[kind].area].name}で${FOES[kind].name}を狩る${extra}`, area: FOES[kind].area, kind });
const from = mat => Object.keys(FOES).find(k => FOES[k].mat === mat);
export function goal(g) {
  if (g.points > 0 && Object.keys(g.ranks).length === 0) return { title: '技を1つ覚える', text: '町の師匠のところへ', town: 'skill' };
  if (g.job === 'minarai') return g.lv >= JOB_LEVEL ? { title: '転職する', text: '町の師匠のところへ', town: 'job' } : hunt(g, g.lv < 3 ? 'usagi' : 'kitsune', `レベル${JOB_LEVEL}で転職`);
  const aim = aimOf(g), up = temperCost(g, g.hand);
  // 1本目の武器は、谷へ行く前に +3 まで鍛える（+3で石の穴があく）
  if (up && WEAPONS[g.hand].tier === 1 && g.weapons[g.hand].plus < 3) return canTemper(g, g.hand) ? { title: `武器を+${g.weapons[g.hand].plus + 1}に鍛える`, text: '町の工房へ', town: 'forge' } : (g.mats[up.mat] ?? 0) < up.n ? hunt(g, from(up.mat), '武器を+3まで鍛える', `（${MATS[up.mat]} ${g.mats[up.mat] ?? 0}/${up.n}）`) : { ...hunt(g, 'shishi', '武器を+3まで鍛える'), text: `お金をためる（${g.coin}/${up.coin}）` };
  if (aim) {
    if (canCraft(g, aim)) return { title: `${WEAPONS[aim].name}を作る`, text: '町の工房へ', town: 'forge' };
    const l = lacks(g, aim).filter(x => x.mat === 'kaku' || areaOpen(g, FOES[from(x.mat)].area)); const m = l.at(-1) ?? null;
    if (m?.mat === 'kaku') return { title: `${WEAPONS[aim].name}を作る`, text: 'どの敵も、まれに まぼろしの鉄 を落とす' };
    if (m) return hunt(g, from(m.mat), `${WEAPONS[aim].name}を作る`, `（${MATS[m.mat]} ${m.have}/${m.need}）`);
    return { ...hunt(g, areaOpen(g, 'tani') ? 'ookami' : 'shishi', `${WEAPONS[aim].name}を作る`), text: `お金をためる（${g.coin}/${WEAPONS[aim].coin}）` };
  }
  if (g.done) return { title: '山のヌシを倒した！', text: 'ヌシは、レアな石と まぼろしの鉄 を落としやすい' };
  const plus = g.weapons[g.hand].plus;
  const want = Math.min(MAX_PLUS, 3 + 2 * g.lost); // ヌシに負けたら、鍛えてから行く道を示す
  if (plus < want && temperCost(g, g.hand)) { const c = temperCost(g, g.hand); return canTemper(g, g.hand) ? { title: `武器を+${plus + 1}に鍛える`, text: '町の工房へ', town: 'forge' } : hunt(g, from(c.mat), `武器を+${want}まで鍛える`, `（${MATS[c.mat]} ${g.mats[c.mat] ?? 0}/${c.n}）`); }
  if (!areaOpen(g, 'iwaba')) return hunt(g, 'ojika', 'ヌシの足あとを探す', `（${g.kills.ojika ?? 0}/3）`);
  return hunt(g, 'nushi', '山のヌシにいどむ');
}
