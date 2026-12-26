const CACHE = "karibito-fae398460f3e", FILES = ["./","art/futago.png","art/hero.json","art/kenshi.png","art/kitsune.png","art/map.jpg","art/master.png","art/michi.jpg","art/minarai.png","art/nushi.png","art/ojika.png","art/ookami.png","art/props.png","art/shishi.png","art/smith.png","art/usagi.png","art/world/0.jpg","art/world/1.jpg","art/world/10.jpg","art/world/2.jpg","art/world/3.jpg","art/world/4.jpg","art/world/5.jpg","art/world/6.jpg","art/world/7.jpg","art/world/8.jpg","art/world/9.jpg","art/yamaneko.png","fonts/OFL.txt","fonts/fonts.css","icons/180.png","icons/192.png","icons/512.png","js/audio/notes.js","js/audio/sfx.js","js/audio/synth.js","js/core/field.js","js/core/game.js","js/core/land.js","js/core/rng.js","js/data.js","js/icons.js","js/main.js","js/render.js","js/save/codec.js","js/save/store.js","js/scene.js","js/ui.js","js/world.js","manifest.webmanifest","offline.css","offline.js","style.css"];
// 機内用の入れ物だけで動く部品。端末に全部入ったかを確かめて、最初の画面に出す。
// CACHE と FILES は tools/offline.mjs が先頭に書き足す
const note = document.createElement('p'); note.id = 'offline'; note.setAttribute('role', 'status');
const say = t => { note.textContent = t; };
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// ホーム画面から開いたときと、Safariで開いたときは、セーブの置き場が別になる。Safariでは遊ばせず、追加の仕方だけを出す
document.getElementById('cover').append(note);
if (!installed) { document.getElementById('cover').classList.add('setup'); say('Safariの「共有」から\n「ホーム画面に追加」を選び、\nできたアイコンから\n開いてください。'); }
else prepare();

async function prepare() {
  say('端末に入れています…');
  try {
    navigator.storage?.persist?.().catch(() => {});
    const reg = await limit(navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }), 60000); // まれに、返事が来ないまま止まる
    const waiting = () => say('新しい版が入りました。\n一度閉じて開き直すと切り替わります。');
    reg.addEventListener('updatefound', () => { const w = reg.installing, old = !!reg.active; w.addEventListener('statechange', () => { if (w.state === 'installed' && old) waiting(); }); });
    const first = reg.active ? null : reg.installing, failed = new Promise((_, no) => first?.addEventListener('statechange', () => { if (first.state === 'redundant') no(new Error('install')); }));
    if (!reg.active && !reg.waiting && (!first || first.state === 'redundant')) throw new Error('install'); // 見張る前に、もう失敗していた
    await limit(Promise.race([navigator.serviceWorker.ready, failed]), 60000);
    // 「入ったはず」で終わらせず、1つずつ有るかを見る。欠けていれば入れ直す
    const c = await caches.open(CACHE), has = async () => (await Promise.all(FILES.map(f => c.match(f, { ignoreVary: true })))).every(Boolean);
    if (!await has()) { await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); if (!await has()) throw new Error('missing'); }
    if (reg.waiting) waiting(); else say('準備できました。\n通信なしでも遊べます。');
  // 準備の途中で閉じると、開き直すだけでは止まったままのことがある（WebKit）。アプリごと終了すれば最初からやり直せる
  } catch { say('まだ通信なしでは遊べません。\nつながる所でアプリを終了し、\nもう一度開いてください。'); }
}
function limit(p, ms) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]); }
