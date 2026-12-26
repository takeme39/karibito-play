const CACHE = "karibito-fae398460f3e", FILES = ["./","art/futago.png","art/hero.json","art/kenshi.png","art/kitsune.png","art/map.jpg","art/master.png","art/michi.jpg","art/minarai.png","art/nushi.png","art/ojika.png","art/ookami.png","art/props.png","art/shishi.png","art/smith.png","art/usagi.png","art/world/0.jpg","art/world/1.jpg","art/world/10.jpg","art/world/2.jpg","art/world/3.jpg","art/world/4.jpg","art/world/5.jpg","art/world/6.jpg","art/world/7.jpg","art/world/8.jpg","art/world/9.jpg","art/yamaneko.png","fonts/OFL.txt","fonts/fonts.css","icons/180.png","icons/192.png","icons/512.png","js/audio/notes.js","js/audio/sfx.js","js/audio/synth.js","js/core/field.js","js/core/game.js","js/core/land.js","js/core/rng.js","js/data.js","js/icons.js","js/main.js","js/render.js","js/save/codec.js","js/save/store.js","js/scene.js","js/ui.js","js/world.js","manifest.webmanifest","offline.css","offline.js","style.css"];
// 機内用。ゲームの全ファイルを端末に入れ、通信なしで開けるようにする。
// CACHE と FILES は tools/offline.mjs が先頭に書き足す。中身が変わると CACHE の名前も変わる
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))))); // 1つでも取れなければ入れ替えない
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => n.startsWith('karibito-') && n !== CACHE).map(n => caches.delete(n))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true, ignoreVary: true })).then(r => r ?? fetch(e.request)));
});
