// Tiny DOM helpers and pixel icons.
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' '); if (tag === 'button') e.type = 'button';
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
const cache = new Map();
const DRAWN = { '⬆️': ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '....###....', '....###....', '....###....', '....###....', '...........'], '🧱': ['pppppppppp.', 'pqqqpqqqpq.', 'pqqqpqqqpq.', 'pppppppppp.', 'pqpqqqpqqq.', 'pqpqqqpqqq.', 'pppppppppp.', 'pqqqpqqqpq.', 'pqqqpqqqpq.', 'pppppppppp.', '...........'], '⚙️': ['....##.....', '.##.##.##..', '.########..', '..##..##...', '####..####.', '####..####.', '..##..##...', '.########..', '.##.##.##..', '....##.....', '...........'] };
DRAWN['⬇️'] = [...DRAWN['⬆️']].reverse(); const INK = { '#': '#2A2140', p: '#8f3b34', q: '#d9675a' };
// Emoji drawn small and scaled up, so every icon shares the blocky look.
export function icon(ch, px = 22) {
  if (!cache.has(ch)) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d', { willReadFrequently: true }); g.font = `${Math.round(px * 0.8)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const D = DRAWN[ch]; if (D) { const k = Math.floor(px / 11); D.forEach((r, y) => [...r].forEach((v, x) => { if (INK[v]) { g.fillStyle = INK[v]; g.fillRect(x * k, y * k, k, k); } })); } else if (ch === '🪙') { for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const d = Math.hypot(x - px / 2 + 0.5, y - px / 2 + 0.5) / (px * 0.42); if (d < 1) { g.fillStyle = d > 0.8 ? '#b9791f' : d > 0.62 ? '#ffe9a0' : Math.abs(x - px / 2 + 0.5) < 1.6 && Math.abs(y - px / 2 + 0.5) < 4.6 ? '#b9791f' : '#ffc93c'; g.fillRect(x, y, 1, 1); } } } else g.fillText(ch, px / 2, px / 2 + px * 0.06); const im = g.getImageData(0, 0, px, px); for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 90 ? 255 : 0; g.putImageData(im, 0, 0); cache.set(ch, c.toDataURL()); }
  const e = document.createElement('i'); e.className = 'ic'; e.style.backgroundImage = `url(${cache.get(ch)})`; e.setAttribute('aria-hidden', 'true'); return e;
}
export const img = (src, cls = '') => h('img' + (cls ? '.' + cls : ''), { src, alt: '', draggable: false });

// The heart in two halves. Each half belongs to one friend: how far apart they stand is how far apart the friends are,
// and how full each half is shows how that friend is doing.
const ROWS = ['..111..', '.11111.', '1111111', '1111111', '1111111', '1111111', '.111111', '..11111', '...1111', '....111', '.....11', '......1'], JAG = [0, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, 0];
export function heartSvg(id) {
  const cell = new Map(), side = [[], []]; ROWS.forEach((r, y) => { for (let x = 0; x < 14; x++) { const c = x < 7 ? r[x] : r[13 - x]; if (c === '1') { const s = x < 7 + JAG[y] ? 0 : 1; cell.set(x + ',' + y, s); side[s].push([x, y]); } } });
  const rect = (l, f) => l.map(([x, y]) => `<rect x="${x + 1}" y="${y + 1}" width="1.03" height="1.03" fill="${f}"/>`).join(''); const half = (s) => { const out = [], crack = []; for (let y = -1; y < 13; y++) for (let x = -1; x < 15; x++) { if (cell.get(x + ',' + y) === s) continue; let n = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (cell.get(x + a + ',' + (y + b)) === s) n = true; if (n) (cell.has(x + ',' + y) ? crack : out).push([x, y]); } const col = s ? ['#6C7BFF', '#aab3ff', '#3b3f7a'] : ['#FF7FB0', '#ffc0d8', '#7a3b5e']; const hi = s ? [[9, 2], [10, 2]] : [[2, 2], [3, 2], [2, 3]];
    return `<g class="hh h${s}"><g class="crack">${rect(crack, '#2A2140')}</g>${rect(out, '#2A2140')}${rect(side[s], col[2])}<g clip-path="url(#${id}${s})">${rect(side[s], col[0])}${rect(hi, col[1])}</g></g>`; };
  return `<svg class="heart" viewBox="-5 0 26 14" shape-rendering="crispEdges" aria-hidden="true"><defs>${[0, 1].map((s) => `<clipPath id="${id}${s}"><rect x="-1" y="0" width="18" height="14" class="fill${s}"/></clipPath>`).join('')}</defs>${half(0)}${half(1)}</svg>`;
}
