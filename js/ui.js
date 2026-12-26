// 工房・師匠・装備・図鑑・地図の画面
import { FOES, MATS, AREAS, PLACES, STONES, JOBS, WEAPONS, SKILLS, skillsOf, MAX_RANK, MAX_PLUS, JOB_LEVEL } from './data.js'; import * as G from './core/game.js'; import { WORLD, zoneAt } from './core/land.js'; import * as I from './icons.js'; import { workshop, shrine } from './scene.js';
export const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) k === 'on' ? e.addEventListener('click', v) : k === 'cls' ? e.className = v : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const div = (cls, ...k) => el('div', { cls }, ...k), img = (src, cls) => el('img', { src, cls, alt: '', draggable: false }), pw = id => WEAPONS[id].name.replace(/「.*」/, ''), title = id => WEAPONS[id].name.match(/「(.*)」/)?.[1];

export function createUi({ sheet, app, view }) {
  const g = () => app.g, sfx = n => app.audio.sfx(n), wait = ms => new Promise(r => setTimeout(r, ms)); let redraw = null, live = [], busy = false;
  // 画面が出ている間だけ動く絵
  function tick(now) { requestAnimationFrame(tick); if (sheet.hidden && !bigBox) return; live = live.filter(q => q.c.isConnected); for (const q of live) q.fn(now / 1000); }
  const moving = (c, fn) => { live.push({ c, fn }); fn(performance.now() / 1000); return c; };
  const scene = f => { const c = el('canvas', { cls: 'scene' }); return moving(c, t => f(c, t)); };
  const doll = (job, cls = 'doll', always = false) => { const c = el('canvas', { cls }), C = { futago: ['c1', 'c2', 'c3', 'c4'], kenshi: ['k1', 'k2'], minarai: ['c1', 'c3'] }[job], t0 = performance.now() / 1000; return moving(c, t => { const cyc = 1.6 + C.length * .46, u = (t - t0) % cyc, n = Math.floor((u - 1.6) / .46); if (always) { const w = (t - t0) % (C.length * .46); view.portrait(c, job, C[Math.floor(w / .46)], Math.min(5, Math.floor((w % .46) / .46 * 7))); } else if (u < 1.6) view.portrait(c, job, 'idle', Math.floor(t * 5) % 4); else view.portrait(c, job, C[Math.max(0, n) % C.length], Math.min(5, Math.floor(((u - 1.6) % .46) / .46 * 7))); }); };
  const swordPic = (id, size, plus = 0) => { const w = I.weapon(id), c = I.pic(w, size, 'px sword'); if (w.glow || plus >= 3) c.style.filter = `drop-shadow(0 0 ${w.glow ? 9 : plus >= 6 ? 8 : 4}px ${w.glow ?? (plus >= 6 ? '#ffd76a' : '#bfeaff')})`; return c; };

  function open(cls, name, build, tabs = null) {
    const body = div('body'); redraw = () => { const y = body.scrollTop; body.replaceChildren(...build().flat().filter(Boolean)); body.scrollTop = y; };
    sheet.className = cls; sheet.replaceChildren(el('header', {}, el('h2', {}, name), tabs && div('tabs', ...tabs.map(([t, on, fn, dot]) => el('button', { cls: (on ? 'on' : '') + (dot ? ' dot' : ''), on: () => { if (!on && !busy) { sfx('move'); fn(); } } }, t))), el('button', { cls: 'x', 'aria-label': 'とじる', on: close }, 'とじる')), body); sheet.hidden = false; app.paused = true; redraw();
  }
  function close() { if (busy) return; sfx('move'); sheet.hidden = true; redraw = null; app.paused = false; app.changed(); }
  const act = (fn, sound = 'ok') => () => { if (busy || fn() === false) return; sfx(sound); app.save(); redraw?.(); };
  const chip = (src, name, have, need) => div('chip ' + (have >= need ? 'ok' : 'lack'), I.pic(src, 34), div('', el('small', {}, name), el('b', {}, `${have}`), `/${need}`)), cost = (list, coin) => div('chips', ...list.map(([m, n]) => chip(I.mat(m), MATS[m], g().mats[m] ?? 0, n)), chip(I.coin(), 'お金', g().coin, coin));
  const says = (who, text) => div('says', div('face', img(`art/${who}.png`, 'px')), el('p', { cls: 'bubble' }, text));
  const bar = (label, now, next, top) => div('stat2', el('span', {}, label), el('i', {}, el('u', { style: `width:${next / top * 100}%` }), el('b', { style: `width:${now / top * 100}%` })), el('span', { cls: 'num' }, next > now ? el('em', {}, `${now} → `, el('strong', {}, next)) : now));
  const atkOf = (id, plus) => { const s = g(), w = s.hand, keep = s.weapons[id]; s.weapons[id] = { plus, stones: keep?.stones ?? [] }; s.hand = id; const a = G.stats(s).atk; s.hand = w; if (keep) s.weapons[id] = keep; else delete s.weapons[id]; return Math.round(a); };

  // ================= 工房 =================
  let pick = null, hole = 0;
  const forgeTabs = k => { const s = g(), a = G.aimOf(s), w = s.weapons[s.hand]; return [['鍛える', k === 'forge', forge, G.canTemper(s, s.hand)], ['作る', k === 'craft', craft, !!a && G.canCraft(s, a)], ['石', k === 'gems', gems, G.holes(w.plus) > w.stones.filter(Boolean).length && Object.values(s.stones).some(n => n > 0)]]; };
  const stage = (id, plus, line) => div('stage', scene(workshop), says('smith', line), div('anvil', swordPic(id, 172, plus), div('spark')), div('plate', el('small', {}, title(id) ? pw(id) : ' '), el('b', {}, title(id) ?? pw(id), plus ? el('i', {}, `+${plus}`) : null)));
  const track = plus => div('track', ...Array.from({ length: MAX_PLUS }, (_, i) => el('span', { cls: (i < plus ? 'got ' : i === plus ? 'nx ' : '') + (i === 2 || i === 5 ? 'hole' : '') }, el('b', {}, i + 1))));
  function forge() {
    open('forge', '工房', () => {
      const s = g(), id = s.hand, w = s.weapons[id], c = G.temperCost(s, id), now = atkOf(id, w.plus), can = G.canTemper(s, id);
      if (!c && !w.plus) return [stage(id, 0, s.job === 'minarai' ? 'まだ見習いだね。転職したら、本物の武器を打ってあげる！' : '借りものは鍛えられないよ。まず1本、作ろうじゃないか！'), div('panel', bar('攻撃', now, now, 100), s.job !== 'minarai' && el('button', { cls: 'btn wide', on: () => { sfx('ok'); craft(); } }, '武器を作る'))];
      if (!c) return [stage(id, w.plus, 'これ以上は無いよ。最高の仕上がりだ！'), div('panel', track(w.plus), bar('攻撃', now, now, 100))];
      const nx = w.plus + 1, gain = nx === 3 || nx === 6;
      return [stage(id, w.plus, can ? (gain ? `次で石の穴があくよ。気合い入れるからね！` : 'いい素材だ。さあ、打とうか！') : `${MATS[c.mat]}を持っておいで。そしたら打ってあげる。`),
        div('panel', track(w.plus), bar('攻撃', now, atkOf(id, nx), 100), gain && div('gain', '＋ 石の穴が1つあく'), cost([[c.mat, c.n]], c.coin),
          div('btns', el('button', { cls: 'btn hot', disabled: !can, on: () => strike(1) }, `+${nx} に鍛える`), el('button', { cls: 'btn plain', disabled: !can, on: () => strike(9) }, 'まとめて')), div('note', '失敗はしない'))];
    }, forgeTabs('forge'));
  }
  // 鎚を3回。火花が散って、数字がはね上がる
  async function strike(times) {
    const s = g(), id = s.hand, before = s.weapons[id].plus, a0 = atkOf(id, before); if (busy || !G.canTemper(s, id)) return; busy = true; G.temper(s, id, times); app.save();
    const an = sheet.querySelector('.anvil'), sp = sheet.querySelector('.spark'), h = el('div', { cls: 'hammer' }, I.pic(I.hammer(), 110)); an.append(h);
    for (let i = 0; i < 3; i++) { h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit'); await wait(190); sfx(i < 2 ? 'guard' : 'push'); an.classList.remove('shake'); void an.offsetWidth; an.classList.add('shake'); sp.replaceChildren(...Array.from({ length: 14 }, (_, k) => { const q = -Math.PI * (.08 + .84 * Math.random()), d = 40 + Math.random() * (i < 2 ? 70 : 130), e = el('i'); e.style.cssText = `--x:${Math.cos(q) * d}px;--y:${Math.sin(q) * d}px;background:${k % 3 ? '#ffd070' : '#fff'}`; return e; })); await wait(170); }
    const plus = s.weapons[id].plus, opened = G.holes(plus) > G.holes(before); busy = false; forge(); const st = sheet.querySelector('.stage'); st.classList.add('flash'); sfx(opened ? 'rare' : 'up');
    st.append(div('pop', el('b', {}, `+${plus}`), el('span', {}, `攻撃 ${a0} → ${atkOf(id, plus)}`), opened && el('span', { cls: 'gold' }, '石の穴があいた！')));
  }
  function craft() {
    const s = g(); if (s.job === 'minarai') { return open('forge', '工房', () => [stage(s.hand, 0, '転職したら、本物の武器を打ってあげる！'), div('panel', div('note', `レベル${JOB_LEVEL}になったら、師匠のところへ`))], forgeTabs('craft')); }
    const line = Object.keys(WEAPONS).filter(i => WEAPONS[i].job === s.job); pick = WEAPONS[pick]?.job === s.job ? pick : G.aimOf(s) ?? G.nextWeapon(s) ?? line.at(-1);
    open('forge', '工房', () => {
      const x = WEAPONS[pick], made = !!s.weapons[pick], aim = G.aimOf(s) === pick, prev = line[line.indexOf(pick) - 1], open1 = x.tier < 2 || !!s.weapons[prev] || (x.special && s.mats.kaku > 0), can = open1 && G.canCraft(s, pick), now = atkOf(s.hand, s.weapons[s.hand].plus);
      return [stage(pick, s.weapons[pick]?.plus ?? 0, made ? 'これは、もうあんたのものだよ。' : can ? '全部そろってる！ 打っていいかい？' : open1 ? 'いい武器だろう？ 素材を集めておいで。' : 'こいつは、前の1本を打ってからだね。'),
        div('panel', div('line', ...line.flatMap((id, i) => { const m = !!s.weapons[id], see = m || WEAPONS[id].tier < 2 || s.weapons[line[i - 1]] || (WEAPONS[id].special && s.mats.kaku), b = el('button', { cls: (id === pick ? 'on ' : '') + (m ? 'made' : see ? '' : 'dark') + (!m && see && G.canCraft(s, id) ? ' dot' : ''), 'aria-label': WEAPONS[id].name, on: () => { pick = id; sfx('move'); redraw(); } }, I.pic(I.weapon(id), 56)); return i ? [el('i', { cls: m ? 'got' : '' }), b] : [b]; })),
          made ? bar('攻撃', atkOf(pick, s.weapons[pick].plus), atkOf(pick, s.weapons[pick].plus), 100) : bar('攻撃', now, Math.max(now, atkOf(pick, 0)), 100), x.cost && !made && cost(Object.entries(x.cost), x.coin),
          made ? el('button', { cls: 'btn wide', disabled: s.hand === pick, on: act(() => { s.hand = pick; }) }, s.hand === pick ? '装備中' : '装備する') : div('btns', el('button', { cls: 'btn hot', disabled: !can, on: () => forged(pick) }, '作る'), el('button', { cls: 'btn plain', disabled: aim || !open1, on: act(() => { s.aim = pick; }, 'move') }, aim ? 'ねらい中' : 'これをねらう')))];
    }, forgeTabs('craft'));
  }
  async function forged(id) {
    const s = g(), now = atkOf(s.hand, s.weapons[s.hand].plus); if (busy || !G.craft(s, id)) return; busy = true; app.save(); pick = null; big(div('rays'), div('anvil solo', swordPic(id, 120, 0), div('spark'))); const an = bigBox.querySelector('.anvil'), h = el('div', { cls: 'hammer' }, I.pic(I.hammer(), 120)); an.append(h); an.classList.add('raw');
    for (let i = 0; i < 4; i++) { h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit'); await wait(200); sfx(i < 3 ? 'guard' : 'push'); an.classList.remove('shake'); void an.offsetWidth; an.classList.add('shake'); await wait(190); }
    busy = false; sfx('color'); big(div('rays on'), div('newsword', swordPic(id, 230, 9)), el('small', {}, title(id) ? pw(id) : '新しい武器'), el('h2', {}, title(id) ?? pw(id)), el('p', {}, `攻撃 ${now} → ${atkOf(id, 0)}`), el('button', { cls: 'btn', on: () => { sfx('ok'); unbig(); forge(); } }, '手にとる'));
  }
  function gems() {
    open('forge', '工房', () => {
      const s = g(), id = s.hand, w = s.weapons[id], n = G.holes(w.plus), own = Object.keys(STONES).filter(k => s.stones[k] > 0); if (hole >= n) hole = 0;
      return [stage(id, w.plus, n ? (own.length ? 'どの石をはめる？ 何度でも付けかえられるよ。' : '石は、獣がまれに落とすよ。') : '+3 まで鍛えると、石の穴があくよ。'),
        div('panel', div('holes', ...[0, 1].map(i => { const x = w.stones[i]; return el('button', { cls: (i >= n ? 'shut' : '') + (i === hole && n ? ' on' : ''), disabled: i >= n, on: () => { hole = i; sfx('move'); redraw(); } }, x ? I.pic(I.stone(x), 46) : el('span', {}, i >= n ? `+${i ? 6 : 3}で` : '空き'), x && el('small', {}, STONES[x].name)); }), n > 0 && w.stones[hole] && el('button', { cls: 'btn plain', on: act(() => G.setStone(s, id, hole, null), 'move') }, '外す')),
          n > 0 && w.stones[hole] && div('note', STONES[w.stones[hole]].text), div('gems', ...own.map(k => el('button', { cls: 'gem', disabled: !n, on: act(() => G.setStone(s, id, hole, k), 'rare') }, I.pic(I.stone(k), 40), div('', el('b', {}, `${STONES[k].name} ×${s.stones[k]}`), el('small', {}, STONES[k].text))))), !own.length && div('note', '持っている石は無い'))];
    }, forgeTabs('gems'));
  }

  // ================= 師匠: 技 =================
  let node = null, blink = null;
  const dojoTabs = k => { const s = g(); return app.inTown ? [['技', k === 'skill', skills, s.points > 0], ['転職', k === 'job', jobs, s.job === 'minarai' && s.lv >= JOB_LEVEL]] : null; };
  function skills() {
    const s0 = g(); if (!node || !skillsOf(s0.job).includes(node)) node = skillsOf(s0.job).find(i => SKILLS[i].job && !s0.ranks[i]) ?? skillsOf(s0.job)[0];
    open('dojo', app.inTown ? '師匠' : '技', () => {
      const s = g(), list = skillsOf(s.job), own = list.filter(i => SKILLS[i].job), com = list.filter(i => !SKILLS[i].job), n = G.slotCount(s), k = SKILLS[node], r = s.ranks[node] ?? 0, on = s.slots.includes(node), full = s.slots.length >= n;
      const one = id => { const q = s.ranks[id] ?? 0, b = el('button', { cls: `node${id === node ? ' on' : ''}${q ? ' got' : ''}${s.points && q < MAX_RANK ? ' can' : ''}${blink === id ? ' burst' : ''}`, 'data-id': id, on: () => { node = id; sfx('move'); redraw(); } }, el('span', { cls: 'ic' }, I.pic(I.skill(id), 46)), el('span', { cls: 'pp' }, ...[0, 1, 2].map(i => el('i', { cls: i < q ? 'f' : '' }))), el('small', {}, SKILLS[id].name), s.slots.includes(id) && el('em', {}, s.slots.indexOf(id) + 1), SKILLS[id].auto && el('em', { cls: 'au' }, '自')); b.style.setProperty('--c', SKILLS[id].color); return b; };
      const out = [scene(shrine), div('slots', div('pts' + (s.points ? ' has' : ''), el('b', {}, s.points), el('small', {}, '技の点')), ...[0, 1, 2, 3].map(i => { const id = s.slots[i], b = el('button', { cls: 'slot' + (i >= n ? ' shut' : ''), disabled: !id, 'aria-label': id ? SKILLS[id].name : '空き', on: () => { node = id; sfx('move'); redraw(); } }, id ? I.pic(I.skill(id), 38) : el('small', {}, i < n ? '空き' : i === 2 ? '転職で' : 'Lv7で')); if (id) b.style.background = SKILLS[id].color; return b; })),
        div('board', el('h3', {}, own.length ? `${JOBS[s.job].name}の技` : '専用の技'), own.length ? div('nodes', ...own.map(one)) : div('nodes locked', ...['tame', 'renge', 'nagi', 'midare'].map(i => div('node', el('span', { cls: 'ic' }, I.pic(I.skill(i), 46)), el('small', {}, '？'))), el('p', {}, '転職すると、4つの技が開く')), el('h3', {}, 'だれでも使える技'), div('nodes', ...com.map(one))),
        div('detail', div('top', (() => { const e = el('span', { cls: 'ic' }, I.pic(I.skill(node), 44)); e.style.background = k.color; return e; })(), div('grow', el('b', { cls: 'name' }, k.name), el('small', {}, k.auto ? '覚えるだけで、いつも働く' : `待ち時間 ${k.cd}秒`))), div('lv3', ...k.lines.map((l, i) => el('p', { cls: i < r ? 'got' : i === r ? 'nx' : '' }, el('i', {}, i + 1), l))),
          div('btns', el('button', { cls: 'btn hot', disabled: !s.points || r >= MAX_RANK, on: act(() => { if (!G.learn(s, node)) return false; blink = node; setTimeout(() => { blink = null; }, 600); }, 'up') }, r >= MAX_RANK ? '最大' : r ? 'のばす' : '覚える'), !k.auto && el('button', { cls: 'btn plain', disabled: !r || (!on && full), on: act(() => G.toggleSlot(s, node), 'move') }, on ? '外す' : r && full ? '枠がいっぱい' : '入れる'))),
        app.inTown && Object.keys(s.ranks).length > 0 && el('button', { cls: 'link', on: act(() => { G.respec(s); }, 'move') }, '全部振り直す（ただ・何度でも）')];
      return out;
    }, dojoTabs('skill'));
  }
  // ================= 師匠: 転職 =================
  const POWER = { kenshi: [['重さ', 5], ['速さ', 2], ['体力', 5], ['会心', 2]], futago: [['重さ', 2], ['速さ', 5], ['体力', 3], ['会心', 5]] }; let road = null;
  function jobs() {
    const s = g(); road ??= s.job === 'kenshi' ? 'futago' : 'kenshi';
    open('dojo', '師匠', () => {
      const early = s.lv < JOB_LEVEL, now = s.job === road;
      return [scene(shrine), says('master', early ? `まだ早い。レベル${JOB_LEVEL}になったら来い。` : s.job === 'minarai' ? 'いい目になったな。どちらの道を行く？' : '気が変わったか。いつでも替えていい。'),
        div('roads', ...['kenshi', 'futago'].map(j => el('button', { cls: (j === road ? 'on' : '') + (s.job === j ? ' now' : ''), on: () => { road = j; sfx('move'); redraw(); } }, doll(j), el('b', {}, JOBS[j].name), s.job === j && el('small', {}, '今のジョブ')))),
        div('detail', el('p', { cls: 'lead' }, JOBS[road].text), div('power', ...POWER[road].map(([t, v]) => div('', el('span', {}, t), el('i', {}, '■'.repeat(v), el('u', {}, '■'.repeat(5 - v)))))), div('four', ...Object.keys(SKILLS).filter(k => SKILLS[k].job === road).map(k => { const e = el('span', { cls: 'ic' }, I.pic(I.skill(k), 36)); e.style.background = SKILLS[k].color; return div('', e, el('small', {}, SKILLS[k].name)); })),
          el('button', { cls: 'btn hot wide', disabled: early || now, on: () => { if (!G.changeJob(s, road)) return; app.save(); redraw = null; sheet.hidden = true; ceremony(road); road = null; } }, now ? '今のジョブ' : `${JOBS[road].name}になる`), div('note', 'レベルはそのまま。何度でも、ただで替えられる'))];
    }, dojoTabs('job'));
  }
  function ceremony(j) { sfx('color'); big(div('pillar'), div('rays on'), doll(j, 'hero2', true), el('h2', {}, `${JOBS[j].name}になった！`), el('p', {}, `${WEAPONS[g().hand].name}を受けとった`), g().points ? el('p', {}, `技の点が${g().points}ある`) : null, el('button', { cls: 'btn', on: () => { unbig(); app.paused = false; app.changed(); skills(); } }, '専用の技を見る')); }
  let bigBox = null; const big = (...k) => { unbig(); app.paused = true; bigBox = el('div', { cls: 'big' }, ...k.filter(Boolean)); sheet.parentNode.append(bigBox); }, unbig = () => { bigBox?.remove(); bigBox = null; };

  // ================= 装備と持ち物 =================
  function gear() {
    open('bag', '装備', () => {
      const s = g(), st = G.stats(s), w = s.weapons[s.hand], n = G.holes(w.plus), num = (t, v) => div('', el('small', {}, t), el('b', {}, v)), stones = Object.keys(s.stones).filter(k => s.stones[k] > 0), mats = Object.keys(MATS).filter(m => s.mats[m] > 0);
      return [div('hero', doll(s.job), div('grow', el('b', { cls: 'name' }, `${JOBS[s.job].name}　Lv${s.lv}`), div('nums', num('攻撃', Math.round(st.atk)), num('体力', st.hp), num('会心', Math.round(st.crit * 100) + '%'), num('お金', s.coin)))),
        el('h3', {}, '武器'), div('arms', ...G.mine(s).map(id => { const x = s.weapons[id], on = id === s.hand; return el('button', { cls: on ? 'on' : '', on: act(() => { if (on) return false; s.hand = id; }) }, swordPic(id, 74, x.plus), el('b', {}, title(id) ?? pw(id), x.plus ? ` +${x.plus}` : ''), el('small', {}, `攻撃 ${atkOf(id, x.plus)}`), on && el('em', {}, '装備中')); })),
        div('row', ...Array.from({ length: n }, (_, i) => w.stones[i] ? div('gem', I.pic(I.stone(w.stones[i]), 34), div('', el('b', {}, STONES[w.stones[i]].name), el('small', {}, STONES[w.stones[i]].text))) : el('button', { cls: 'gem', disabled: !stones.length, on: () => { hole = i; sfx('ok'); gems(); } }, div('', el('b', {}, '空いている穴'), el('small', {}, stones.length ? '押すと、石をはめられる' : '獣がまれに石を落とす'))))),
        el('h3', {}, '石'), stones.length ? div('gems', ...stones.map(k => div('gem', I.pic(I.stone(k), 34), div('', el('b', {}, `${STONES[k].name} ×${s.stones[k]}`), el('small', {}, STONES[k].text))))) : div('note', 'まだ無い'),
        el('h3', {}, '素材'), mats.length ? div('mats', ...mats.map(m => div('', I.pic(I.mat(m), 42), el('b', {}, s.mats[m]), el('small', {}, MATS[m])))) : div('note', 'まだ無い')];
    });
  }
  // ================= 図鑑 =================
  // 別の置き場（機内用など）へ続きを持っていくための文字
  function keep() {
    const t = el('textarea', { readOnly: true, 'aria-label': 'セーブの控え' }), msg = div('note', 'この文字を別の「かりびと」の最初の画面で貼ると、続きから遊べる'); app.save(); t.value = app.store.exportText() ?? '';
    return div('keep', t, el('button', { cls: 'btn plain', on: async () => { try { await navigator.clipboard.writeText(t.value); sfx('ok'); msg.textContent = 'コピーした'; } catch { t.focus(); t.select(); t.setSelectionRange(0, t.value.length); msg.textContent = '文字を選んだ。長押しで「コピー」を押す'; } } }, 'コピー'), msg);
  }
  function book() {
    open('bag', '図鑑', () => [div('book', ...Object.entries(FOES).map(([k, f]) => { const s = g(), n = s.kills[k] ?? 0, m = s.miss[k] ?? { stone: 0, core: 0 }, c = el('canvas', { cls: 'px beast' }); view.icon(c, k); if (!n) return div('off', c, el('b', {}, '？？？'), el('small', {}, AREAS[f.area].name)); return div('', c, el('b', {}, f.name), el('small', {}, `${n}匹`), div('drops', I.pic(I.mat(f.mat), 28), s.seen[f.stone] ? I.pic(I.stone(f.stone), 26) : el('span', {}, '？')), el('small', {}, `石: あと${(f.boss ? 5 : 25) - m.stone}匹以内`), el('small', {}, `鉄: あと${(f.boss ? 10 : 120) - m.core}匹以内`)); })),
      el('h3', {}, '音'), div('row', ...[['all', '全部'], ['sfx', '効果音だけ'], ['off', '音なし']].map(([m, t]) => el('button', { cls: 'btn ' + (app.settings.sound === m ? 'sub2' : 'plain'), on: act(() => app.setSound(m)) }, t))),
      el('h3', {}, 'セーブの控え'), keep()]);
  }
  // ================= 地図 =================
  const SPOT = { machi: [2560, 5560], michi: [1250, 4760], mori: [1150, 3150], tani: [3700, 3050], iwaba: [2600, 950] };
  function map() {
    open('chart', '地図', () => {
      const s = g(), c = el('canvas', { cls: 'atlas' }), K = 8, x = c.getContext('2d'), h = app.f.hero, k = 640 / WORLD.W, left = z => WORLD.chests.filter(([a], i) => a === z && !s.chests[i]).length, all = z => WORLD.chests.filter(([a]) => a === z).length; c.width = 640; c.height = 880; x.drawImage(view.map(), 0, 0);
      for (let j = 0; j < 880 / K; j++) for (let i = 0; i < 640 / K; i++) { const u = (Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1, z = zoneAt((i + .5 + u * 2.6) * K / k, (j + .5 + u * 2.6) * K / k); if (!s.zones[z]) { x.fillStyle = `rgb(${34 + u * 6 | 0},${38 + u * 6 | 0},${48 + u * 6 | 0})`; x.fillRect(i * K, j * K, K, K); } }
      const text = (t, X, Y, z, f = '#fff') => { x.font = `${z}px DotGothic16, monospace`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = z * .3; x.strokeStyle = '#1c1a22'; x.strokeText(t, X, Y); x.fillStyle = f; x.fillText(t, X, Y); };
      for (const z in SPOT) { const [a, b] = SPOT[z], y = b * k, n = s.zones[z]; text(n ? PLACES[z].name : '？？？', a * k, y, 30, n ? '#fff' : '#9aa0aa'); if (n && all(z)) text(`宝箱 ${all(z) - left(z)}/${all(z)}`, a * k, y + 30, 20, left(z) ? '#ffd98a' : '#b8e0a0'); }
      const q = app.mark(); if (q) { text('▼', q.x * k, q.y * k - 8, 34, '#ff8a4a'); }
      x.fillStyle = '#fff'; x.strokeStyle = '#b02a10'; x.lineWidth = 6; x.beginPath(); x.arc(h.x * k, h.y * k, 11, 0, 7); x.fill(); x.stroke(); text('今ここ', h.x * k, h.y * k + 34, 20);
      const wrap = div('mapbox', c, ...WORLD.camps.filter(([id]) => s.camps[id]).map(([id, name, X, Y]) => { const b = el('button', { cls: 'camp', 'aria-label': `${name}へ行く`, on: () => go(id) }, id === 'machi' ? '町' : '火'); b.style.left = X / WORLD.W * 100 + '%'; b.style.top = Y / WORLD.H * 100 + '%'; return b; }));
      return [wrap, div('camps', ...WORLD.camps.map(([id, name]) => el('button', { cls: 'btn plain', disabled: !s.camps[id], on: () => go(id) }, s.camps[id] ? `${name}へ` : '？？？'))), div('note', '見つけた焚き火へは、いつでも移れる')];
    });
  }
  const go = id => { if (app.fighting()) { sfx('bump'); return; } sfx('stairs'); sheet.hidden = true; redraw = null; app.paused = false; app.travel(id); };
  requestAnimationFrame(tick);
  return { skills, jobs, forge, craft, gems, gear, book, map, master: skills, big, unbig, close: () => { sheet.hidden = true; redraw = null; busy = false; unbig(); }, isOpen: () => !sheet.hidden || !!bigBox };
}
