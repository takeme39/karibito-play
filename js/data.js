// 数字と名前の表。釣り合いは sim/play.mjs で確かめる
export const MAX_SLOTS = 4, MAX_RANK = 3, JOB_LEVEL = 5, MAX_PLUS = 9;

// size: 当たりの半径  heavy: 予告つきの強い攻撃 [秒ごと, 倍率, 広さ]
export const FOES = {
  usagi:    { name: '野うさぎ',   hp: 36,   atk: 4,  exp: 6,   coin: 3,  size: 34, speed: 70,  bite: 2.4, heavy: null,           mat: 'ke',    stone: 'haya',  area: 'michi' },
  kitsune:  { name: 'きつね',     hp: 70,   atk: 7,  exp: 11,  coin: 5,  size: 40, speed: 100, bite: 2.2, heavy: [8, 1.8, 95],   mat: 'shippo', stone: 'suru',  area: 'michi' },
  shishi:   { name: 'いのしし',   hp: 185,  atk: 11, exp: 24,  coin: 9,  size: 52, speed: 95,  bite: 2.4, heavy: [7, 2.0, 110],  mat: 'kiba',  stone: 'omo',   area: 'mori', angry: true },
  yamaneko: { name: 'やまねこ',   hp: 225,  atk: 13, exp: 31,  coin: 12, size: 42, speed: 130, bite: 1.8, heavy: [6.5, 2.0, 100], mat: 'tsume', stone: 'kage',  area: 'mori' },
  ookami:   { name: 'おおかみ',   hp: 430,  atk: 16, exp: 52,  coin: 18, size: 50, speed: 135, bite: 1.9, heavy: [6.5, 2.1, 115], mat: 'kawa',  stone: 'chi',   area: 'tani', angry: true },
  ojika:    { name: 'おおじか',   hp: 600,  atk: 15, exp: 70,  coin: 24, size: 60, speed: 110, bite: 2.3, heavy: [6, 1.8, 115],  mat: 'tsuno', stone: 'inochi', area: 'tani' },
  nushi:    { name: '山のヌシ',   hp: 7000, atk: 22.5, exp: 600, coin: 300, size: 105, speed: 85, bite: 2.2, heavy: [4.2, 1.9, 0],  mat: 'nushi', stone: 'nushi', area: 'iwaba', angry: true, boss: true },
};

export const MATS = { ke: 'うさぎの毛', shippo: 'きつねの尾', kiba: 'いのししの牙', tsume: 'するどい爪', kawa: '狼の毛皮', tsuno: 'りっぱな角', nushi: 'ヌシの牙', kaku: 'まぼろしの鉄' };

// lv: このくらいの強さが目安
export const AREAS = {
  michi: { name: '風の高原', foes: ['usagi', 'kitsune'],   count: 9, lv: 1, note: 'はじめの狩り場' },
  mori:  { name: '白樺の林',   foes: ['shishi', 'yamaneko'], count: 9, lv: 5, note: '木かげに、まだ見ぬ獣' },
  tani:  { name: '川ぞいの谷', foes: ['ookami', 'ojika'],    count: 9, lv: 7, note: '狼と大鹿のなわばり' },
  iwaba: { name: 'ヌシの岩場', foes: ['nushi'],              count: 1, lv: 9, note: 'おおじかを3頭狩ると、ヌシが姿を見せる' },
};
export const PLACES = { machi: { name: 'ふもとの町' }, ...AREAS };
// 宝箱の中身。並びは world.js の chests と同じ
export const CHESTS = [{ coin: 80 }, { coin: 150, mats: { shippo: 4 } }, { mats: { kiba: 4, tsume: 4 } }, { coin: 160, stone: 'kage' }, { mats: { kawa: 4, tsuno: 3 } }, { coin: 300, stone: 'chi' }, { mats: { kaku: 1 } }, { coin: 500, stone: 'inochi' }];

export const STONES = {
  haya:   { name: '早足の石',   text: '攻撃が12%速くなる', speed: .12 },
  suru:   { name: 'するどい石', text: '会心が12%出やすくなる', crit: .12 },
  omo:    { name: '重みの石',   text: '与える傷が15%ふえる', dmg: .15 },
  kage:   { name: '影の石',     text: '技の待ち時間が15%へる', cdr: .15 },
  chi:    { name: '血の石',     text: '当てるたびに体力が1%もどる', leech: .01 },
  inochi: { name: '命の石',     text: '体力が25%ふえる', hp: .25 },
  nushi:  { name: 'ヌシの石',   text: '会心の傷がさらに60%ふえる', critDmg: .6 },
};

// 攻撃1回ごとの間（秒）と、1発の倍率。大剣と双剣は、1秒あたりの強さがほぼ同じ
export const JOBS = {
  minarai: { name: '見習い',   kind: '短剣', gap: .8,  hit: .16, mult: 1,    range: 102,  crit: .05, text: '狩りを始めたばかり' },
  kenshi:  { name: '剣士',     kind: '大剣', gap: 1.2, hit: .3,  mult: 1.75, range: 134, crit: .05, text: '遅いが、一発が重い。体力も高め', hp: 1.15 },
  futago:  { name: '双剣使い', kind: '双剣', gap: .46, hit: .1,  mult: .64,  range: 110,  crit: .15, text: '速い連続攻撃。会心が出やすい', hp: 1.08 },
};

export const WEAPONS = {
  tanken:  { job: 'minarai', name: '見習いの短剣', atk: 9 },
  ken0: { job: 'kenshi', tier: 0, name: '借りものの大剣', atk: 13 },
  ken1: { job: 'kenshi', tier: 1, name: '牙の大剣', atk: 21, cost: { kiba: 5, tsume: 3, shippo: 2 }, coin: 90 },
  ken2: { job: 'kenshi', tier: 2, name: '角の大剣「やまおろし」', atk: 33, cost: { tsuno: 8, kawa: 5, kiba: 4 }, coin: 420 },
  ken3: { job: 'kenshi', tier: 3, name: 'まぼろしの大剣「あかつき」', atk: 44, cost: { kaku: 1, tsuno: 6 }, coin: 500, special: true },
  sou0: { job: 'futago', tier: 0, name: '借りものの双剣', atk: 13 },
  sou1: { job: 'futago', tier: 1, name: '爪の双剣', atk: 21, cost: { tsume: 5, kiba: 3, shippo: 2 }, coin: 90 },
  sou2: { job: 'futago', tier: 2, name: '毛皮巻きの双剣「やまかぜ」', atk: 33, cost: { kawa: 9, tsuno: 5, tsume: 4 }, coin: 420 },
  sou3: { job: 'futago', tier: 3, name: 'まぼろしの双剣「よいやみ」', atk: 44, cost: { kaku: 1, kawa: 6 }, coin: 500, special: true },
};
// 鍛えるのに使う素材。武器の段階ごとに決まる
export const TEMPER = [null, { ken: 'kiba', sou: 'tsume' }, { ken: 'kawa', sou: 'tsuno' }, { ken: 'kawa', sou: 'tsuno' }];

// auto: 覚えるだけで働く  cd: 待ち時間  lines: 1点目・2点目・3点目の説明
export const SKILLS = {
  kabuto: { job: null, name: 'かぶと割り', cut: 3, cd: 13, color: '#8b5a3c', lines: ['8秒間、敵が受ける傷が30%ふえる', '45%にふえる', 'まわりの敵にも同時に効く'] },
  hayate: { job: null, name: 'はやて', cd: 20, color: '#5d7f5a', lines: ['6秒間、攻撃の速さが2倍', '8秒にのびる', '歩くのも速くなり、傷を受けてもひるまない'] },
  tobi:   { job: null, name: 'とびのき', cut: 2, cd: 8, color: '#4d6a86', lines: ['後ろへ跳ぶ。跳んでいる間は傷を受けない', '待ち時間が2秒短くなる', 'かわした直後の一撃が3倍になる'] },
  fumi:   { job: null, name: 'ふみこみ', auto: true, color: '#7a6a4a', lines: ['新しい敵への最初の一撃が1.6倍', '2倍になる', '離れた所から一気にとびこむ'] },
  tame:   { job: 'kenshi', name: 'ためうち', cut: 2, cd: 9, color: '#b5532f', lines: ['力をためて、4倍の一発', '5倍になる', 'ためる時間が半分になり、まわりにも当たる'] },
  nagi:   { job: 'kenshi', name: 'なぎはらい', cut: 2, cd: 7, color: '#a8752c', lines: ['まわり全部に2.2倍', '2.8倍になる', '2回転する'] },
  jiware: { job: 'kenshi', name: '地割り', cd: 12, color: '#6d5a4a', lines: ['前の敵に2倍。1.5秒動きを止める', '2.2秒止まる', '地割れが3本に広がる'] },
  funbari:{ job: 'kenshi', name: 'ふんばり', auto: true, color: '#7a5a5a', lines: ['受ける傷が15%へり、技の途中でひるまない', '25%へる', '強い攻撃を受けると、次の一撃が2.5倍'] },
  renge:  { job: 'futago', name: 'れんげき', cut: 2, cd: 6.5, color: '#b5532f', lines: ['すばやく4回。1回ごとに1.1倍', '1回1.4倍になる', '6回にふえる'] },
  midare: { job: 'futago', name: '乱れ斬り', cut: 2, cd: 12, hold: true, color: '#8a4a6a', lines: ['押している間、斬り続ける（2秒まで）', '1発が強くなる', '最後に大きな一発が出る'] },
  sure:   { job: 'futago', name: 'すれちがい', cut: 2, cd: 8, color: '#4a6a7a', lines: ['斬りながら敵の後ろへ抜ける。その間は傷を受けない', '傷がふえる', 'もう一度もどって斬る'] },
  mikiri: { job: 'futago', name: '見きり', auto: true, color: '#5a5a7a', lines: ['敵のかみつきを3回に1回かわす。会心も8%ふえる', '会心のたびに、技の待ち時間が0.6秒へる', '会心のあと、おまけの一撃が出る'] },
};
export const skillsOf = job => Object.keys(SKILLS).filter(k => !SKILLS[k].job || SKILLS[k].job === job);
