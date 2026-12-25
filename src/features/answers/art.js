import { $ } from '../../core/dom.js';
import { t, lang } from '../../core/i18n.js';
export const books = [
  { subtitle: 'THE BOOK OF ANSWERS', shade: '#422441', light: '#995673', gold: '#f4c582' },
  { subtitle: 'THE BOOK OF THE MOON', shade: '#203451', light: '#6481ab', gold: '#cedff2' },
  { subtitle: 'TAROT WISDOM', shade: '#62222d', light: '#b45344', gold: '#edad60' },
  { subtitle: 'EASTERN WISDOM', shade: '#17423d', light: '#528a71', gold: '#dfc382' },
  { subtitle: 'THE BOOK OF THOUGHT', shade: '#563725', light: '#ad7651', gold: '#f5d19c' },
  { subtitle: 'LITERARY ANSWERS', shade: '#4b2d59', light: '#a277a8', gold: '#f3d39e' },
  { subtitle: 'CINEMA ANSWERS', shade: '#144056', light: '#50889e', gold: '#ffd293' },
];
const tau = Math.PI * 2;
const pathCache = new Map();
function rng(k) {
  return () => (k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function gradient(c, x, y, X, Y, colors) {
  const g = c.createLinearGradient(x, y, X, Y);
  colors.forEach((s, j) => g.addColorStop(j / (colors.length - 1), s));
  return g;
}
function stroke(c, path, w = 1, fill = false) {
  let p = pathCache.get(path);
  if (!p) {
    p = new Path2D(path);
    pathCache.set(path, p);
  }
  c.lineWidth = w;
  if (fill) c.fill(p);
  else c.stroke(p);
}
function circle(c, r, w = 1, x = 0, y = 0, fill = false) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.lineWidth = w;
  fill ? c.fill() : c.stroke();
}
function star(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(r / 10, r / 10);
  stroke(c, 'M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12', 1, true);
  c.restore();
}
let leatherTile = null;
function getLeatherTile() {
  if (leatherTile) return leatherTile;
  const tile = document.createElement('canvas');
  const size = 192;
  tile.width = tile.height = size;
  const tc = tile.getContext('2d');
  const r = rng(72);
  tc.globalAlpha = 0.22;
  for (let j = 0; j < 2600; j++) {
    tc.fillStyle = r() > 0.5 ? '#ffe4ba' : '#06000b';
    tc.fillRect(r() * size, r() * size, 1 + 3.6 * r(), 0.8 + 2.2 * r());
  }
  tc.globalAlpha = 1;
  const im = tc.getImageData(0, 0, size, size);
  const p = im.data;
  const nr = rng(103);
  for (let k = 0; k < p.length; k += 4) {
    const n = (nr() + nr() - 1) * 42;
    const v = n >= 0 ? 255 : 0;
    const a = Math.min(255, Math.round(Math.abs(n) * 1.45));
    if (a > p[k + 3]) {
      p[k] = v ? 255 : 8;
      p[k + 1] = v ? 236 : 4;
      p[k + 2] = v ? 204 : 12;
      p[k + 3] = a;
    }
  }
  tc.putImageData(im, 0, 0);
  leatherTile = tile;
  return tile;
}
function heavens(b) {
  const c = $('bookSky').getContext('2d'),
    r = rng(80);
  c.clearRect(0, 0, 1500, 950);
  c.save();
  c.translate(750, 467);
  c.strokeStyle = c.fillStyle = books[b].gold;
  c.globalAlpha = 0.16;
  for (let j of [459, 465, 488, 626, 635]) circle(c, j, 1.2);
  for (let j = 0; j < 180; j++) {
    c.rotate(tau / 180);
    stroke(c, 'M0 -489 V' + (j % 5 ? -482 : -466), 1.5);
    if (j % 15 === 0) {
      star(c, 0, -525, 17);
      stroke(c, 'M0 -538 V-626');
    }
  }
  c.rotate(0.31);
  c.scale(1, 0.29);
  circle(c, 840, 2);
  c.restore();
  c.fillStyle = books[b].gold;
  for (let k = 0; k < 320; k++) {
    c.globalAlpha = 0.1 + r() * 0.53;
    star(c, r() * 1500, r() * 930, k % 28 ? 1 + r() * 2 : 5 + r() * 6);
  }
  c.globalAlpha = 1;
}
function emblem(c, book, ink = false) {
  c.save();
  const r = rng(459);
  circle(c, 201, 2);
  circle(c, 194, 1);
  circle(c, 150, 1.4);
  circle(c, 144, 1);
  c.save();
  for (let j = 0; j < 120; j++) {
    c.rotate(tau / 120);
    stroke(c, 'M0 -195V' + (j % 5 ? -189 : -178), j % 5 ? 1 : 2);
    if (j % 10 === 0) star(c, 0, -164, j % 30 ? 7 : 12);
    else if (j % 2 === 0) circle(c, 1.7, 1, 0, -164, true);
  }
  c.restore();
  for (let k = 0; k < 45; k++) {
    const a = r() * tau,
      d = 99 + r() * 38;
    star(c, Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 4);
  }
  if (book === 0) {
    c.save();
    for (let j = 0; j < 48; j++) {
      c.rotate(tau / 48);
      stroke(c, 'M0 -67 L0 ' + (j % 6 === 0 ? -136 : j % 2 ? -92 : -111), j % 2 ? 1.2 : 2.3);
      if (j % 6 === 0) {
        stroke(c, 'M-6 -78L0 -127L6 -78L0 -84Z', 1.2, true);
        circle(c, 3, 1, 0, -135, true);
      }
    }
    c.restore();
    circle(c, 61, 2);
    circle(c, 56);
    stroke(c, 'M-53 0Q0 -52 53 0Q0 52 -53 0Z', 3);
    stroke(c, 'M-45 -9Q0 -53 45 -9M-45 9Q0 53 45 9', 1.4);
    circle(c, 22, 2);
    circle(c, 17, 1, 0, 0, true);
    c.save();
    c.fillStyle = ink ? '#f9e7c6' : books[book].shade;
    star(c, 0, 0, 13);
    c.restore();
  } else if (book === 1) {
    stroke(c, 'M37 -102A108 108 0 1 0 76 76A97 97 0 0 1 37 -102', 1, true);
    star(c, 54, -16, 39);
    star(c, 6, -64, 11);
    star(c, 93, 31, 9);
    for (let k = 0; k < 3; k++)
      stroke(c, 'M-112 ' + (104 + 9 * k) + 'q28 -10 56 0t56 0t56 0t56 0', 1.5);
  } else if (book === 2) {
    for (const a of [-0.29, 0.29, 0]) {
      c.save();
      c.rotate(a);
      c.fillStyle = ink ? '#f9e7c6' : books[book].shade;
      c.fillRect(-64, -99, 128, 198);
      c.lineWidth = 3;
      c.strokeRect(-64, -99, 128, 198);
      c.lineWidth = 1;
      c.strokeRect(-57, -92, 114, 184);
      c.restore();
    }
    stroke(c, 'M0 -76L43 0 0 76 -43 0Z', 2);
    circle(c, 28);
    star(c, 0, 0, 28);
    for (let y of [-73, 73]) for (let x of [-41, 41]) star(c, x, y, 8);
  } else if (book === 3) {
    circle(c, 88, 2);
    circle(c, 78);
    for (let j = 0; j < 8; j++) {
      c.save();
      c.rotate((tau * j) / 8);
      for (let k = 0; k < 3; k++) {
        const y = -101 - k * 11;
        if (j & (1 << k)) {
          c.fillRect(-30, y, 24, 6);
          c.fillRect(6, y, 24, 6);
        } else c.fillRect(-30, y, 60, 6);
      }
      c.restore();
    }
    stroke(c, 'M0 -63 A63 63 0 0 0 0 63A31.5 31.5 0 0 0 0 0A31.5 31.5 0 0 1 0 -63', 1, true);
    circle(c, 63, 2);
    circle(c, 8, 1, 0, -31, true);
    c.save();
    c.fillStyle = ink ? '#f9e7c6' : books[book].shade;
    circle(c, 8, 1, 0, 31, true);
    c.restore();
  } else if (book === 5) {
    stroke(c, 'M-64 59Q-67 -59 95 -102Q92 -58 71 -23L47 -15 63 -11Q20 53 -64 59Z', 3);
    stroke(c, 'M-97 100Q-13 -13 75 -84', 6);
    for (let j = 0; j < 9; j++) {
      const x = -48 + j * 14,
        y = 32 - 14 * j;
      stroke(c, 'M' + x + ' ' + y + 'l' + (3 + j * 0.5) + ' ' + (-24 + Math.abs(4 - j) * 3), 2);
      if (j < 7)
        stroke(c, 'M' + (x + 5) + ' ' + (y + 9) + 'l' + (29 - Math.abs(3 - j) * 4) + ' -4', 2);
    }
    stroke(c, 'M-83 93Q34 44 20 76Q4 106 -44 106Q-76 106 -20 99T83 72', 2.6);
    star(c, -89, -32, 15);
    star(c, -27, -92, 10);
  } else if (book === 6) {
    circle(c, 101, 5);
    circle(c, 93, 2);
    circle(c, 15, 4);
    circle(c, 6, 1, 0, 0, true);
    for (let j = 0; j < 5; j++) {
      circle(c, 26, 2, 0, -59, true);
      c.rotate(tau / 5);
    }
    stroke(c, 'M-13 100Q59 100 113 69M-4 112Q57 113 119 81', 3);
    star(c, 86, -89, 19);
    star(c, -105, 62, 11);
  } else {
    for (let k = -1; k <= 1; k++) {
      c.save();
      c.rotate(k * 0.86);
      c.scale(0.49, 1);
      circle(c, 124, 3);
      c.restore();
    }
    circle(c, 46, 2);
    star(c, 0, 0, 33);
    circle(c, 8, 1, 0, -124, true);
    circle(c, 8, 1, 0, 124, true);
  }
  c.restore();
}
export function cover(index, canvas = $('bookBinding'), mini = false) {
  const c = canvas.getContext('2d'),
    book = books[index],
    r = rng(72),
    gold = book.gold;
  c.save();
  c.scale(canvas.width / 768, canvas.height / 1024);
  c.clearRect(0, 0, 768, 1024);
  const light = c.createRadialGradient(260, 217, 3, 450, 505, 720);
  light.addColorStop(0, book.light);
  light.addColorStop(0.53, book.shade);
  light.addColorStop(1, '#100e16');
  c.fillStyle = light;
  c.fillRect(0, 0, 768, 1024);
  c.fillStyle = gradient(c, 0, 0, 89, 0, [
    '#05020ae0',
    '#ffdab542',
    '#fff6c81c',
    '#24112466',
    '#090609ac',
    '#fffac140',
    '#00000000',
  ]);
  c.fillRect(0, 0, 89, 1024);
  for (const y of [100, 157, 860, 917]) {
    c.fillStyle = gradient(c, 0, y, 0, y + 31, [
      '#08000a75',
      '#f6ddaf42',
      '#1c0c2299',
      '#05020500',
    ]);
    c.fillRect(0, y, 56, 31);
    c.fillStyle = gold;
    c.fillRect(6, y + 8, 45, 2);
  }
  c.save();
  c.globalAlpha = mini ? 0.42 : 0.62;
  c.fillStyle = c.createPattern(getLeatherTile(), 'repeat');
  c.fillRect(0, 0, 768, 1024);
  c.restore();
  const foil = gradient(c, 123, 71, 729, 941, [
    '#906436',
    gold,
    '#fff1c1',
    gold,
    '#b48353',
    gold,
    '#fff1bf',
    '#b68b55',
  ]);
  c.strokeStyle = c.fillStyle = foil;
  c.shadowColor = '#150913';
  c.shadowOffsetY = 3;
  c.shadowBlur = 2;
  for (const j of [0, 7, 21]) {
    c.lineWidth = j ? 1.7 : 4;
    c.strokeRect(94 + j, 38 + j, 636 - 2 * j, 948 - 2 * j);
  }
  for (let x of [115, 709])
    for (let y of [59, 965]) {
      c.save();
      c.translate(x, y);
      c.scale(x === 115 ? 1 : -1, y === 59 ? 1 : -1);
      stroke(
        c,
        'M0 140Q0 70 61 60Q71 0 140 0M0 100L32 100Q35 35 100 32L100 0M9 9H64Q9 20 9 64Z',
        2.3,
      );
      stroke(c, 'M11 11Q55 11 43 43Q11 55 11 11Z', 2, true);
      star(c, 73, 73, 17);
      star(c, 123, 25, 13);
      star(c, 25, 123, 13);
      circle(c, 6, 2, 56, 56);
      for (let k = 0; k < 5; k++) {
        circle(c, 2.5, 1, 160 + k * 13, 12, true);
        circle(c, 2.5, 1, 12, 160 + k * 13, true);
      }
      c.restore();
    }
  c.save();
  c.translate(412, 443);
  c.strokeStyle = c.fillStyle = gradient(c, -180, -210, 155, 195, [
    gold,
    '#fff2b7',
    gold,
    '#c29456',
    '#fff2cb',
    gold,
  ]);
  c.shadowBlur = 0;
  c.shadowOffsetY = 1;
  for (let j = 0; j < 90; j++) {
    const x = r() * 500 - 250,
      y = r() * 450 - 225;
    if (Math.hypot(x, y) > 209) star(c, x, y, r() * 6 + 1);
  }
  if (mini) {
    c.translate(0, 58);
    c.scale(1.27, 1.27);
  }
  emblem(c, index);
  c.restore();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const title = (str, y, size, gap, family = 'Georgia,serif') => {
    c.font = '500 ' + size + 'px ' + family;
    const a = Array.from(str),
      width = a.reduce((n, v) => n + c.measureText(v).width, 0) + (a.length - 1) * gap;
    let x = 412 - width / 2;
    for (const v of a) {
      const w = c.measureText(v).width;
      c.fillText(v, x + w / 2, y);
      x += w + gap;
    }
  };
  title('ARCANA', 158, 34, 13);
  star(c, 412, 207, 13);
  if (mini) {
    star(c, 412, 821, 26);
    star(c, 338, 821, 12);
    star(c, 486, 821, 12);
  } else {
    star(c, 412, 686, 10);
    const name = t().answers.volumes[index];
    title(
      name,
      773,
      lang === 'zh' ? (name.length > 4 ? 62 : 72) : 44,
      lang === 'zh' ? 10 : 1,
      '"Songti SC","Noto Serif CJK SC",serif',
    );
    title(
      lang === 'zh'
        ? book.subtitle
        : ['CLASSIC', 'VOL. I', 'VOL. II', 'VOL. III', 'VOL. IV', 'VOL. V', 'VOL. VI'][index],
      856,
      21,
      4,
    );
  }
  stroke(c, 'M285 909H384M440 909H539', 2);
  star(c, 412, 909, 15);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.strokeStyle = '#ffe7b83f';
  c.lineWidth = 5;
  c.strokeRect(3, 3, 761, 1016);
  c.restore();
  if (mini) return;
  const ink = $('bookInk').getContext('2d');
  ink.clearRect(0, 0, 520, 520);
  ink.save();
  ink.translate(260, 260);
  ink.scale(1.17, 1.17);
  ink.fillStyle = ink.strokeStyle = '#886335';
  emblem(ink, index, true);
  ink.restore();
  heavens(index);
}
let cachedGrainUrl = '';
export function paperTexture() {
  if (!cachedGrainUrl) {
    const grain = document.createElement('canvas');
    const size = 128;
    grain.width = grain.height = size;
    const gc = grain.getContext('2d');
    const im = gc.createImageData(size, size);
    const p = im.data;
    const r = rng(9);
    for (let k = 0; k < p.length; k += 4) {
      const v = Math.max(0, Math.min(255, Math.round(187 + (r() + r() - 1) * 195)));
      p[k] = p[k + 1] = p[k + 2] = v;
      p[k + 3] = 255;
    }
    gc.putImageData(im, 0, 0);
    cachedGrainUrl = 'url(' + grain.toDataURL() + ')';
  }
  $('answersView').style.setProperty('--grain', cachedGrainUrl);
}
