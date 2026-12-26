// メニューの背景。工房と、夜の修行の場。小さなドットで描いて引きのばす
const { sin, cos, PI, floor, hypot, max, min } = Math, R = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
export function workshop(c, t = 0) {
  const w = c.width = 150, h = c.height = 110, g = c.getContext('2d'), P = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); };
  P(0, 0, w, h, '#2b211f'); for (let y = 0; y < 78; y += 8) for (let x = -(y / 8 % 2) * 8; x < w; x += 16) { const v = R(x, y); P(x, y, 15, 7, v > .66 ? '#4a3a35' : v > .33 ? '#423330' : '#3a2d2b'); P(x, y, 15, 1, '#564540'); }
  P(0, 78, w, 32, '#3a2a22'); for (let x = 0; x < w; x += 21) { P(x, 78, 1, 32, '#2a1d18'); P(x + 1, 78, 20, 1, '#5a4334'); }
  // 炉
  P(6, 26, 44, 56, '#6b5f5a'); P(6, 26, 44, 3, '#8f827b'); for (let y = 30; y < 80; y += 7) for (let x = 6; x < 50; x += 11) P(x + (y % 2) * 4, y, 1, 6, '#544a46'); P(13, 40, 30, 32, '#1c1212'); g.fillStyle = '#1c1212'; g.beginPath(); g.arc(28, 42, 15, PI, 0); g.fill();
  for (let i = 0; i < 15; i++) { const H = 12 + 11 * (.5 + .5 * sin(t * 6 + i * 1.7)) + (i > 3 && i < 11 ? 8 : 0); P(13 + i * 2, 72 - H, 2, H, '#e2501c'); P(13 + i * 2, 72 - H * .66, 2, H * .66, '#ff9a2e'); P(13 + i * 2, 72 - H * .34, 2, H * .34, '#ffe27a'); }
  // 壁の道具
  P(62, 16, 80, 3, '#7a5636'); P(62, 19, 80, 1, '#3f2b1c'); for (const [x, l, f] of [[70, 26, '#9aa6b2'], [82, 20, '#c9a56a'], [94, 30, '#8a97a6'], [107, 18, '#b0643a']]) { P(x, 20, 2, 5, '#5a3a24'); P(x - 2, 25, 6, 2, '#c9a24a'); P(x, 27, 2, l - 7, f); P(x, 27, 1, l - 7, '#e8eef2'); } P(120, 21, 2, 20, '#7a5636'); P(114, 20, 14, 7, '#8f97a0'); P(114, 20, 14, 2, '#c8d0d6');
  // 金床
  const ax = 84, ay = 74; P(ax + 10, ay + 14, 30, 16, '#5a3f2a'); P(ax + 10, ay + 14, 30, 2, '#80603f'); P(ax + 15, ay + 6, 20, 8, '#4a5058'); P(ax + 2, ay, 46, 7, '#6d757f'); P(ax + 2, ay, 46, 2, '#aab3bb'); P(ax - 5, ay + 1, 8, 4, '#6d757f');
  const q = g.createRadialGradient(28, 58, 4, 28, 58, 110); q.addColorStop(0, `rgba(255,150,60,${.5 + .06 * sin(t * 9)})`); q.addColorStop(1, 'rgba(255,120,40,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 9; i++) { const e = (t * .35 + i / 9) % 1; g.globalAlpha = 1 - e; P(26 + sin(i * 3 + t) * 12 + e * 26, 58 - e * 62, 1, 1, '#ffd070'); } g.globalAlpha = 1;
}
export function shrine(c, t = 0) {
  const w = c.width = 150, h = c.height = 110, g = c.getContext('2d'), P = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(floor(x), floor(y), a, b); };
  const S = ['#141a3c', '#1a2450', '#223064', '#2c3f78', '#3a528a', '#4b6698']; S.forEach((f, i) => P(0, i * 11, w, 12, f));
  for (let i = 0; i < 60; i++) { g.globalAlpha = .4 + .6 * (.5 + .5 * sin(t * 2 + i * 1.9)); P(R(i, 1) * w, R(i, 2) * 54, i % 9 ? 1 : 2, 1, i % 5 ? '#fff' : '#ffe9a8'); } g.globalAlpha = 1;
  g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(112, 17, 9, 0, 7); g.fill(); g.fillStyle = '#1a2450'; g.beginPath(); g.arc(108, 15, 8, 0, 7); g.fill();
  for (const [f, b, s, k] of [['#2a3866', 58, .05, 15], ['#1f2a50', 66, .085, 11]]) for (let x = 0; x < w; x++) { const y = b - Math.abs(sin(x * s + b)) * k - R(floor(x / 3), b) * 2; P(x, y, 1, h - y, f); }
  P(0, 74, w, 36, '#27304a'); g.fillStyle = '#4b5876'; g.beginPath(); g.ellipse(75, 93, 66, 17, 0, 0, 7); g.fill(); g.fillStyle = '#5f6e8e'; g.beginPath(); g.ellipse(75, 91, 62, 15, 0, 0, 7); g.fill(); g.strokeStyle = '#46536f'; g.beginPath(); g.ellipse(75, 91, 40, 9, 0, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.beginPath(); g.moveTo(75 + cos(a) * 40, 91 + sin(a) * 9); g.lineTo(75 + cos(a) * 62, 91 + sin(a) * 15); g.stroke(); }
  for (const x of [13, 137]) { P(x - 5, 46, 10, 40, '#8b93a8'); P(x - 5, 46, 3, 40, '#b4bccd'); P(x + 2, 46, 3, 40, '#626b82'); P(x - 8, 42, 16, 5, '#a4acbf'); P(x - 8, 84, 16, 5, '#7b849b'); for (let i = 0; i < 7; i++) { const H = 6 + 5 * (.5 + .5 * sin(t * 7 + i * 1.8 + x)) + (i > 1 && i < 5 ? 5 : 0); P(x - 7 + i * 2, 42 - H, 2, H, '#e2501c'); P(x - 7 + i * 2, 42 - H * .6, 2, H * .6, '#ffb03e'); P(x - 7 + i * 2, 42 - H * .28, 2, H * .28, '#fff0a0'); }
    const q = g.createRadialGradient(x, 38, 2, x, 38, 60); q.addColorStop(0, `rgba(255,160,70,${.5 + .06 * sin(t * 8 + x)})`); q.addColorStop(1, 'rgba(255,140,60,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
  void hypot; void max; void min;
}
