import * as G from './core/game.js'; import { createField, DT, dist } from './core/field.js'; import { makeRng } from './core/rng.js'; import { route, den, campOf, WORLD } from './core/land.js'; import { FOES, AREAS, PLACES, CHESTS, MATS, STONES, SKILLS, JOBS } from './data.js';
import { createView } from './render.js'; import { createUi, el } from './ui.js'; import { pic, skill as skillPic, potion } from './icons.js'; import { createAudio } from './audio/synth.js'; import { createStore, localPlace, remotePlace } from './save/store.js'; import { importText } from './save/codec.js';
const $ = id => document.getElementById(id), audio = createAudio(), db = window.claude?.use ? window.claude.use('db').catch(() => null) : null;
const store = createStore({ local: localPlace({ getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) }), remote: db && remotePlace(db) });
const app = window.__kari = { g: null, f: null, settings: { sound: 'all' }, audio, store, paused: false, get inTown() { return app.f?.area === 'machi'; }, save, hunt, travel, changed, mark: () => mark, fighting: () => app.f.foes.some(o => o.st === 'angry' && FOES[o.kind].boss), setSound(m) { app.settings.sound = m; audio.mode(m); } };
let view, ui, rng, way = null, mark = null, song = '', markAt = 0, dest = null, stick = null, held = null, last = 0, acc = 0, saveAt = 0, lastGoal = '', toastEnd = 0, endAt = 0; const queue = [];
function save() { saveAt = performance.now(); store.save({ game: app.g, settings: app.settings }); }

// --- 上の1行と、下の札 ---
function changed() {
  const g = app.g, f = app.f, bossNear = f.area === 'iwaba' && !g.done && f.foes.some(o => FOES[o.kind].boss), q = bossNear ? { title: '山のヌシにいどむ', text: '赤い印の外へ、よけながら戦う' } : G.goal(g), key = q.title + q.text; $('goal').hidden = false; $('goal').children[0].textContent = q.title; $('goal').children[1].textContent = q.text;
  $('goal').classList.toggle('go', !!(q.town || (q.area && q.area !== f.area)));
  if (key !== lastGoal) { lastGoal = key; $('goal').classList.remove('new'); void $('goal').offsetWidth; $('goal').classList.add('new'); }
  // 次の目標が同じ狩り場の別の獣になったら、狙いもそちらへ移す（自分で別の獣を選んでいるときは変えない）
  if (q.kind && q.area === f.area) { if (app.goalKind && f.kind === app.goalKind && q.kind !== app.goalKind) { f.kind = q.kind; f.target = null; } app.goalKind = q.kind; }
  f.slots = g.slots; f.refresh(); const town = app.inTown, at = k => $('nav').querySelector(`[data-go=${k}]`); $('skills').hidden = town; $('shops').hidden = !town; const s = $('shops').children;
  s[0].classList.toggle('dot', q.town === 'forge'); s[1].classList.toggle('dot', q.town === 'job' || q.town === 'skill' || g.points > 0); at('skill').classList.toggle('dot', g.points > 0); at('town').classList.toggle('dot', !!q.town && !town); at('town').disabled = town; buildSkills(); point();
}
// 行き先の印。工房や師匠なら、その家。狩りなら、その獣の群れ
function point() {
  const q = G.goal(app.g), f = app.f; mark = null;
  if (q.town) { const id = q.town === 'forge' ? 'forge' : 'master', d = WORLD.doors.find(d => d[0] === id); mark = { x: d[1], y: d[2], far: true, door: id }; }
  else if (q.kind && !(f.kind === q.kind && f.target)) { const d = den(q.kind, f.hero), n = f.foes.some(o => o.kind === q.kind && dist(o, f.hero) < 620); if (!n) mark = { ...d, far: true }; }
  view.setMark(mark);
}
function setSong() { const f = app.f, b = f.foes.find(o => FOES[o.kind].boss), n = b?.st === 'angry' ? 'boss' : { machi: 'field', michi: 'andes', mori: 'jungle', tani: 'salar', iwaba: 'desert' }[f.area]; if (n !== song) { song = n; audio.music(n); } }
const btn = {};
function buildSkills() {
  const g = app.g, n = G.slotCount(g), key = g.slots.join() + n; if (btn.key === key) return; btn.key = key; btn.list = [];
  $('skills').replaceChildren(...[0, 1, 2, 3].map(i => { const id = g.slots[i]; if (!id) return el('button', { cls: 'sk empty', on: () => i < n && ui.skills() }, i < n ? '空き' : i === 2 ? '転職で' : 'Lv7で'); const b = el('button', { cls: 'sk', 'aria-label': SKILLS[id].name }, el('i'), el('span', {}, pic(skillPic(id), 40), el('small', {}, SKILLS[id].name)), el('em')); b.style.background = SKILLS[id].color; press(b, () => { if (app.f.useSkill(id)) { held = id; dest = null; } }, () => { if (held === id) held = null; }); btn.list.push({ id, b, cd: false }); return b; }),
    (() => { const b = btn.potion = el('button', { cls: 'sk', 'aria-label': '回復薬' }, el('i'), el('span', {}, pic(potion(), 38), el('small', {}, '回復薬', el('u'))), el('em')); b.style.background = '#4a7a3c'; press(b, () => { if (app.f.potion()) audio.sfx('heal'); }); return b; })());
}
function press(b, down, up = () => {}) { b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* 離れた指 */ } audio.unlock(); b.classList.add('press'); if (!app.paused && app.f && !app.f.over) down(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('press'); up(); }); }
function hud() {
  const g = app.g, f = app.f, h = f.hero, r = h.hp / h.max, set = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  set($('lv'), `Lv ${g.lv}`); set($('hpt'), `体力 ${Math.ceil(h.hp)}/${h.max}`); $('hp').style.width = r * 100 + '%'; $('hp').classList.toggle('low', r < .3); const nx = G.expNext(g.lv); set($('xpt'), `次のレベルまで ${nx - g.exp}`); $('xp').style.width = g.exp / nx * 100 + '%';
  for (const s of btn.list) { const c = Math.max(0, f.cds[s.id] ?? 0), full = SKILLS[s.id].cd * (1 - f.stats.cdr); s.b.children[0].style.transform = `scaleY(${Math.min(1, c / full)})`; set(s.b.children[2], c > 0 ? String(Math.ceil(c)) : ''); s.b.classList.toggle('wait', c > 0); if (s.cd && c <= 0) { s.b.classList.remove('ready'); void s.b.offsetWidth; s.b.classList.add('ready'); } s.cd = c > 0; }
  set(btn.potion.querySelector('u'), `×${f.potions}`); btn.potion.children[0].style.transform = `scaleY(${f.potions ? Math.max(0, f.potionCd / 5) : 1})`;
  // 効いている技と、残り秒数。帯が左へ縮んでいく
  const t = f.target, ch = G.chainOf(g), on = [h.hayate > 0 && ['はやて', h.hayate, h.hayateMax, SKILLS.hayate.color], t?.soft > 0 && ['かぶと割り', t.soft, 8, SKILLS.kabuto.color], t?.stop > 0 && ['敵の動きが止まる', t.stop, 2.2, SKILLS.jiware.color], h.nextMul > 1 && [`次の一撃 ${h.nextMul}倍`, 0, 0, '#b98a26'], way && ['自動で移動中', 0, 0, '#4d6a86'], ch.n >= 5 && [`連続${ch.n}頭${ch.mul > 1 ? ` ×${ch.mul}` : ''}`, 0, 0, ch.mul > 1 ? '#a8752c' : '#3b4a42']].filter(Boolean);
  while ($('buffs').children.length < on.length) $('buffs').append(el('div', { cls: 'buff' }, el('i'), el('span')));
  [...$('buffs').children].forEach((c, i) => { const v = on[i]; c.hidden = !v; if (!v) return; set(c.children[1], v[2] ? `${v[0]} ${Math.ceil(v[1])}秒` : v[0]); c.children[0].style.cssText = `background:${v[3]};transform:scaleX(${v[2] ? Math.min(1, v[1] / v[2]) : 1})`; c.classList.toggle('end', v[2] > 0 && v[1] < 1.5); });
  const b = f.foes.find(o => FOES[o.kind].boss && (o.st === 'angry' || dist(o, h) < 700)); $('boss').hidden = !b; if (b) { set($('boss').children[0], FOES[b.kind].name); $('boss').querySelector('b').style.width = b.hp / b.max * 100 + '%'; }
}
function toast(html, cls = '', ms = 1300) { queue.push({ html, cls, ms }); }
function runToast(now) { if (now < toastEnd) return; const q = queue.shift(), t = $('toast'); if (!q) { t.classList.remove('on'); return; } t.className = 'on ' + q.cls; t.replaceChildren(...q.html); toastEnd = now + q.ms; }

// --- 世界に入る、移る ---
function enter() {
  ui.close(); app.paused = false; rng = makeRng((app.g.seed = (app.g.seed * 16807 + 11) % 2147483647)); G.settle(app.g); app.f = createField(app.g, 'world', rng, campOf(app.g.camp)); app.goalKind = null; way = dest = stick = held = null; endAt = 0; queue.length = 0; btn.key = null; song = ''; view.clear(); $('deck').hidden = false; setSong(); changed(); toast([el('b', {}, PLACES[app.f.area].name)], '', 1100);
  if (!app.g.seen.walk) { app.g.seen.walk = 1; hint(['上の札を押すと、行き先まで自動で歩く', el('br'), '地面を押す・なぞると、自分で歩ける'], 7000); }
}
let hintT = 0; function hint(kids, ms) { clearTimeout(hintT); $('hint').hidden = false; $('hint').replaceChildren(...kids); hintT = setTimeout(() => { $('hint').hidden = true; }, ms); }
function travel(id) { ui.close(); app.paused = false; app.f.travel(id); way = dest = stick = held = null; endAt = 0; queue.length = 0; app.goalKind = null; $('rare').hidden = true; rareUntil = 0; view.clear(); setSong(); save(); changed(); toast([el('b', {}, campOf(id).name)], '', 1100); }
const goTown = () => travel('machi');
// 目標の獣の近くまで、道を通って歩く
function walkTo(kind) { const f = app.f; f.target = f.want = null; f.kind = null; way = { kind, list: route(f.hero, den(kind, f.hero)), still: 0 }; dest = null; }
// 画面の確かめ用: 獣のすぐそばに出る
function hunt(area, kind = null) { ui.close(); const f = app.f, d = den(kind ?? AREAS[area].foes[0], { x: 2560, y: 4200 }); if (f.over) f.travel('machi'); Object.assign(f.hero, { x: d.x - 120, y: d.y + 190 }); app.g.zones[area] = 1; f.area = area; f.kind = kind; f.target = null; way = null; app.paused = false; if (area === 'iwaba' && !f.foes.some(o => FOES[o.kind].boss)) f.spawn('nushi'); setSong(); changed(); }
$('goal').addEventListener('click', () => { const g = app.g, f = app.f, q = G.goal(g); if (!f || f.over || endAt || ui.isOpen()) return; audio.unlock(); if (q.town) { if (!app.inTown) goTown(); audio.sfx('ok'); ({ skill: ui.skills, job: ui.jobs, forge: () => (q.title.includes('作る') ? ui.craft() : ui.forge()) })[q.town](); } else if (q.kind) { if (way) { way = null; audio.sfx('move'); } else { audio.sfx('stairs'); walkTo(q.kind); } } });
const OPEN = { skill: () => ui.skills(), gear: () => ui.gear(), book: () => ui.book(), map: () => ui.map(), forge: () => (G.goal(app.g).title.includes('作る') ? ui.craft() : ui.forge()), master: () => (app.g.job === 'minarai' && G.canChange(app.g, 'kenshi') ? ui.jobs() : ui.skills()) };
for (const id of ['nav', 'shops']) $(id).addEventListener('click', e => { const k = e.target.closest('button')?.dataset.go; if (!k || app.f?.over || endAt) return; if (k === 'town') { audio.sfx('ok'); goTown(); } else { audio.sfx('ok'); way = null; OPEN[k](); } });

// --- 指 ---
const cv = $('view');
cv.addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); if (!app.f || app.paused || stick) return; stick = { id: e.pointerId, x: e.offsetX, y: e.offsetY, dx: 0, dy: 0, drag: false }; cv.setPointerCapture?.(e.pointerId); });
cv.addEventListener('pointermove', e => { if (stick?.id !== e.pointerId) return; stick.dx = e.offsetX - stick.x; stick.dy = e.offsetY - stick.y; const l = Math.hypot(stick.dx, stick.dy); if (l > 12) { stick.drag = true; dest = way = null; } if (l > 60) { stick.x += stick.dx * (1 - 60 / l); stick.y += stick.dy * (1 - 60 / l); } });
const up = e => { if (stick?.id !== e.pointerId) return; const s = stick; stick = null; if (e.type !== 'pointerup' || s.drag || !app.f) return; way = null; const foe = view.pick(app.f, s.x, s.y); if (foe) { app.f.aimAt(foe); dest = null; $('hint').hidden = true; audio.sfx('move'); app.goalKind = null; } else { const p = view.toWorld(s.x, s.y), d = view.doorAt(p); dest = d ? { x: d[1], y: d[2] } : p; if (d && Math.hypot(app.f.hero.x - d[1], app.f.hero.y - d[2]) < 170) { audio.sfx('ok'); OPEN[d[0]](); dest = null; } app.f.target = null; app.f.kind = null; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
function input() {
  const i = { hold: held }, h = app.f.hero;
  if (stick?.drag) { const l = Math.hypot(stick.dx, stick.dy) || 1; if (l > 8) i.move = { x: stick.dx / l, y: stick.dy / l }; }
  else if (way) { // 道案内どおりに歩く。着いたら狩りを始める
    const w = way.list[0], dx = w.x - h.x, dy = w.y - h.y, l = Math.hypot(dx, dy), end = way.list.length === 1, there = end && app.f.foes.some(o => o.kind === way.kind && Math.hypot(o.x - h.x, o.y - h.y) < 430);
    way.still = Math.hypot(h.x - (way.x ?? 0), h.y - (way.y ?? 0)) < 1.2 ? way.still + DT : 0; way.x = h.x; way.y = h.y;
    if (l < 60 || there || way.still > .8) { way.list.shift(); way.still = 0; } if (!way.list.length || there) { app.f.kind = way.kind; way = null; changed(); } else i.move = { x: dx / l, y: dy / l };
  }
  else if (dest) { const dx = dest.x - h.x, dy = dest.y - h.y, l = Math.hypot(dx, dy); if (l < 12 || (dest.l && Math.abs(dest.l - l) < .01)) dest = null; else { dest.l = l; i.move = { x: dx / l, y: dy / l }; } }
  return i;
}

// --- レアの名前。先に線と星が光り、一拍おいて真ん中に名前が出る ---
let rareUntil = 0;
function showRare(got, now) {
  const list = [got.stone && [STONES[got.stone].name, STONES[got.stone].text, ''], got.core && [MATS.kaku, 'まぼろしの武器を作る材料', 'core']].filter(Boolean); if (!list.length) return 0;
  audio.sfx('glint'); queue.length = 0; let at = Math.max(850, rareUntil - now); const f = app.f, box = $('rare');
  for (const [n, d, c] of list) { const s = at; setTimeout(() => { if (app.f !== f) return; box.className = c; box.replaceChildren(el('b', {}, el('i', {}, 'RareItem!!'), ' ', el('span', {}, n)), el('small', {}, d)); box.hidden = true; void box.offsetWidth; box.hidden = false; audio.sfx(c ? 'color' : 'rare'); }, s); at += c ? 3300 : 2700; setTimeout(() => box.classList.add('out'), at - 320); setTimeout(() => { box.hidden = true; }, at - 10); }
  rareUntil = now + at; return at + 300;
}

// --- 起きたこと ---
let lastHit = 0;
function react(e, now) {
  view.event(e, app.f, app.g.job);
  if (e.type === 'hit' && (e.big || e.crit || now - lastHit > 170)) { lastHit = now; audio.sfx(e.big ? 'push' : 'cut'); }
  if (e.type === 'hurt') audio.sfx(e.heavy ? 'hurt' : 'bump'); if (e.type === 'dodge') audio.sfx('guard'); if (e.type === 'up') { audio.sfx('up'); changed(); }
  if (e.type === 'kill') { const { got, foe } = e; $('hint').hidden = true;
    if (got.mat) toast([el('b', {}, MATS[got.mat]), ' を手に入れた'], '', 900); if (got.stone) app.g.seen[got.stone] = 1; const rare = showRare(got, now);
    if (!got.stone && !got.core) audio.sfx('chest'); changed(); save(); if (FOES[foe.kind].boss) { endAt = now + (rare || 2600); setSong(); } }
  if (e.type === 'zone') { const p = PLACES[e.id], hard = p.lv && app.g.lv + 1 < p.lv; setSong(); changed(); save(); toast([el('b', {}, p.name), e.first ? el('small', {}, p.note ?? '') : '', hard ? el('small', { cls: 'warn' }, `手ごわい獣がいる（めやす Lv${p.lv}）`) : ''], e.first || hard ? 'place' : '', e.first || hard ? 2400 : 1000); if (e.first) audio.sfx('win'); if (e.id === 'iwaba' && !app.g.seen.warn && G.areaOpen(app.g, 'iwaba')) { app.g.seen.warn = 1; hint(['赤い印の外へ、なぞってよける'], 4500); } }
  if (e.type === 'camp') { const c = campOf(e.id); audio.sfx('heal'); if (e.id !== 'machi') toast([el('b', {}, c.name), el('small', {}, e.first ? '見つけた！ 地図から、いつでもここへ来られる' : '体力と回復薬がもどった')], 'place', e.first ? 2400 : 1200); save(); }
  if (e.type === 'chest') { const c = e.got, list = [c.coin && `お金${c.coin}`, ...Object.entries(c.mats ?? {}).filter(([m]) => m !== 'kaku').map(([m, n]) => `${MATS[m]}×${n}`)].filter(Boolean); view.event({ type: 'boom', x: e.x, y: e.y, r: 120 }, app.f, app.g.job); if (list.length) toast([el('b', {}, '宝箱'), el('small', {}, list.join('　'))], 'place', 2000); if (c.stone || c.mats?.kaku) showRare({ stone: c.stone, core: !!c.mats?.kaku }, now); else audio.sfx('win'); changed(); save(); }
  if (e.type === 'door') { way = dest = null; stick = null; audio.sfx('ok'); OPEN[e.id](); }
  if (e.type === 'tracks') { toast([el('b', {}, 'ヌシの足あと'), el('small', {}, '北の岩場に、山のヌシが姿を見せた')], 'place', 3000); audio.sfx('battle'); }
  if (e.type === 'notice' || e.type === 'leash' || (e.type === 'hit' && FOES[e.foe.kind].boss)) setSong();
  if (e.type === 'chain') { audio.sfx('rare'); toast([el('b', {}, `連続${e.n}頭！`), ` レアが${e.mul}倍出やすい`], '', 1900); }
  if (e.type === 'ko') { audio.sfx('lost'); endAt = now + 1400; }
}
// 倒れたとき、次に何をすれば楽になるかを1つだけ出す
function advice(f) {
  const g = app.g, boss = f.foes.some(o => FOES[o.kind].boss && o.st === 'angry'), w = g.weapons[g.hand], hole = G.holes(w.plus) > w.stones.filter(Boolean).length && Object.values(g.stones).some(n => n > 0), go = fn => () => { goTown(); fn(); };
  const [text, label, on] = g.points > 0 ? [`技の点が${g.points}ある`, '技を覚える', go(ui.skills)] : hole ? ['武器の穴に、石をはめられる', '石をはめる', go(ui.gems)] : G.canTemper(g, g.hand) ? ['今の素材で、武器を鍛えられる', '工房で鍛える', go(ui.forge)] : [boss ? '赤い印が出たら、外へなぞってよける' : 'かこまれたら、なぞって離れる', null];
  return [el('p', {}, text), label && el('button', { cls: 'btn', on }, label), el('button', { cls: 'btn' + (label ? ' plain' : ''), on: () => travel(g.camp) }, g.camp === 'machi' ? 'もう一度' : `${campOf(g.camp).name}から`), g.camp !== 'machi' && el('button', { cls: 'btn plain', on: goTown }, '町へもどる')].filter(Boolean);
}
function finish() {
  const f = app.f, boss = f.foes.some(o => FOES[o.kind].boss && o.st === 'angry'); endAt = 0; way = null;
  if (f.over === 'ko') { if (boss) app.g.lost++; save(); ui.big(el('h2', {}, 'やられてしまった'), f.broke >= 5 ? el('p', {}, `連続${f.broke}頭が、ここでとぎれた`, el('br'), 'レベルと素材は減らない') : el('p', {}, 'レベルと素材は減らない'), ...advice(f)); return; }
  const first = !app.g.seen.clear; app.g.seen.clear = 1; save(); audio.music('ending'); const c = el('canvas'); view.portrait(c, app.g.job, 'c1', 0);
  ui.big(c, el('h2', {}, '山のヌシを倒した！'), first ? el('p', {}, `ここまでが、ためし版。遊んだ時間 ${Math.round(app.g.time / 60)}分`) : null, first ? el('p', {}, 'この先も、石やまぼろしの武器をねらって', el('br'), '世界を歩き回れる') : null, el('button', { cls: 'btn', on: () => { ui.unbig(); app.paused = false; song = ''; setSong(); changed(); } }, 'つづける'), el('button', { cls: 'btn plain', on: goTown }, '町へもどる'));
}

function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; runToast(now); const f = app.f; if (!f) return;
  if (!app.paused) { if (!view.frozen()) acc += dt * (app.speed ?? 1); while (acc >= DT) { acc -= DT; f.step(input()); } if (f.ev.length) for (const e of f.ev.splice(0)) react(e, now); }
  if (app.f !== f) return; if (now - markAt > 400 && !app.paused) { markAt = now; point(); } if (!app.paused || f.over) view.draw(f, app.g.job, dt, dest, app.g); hud(); if (endAt && now > endAt) finish(); if (now - saveAt > 15000 && !app.paused) save();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { stick = held = null; audio.pause(); if (app.g) save(); store.flush(); } else { last = performance.now(); audio.resume(); } }); addEventListener('pagehide', () => { if (app.g) save(); });
document.addEventListener('pointerdown', () => audio.unlock());

async function boot() {
  const text = $('coverText'), body = $('coverBody'); let got;
  try { [view, got] = await Promise.all([createView(cv), store.load(), document.fonts.load('20px DotGothic16', '狩')]); } catch (e) { text.textContent = '読みこめませんでした。開き直してください'; console.error(e); return; }
  ui = createUi({ sheet: $('sheet'), app, view });
  const start = data => { app.g = data?.game ?? G.newGame(Date.now() % 1e9 + 1); app.settings = { sound: 'all', ...data?.settings }; audio.unlock(); audio.mode(app.settings.sound); $('cover').hidden = true; enter(); };
  if (got.kind === 'newer') { text.textContent = '新しい版で遊んだ記録があります。開き直してください'; return; }
  text.textContent = got.kind === 'ok' ? `${JOBS[got.data.game.job].name}　Lv${got.data.game.lv}` : got.kind === 'unknown' ? '保存した記録を確かめられません。続きがあるときは、開き直してください' : '獣を狩って、武器を作る';
  if (got.kind === 'ok') body.append(el('button', { cls: 'btn', on: () => start(got.data) }, 'つづきから')); let sure = false;
  body.append(el('button', { cls: 'btn' + (got.kind === 'ok' ? ' plain' : ''), on: e => { if (got.kind === 'ok' && !sure) { sure = true; e.target.textContent = '本当に最初から？'; return; } start(null); } }, got.kind === 'ok' ? '最初から' : 'はじめる'));
  const paste = () => {
    const old = [...body.children], was = text.textContent, t = el('textarea', { 'aria-label': 'セーブの控え', autocapitalize: 'off', spellcheck: false, placeholder: 'ここに貼る' }); text.textContent = `もう一方の「かりびと」で「図鑑」の一番下の「コピー」を押し、その文字を貼る${got.kind === 'ok' ? '。ここの続きは上書きされる' : ''}`;
    body.replaceChildren(t, el('button', { cls: 'btn', on: () => { const r = importText(t.value), d = r.data; if (!r.ok || !d?.game?.weapons || !d.game.lv) { text.textContent = 'この文字からは戻せない。最初から最後まであるか、確かめる'; return; } t.blur(); start(d); } }, 'この続きで遊ぶ'), el('button', { cls: 'btn plain', on: () => { body.replaceChildren(...old); text.textContent = was; } }, 'もどる'));
  };
  body.append(el('button', { cls: 'btn plain', on: paste }, '控えから続ける'));
  last = performance.now(); requestAnimationFrame(loop);
}
boot();
