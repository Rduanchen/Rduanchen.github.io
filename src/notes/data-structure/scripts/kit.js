/* 各章動畫共用的積木 */

export const box = (id, x, y, t, o = {}) => ({ id, k: 'box', x, y, t, ...o });
export const circle = (id, x, y, t, o = {}) => ({ id, k: 'circle', x, y, t, ...o });
export const label = (id, x, y, t, o = {}) => ({ id, k: 'text', x, y, t, ...o });
export const ptr = (id, x, y, t, o = {}) => ({ id, k: 'ptr', x, y, t, ...o });
export const edge = (id, a, b, o = {}) => ({ id, k: 'edge', a, b, ...o });
export const region = (id, x, y, w, h, t, o = {}) => ({ id, k: 'rect', x, y, w, h, t, ...o });
export const line = (id, pts, o = {}) => ({ id, k: 'path', pts, ...o });

export const num = (s, fallback) => {
  const x = Number(String(s).trim());
  return String(s).trim() !== '' && Number.isFinite(x) ? Math.trunc(x) : fallback;
};
export const parseList = (s, max = 12) => String(s).split(/[,\s，、]+/).filter(Boolean).map(Number).filter(Number.isFinite).slice(0, max);
export const rng = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/*
 * 一排陣列格子。格子本身固定（id = `${p}c${i}`），值是另一個元素（id 由 key 決定），
 * 所以搬移、交換時值會「滑過去」。
 */
export function array(p, values, { x = 40, y = 100, w = 48, h = 40, gap = 4, index = 0, keys, cells = true, title } = {}) {
  const out = [];
  const cx = (i) => x + i * (w + gap) + w / 2;
  if (title) out.push(label(`${p}title`, x, y - h / 2 - 12, title, { anchor: 'start', bold: true }));
  values.forEach((val, i) => {
    if (cells) out.push(box(`${p}c${i}`, cx(i), y, '', { w, h, c: 'cell', sub: index === false ? undefined : i + index }));
    if (val !== null && val !== undefined && val !== '') out.push(box(keys?.[i] ?? `${p}v${i}`, cx(i), y, val, { w: w - 8, h: h - 8 }));
  });
  return out;
}
export const cellX = (i, { x = 40, w = 48, gap = 4 } = {}) => x + i * (w + gap) + w / 2;

/*
 * 二元樹版面：以中序決定 x、深度決定 y。
 * root 節點形如 { id, left, right }。回傳 Map(id → {x, y, node, depth, parent})
 */
export function layoutBinary(root, { x = 0, width = 760, top = 34, gapY = 62 } = {}) {
  const order = [];
  const walk = (n, depth, parent) => {
    if (!n) return;
    walk(n.left, depth + 1, n);
    order.push({ node: n, depth, parent });
    walk(n.right, depth + 1, n);
  };
  walk(root, 0, null);
  const step = Math.min(64, width / (order.length + 1));
  const start = x + (width - step * (order.length - 1)) / 2;
  return new Map(order.map((o, i) => [o.node.id, { ...o, x: start + i * step, y: top + o.depth * gapY }]));
}

/* 一般樹版面：葉節點由左到右排開，父節點置中。節點形如 { id, kids: [] } */
export function layoutTree(root, { x = 0, width = 760, top = 34, gapY = 70 } = {}) {
  const leaves = [];
  const collect = (n) => (n.kids?.length ? n.kids.forEach(collect) : leaves.push(n));
  collect(root);
  const step = width / leaves.length;
  const pos = new Map();
  const place = (n, depth, parent) => {
    n.kids?.forEach((k) => place(k, depth + 1, n));
    const px = n.kids?.length ? (pos.get(n.kids[0].id).x + pos.get(n.kids.at(-1).id).x) / 2 : x + step * (leaves.indexOf(n) + 0.5);
    pos.set(n.id, { node: n, x: px, y: top + depth * gapY, depth, parent });
  };
  place(root, 0, null);
  return pos;
}

/* 完全二元樹（heap）第 i 個位置（1-based） */
export function heapPos(i, { width = 760, top = 30, gapY = 56 } = {}) {
  const d = Math.floor(Math.log2(i));
  const k = i - 2 ** d;
  return { x: (width / 2 ** d) * (k + 0.5), y: top + d * gapY };
}
