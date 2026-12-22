import { nodes, cols, rows } from './tree.js';

const $ = id => document.getElementById(id);

/* The tree: point at a body, trace it back up to the line. */
const shapes = {
  wide: { w: 1240, h: 430, at: (c, r) => [8 + c / cols * 1224, r / rows * 422] },
  tall: { w: 340, h: 640, at: (c, r) => [r / rows * 334, 5 + c / cols * 630] },
};
// On the tall drawing the root sits on the line, at the top of its own riser.
const spot = (name, i) => {
  const [, p, c, r, bar] = nodes[i], { at } = shapes[name];
  return p < 0 && name === 'tall' ? [at(0, bar)[0], 0] : at(c, r);
};
const chain = i => { const out = [i]; while (nodes[i][1] >= 0) out.push(i = nodes[i][1]); return out; };

function draw(i) {
  const up = chain(i);
  for (const [name, { at }] of Object.entries(shapes)) {
    const svg = document.querySelector('.tree.' + name), pts = [];
    up.forEach((k, n) => {
      const c = nodes[k][2];
      if (n) {
        const from = nodes[up[n - 1]], bar = nodes[k][4];
        const onLine = name === 'tall' && nodes[k][1] < 0;
        if (onLine || from[2] !== c) pts.push(at(from[2], bar));
        if (!onLine && from[2] !== c) pts.push(at(c, bar));
      }
      pts.push(spot(name, k));
    });
    svg.querySelector('.trace').setAttribute('d', 'M' + pts.map(p => p.join(' ')).join('L'));
    svg.querySelector('.stops').setAttribute('d', up.map(k => `M${spot(name, k).join(' ')}h0`).join(''));
  }
}

const drawn = () => document.querySelector('.tree.tall').getClientRects().length ? 'tall' : 'wide';
function label(i) {
  const name = drawn(), [x, y] = spot(name, i), { w, h } = shapes[name], tag = $('tag'), box = $('drawing');
  tag.textContent = nodes[i][0];
  tag.hidden = false;
  tag.style.left = Math.max(0, Math.min(x / w * box.clientWidth + 12, box.clientWidth - tag.offsetWidth)) + 'px';
  tag.style.top = y / h * box.clientHeight + 10 + 'px';
}
let shown = -1;
function show(i) {
  if (i === shown) return;
  shown = i;
  draw(i);
  label(i);
  const [first, ...rest] = chain(i).map(k => nodes[k][0]);
  const p = document.createElement('p'), ol = document.createElement('ol');
  p.textContent = first;
  for (const name of rest) ol.append(Object.assign(document.createElement('li'), { textContent: name }));
  $('traced').replaceChildren(p, ...(rest.length ? [ol] : []));
}

function nearest(e) {
  const name = drawn();
  const { w, h } = shapes[name], box = document.querySelector('.tree.' + name).getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width * w, y = (e.clientY - box.top) / box.height * h;
  let best = 0, least = Infinity;
  nodes.forEach((_, i) => { const [a, b] = spot(name, i), d = (a - x) ** 2 + (b - y) ** 2; if (d < least) { least = d; best = i; } });
  return best;
}
const find = text => nodes.findIndex(n => n[0].toLowerCase() === text.trim().toLowerCase());

$('drawing').addEventListener('pointermove', e => e.pointerType === 'mouse' && show(nearest(e)));
$('drawing').addEventListener('click', e => show(nearest(e)));
$('bodies').append(...nodes.map(n => new Option(n[0])));
$('body').addEventListener('input', e => { const i = find(e.target.value); if (i >= 0) show(i); });
for (const name of ['Gram Sabha', 'Reserve Bank of India', 'Department of Defence Production', 'Indian Space Research Organisation']) {
  const i = nodes.findIndex(n => n[0].startsWith(name));
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  b.addEventListener('click', () => show(i));
  $('picks').append(b);
}
$('finder').hidden = false;
$('traced').removeAttribute('aria-live');
show(nodes.findIndex(n => n[0].startsWith('Gram Sabha')));
$('traced').setAttribute('aria-live', 'polite');

addEventListener('resize', () => label(shown));
document.fonts.ready.then(() => label(shown));

/* risk-gate's default rules, as in its .github/risk-gate.yml. */
const P0 = ['api/**', 'mcp/**', 'auth/**', 'src/design-system/**', 'skills/**', '.opencode/**', 'AGENTS.md', '**/migrations/**'];
const P1 = ['src/**', 'lib/**', 'packages/**', 'internal/**'];
const glob = g => new RegExp('^' + g.replace(/[.]/g, '\\.').replace(/\*\*\//g, '(?:.*/)?').replace(/\*\*/g, '.*') + '$');
export function gate(files) {
  const hit = list => files.flatMap(f => { const g = list.find(g => glob(g).test(f)); return g ? [`${f} matches ${g}`] : []; });
  const p0 = [...hit(P0), ...files.filter(f => f.endsWith('.sql') && !P0.some(g => glob(g).test(f))).map(f => `${f} is SQL`)];
  if (p0.length) return ['P0', 'Blocked until a person reviews it.', p0.join(', ')];
  const p1 = hit(P1);
  if (p1.length) return ['P1', 'A review is suggested, not required.', p1.join(', ')];
  return ['P2', 'Safe to merge on its own.', files.length ? 'No risky path was touched' : 'No files ticked yet'];
}
const parts = $('verdict').children;
$('gate').addEventListener('change', () => {
  gate([...$('gate').querySelectorAll('input:checked')].map(i => i.value)).forEach((t, n) => { parts[n].textContent = t; });
});
$('gate').addEventListener('submit', e => e.preventDefault());

for (const b of document.querySelectorAll('[data-copy]')) {
  b.hidden = false;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); b.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren($(b.dataset.copy)); b.textContent = 'Selected'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1800);
  });
}
