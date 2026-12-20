import { box, circle, label, ptr, edge, line, region, layoutBinary, layoutTree, parseList, num, randInt, shuffle } from '../kit.js';
import { esc } from '../engine.js';

/* ── 一般樹的範例 ── */
const T = (id, t, ...kids) => ({ id, t, kids });
const demoTree = () => T('A', 'A', T('B', 'B', T('E', 'E'), T('F', 'F', T('J', 'J'))), T('C', 'C', T('G', 'G')), T('D', 'D', T('H', 'H'), T('I', 'I')));

const flat = (root) => {
  const list = [], parent = {}, by = {};
  const walk = (n, p) => { list.push(n); by[n.id] = n; parent[n.id] = p; n.kids.forEach((k) => walk(k, n)); };
  walk(root, null);
  return { list, parent, by };
};
const depthOf = (f, n) => (f.parent[n.id] ? 1 + depthOf(f, f.parent[n.id]) : 0);
const heightOf = (n) => (n.kids.length ? 1 + Math.max(...n.kids.map(heightOf)) : 0);
const subtree = (n) => [n, ...n.kids.flatMap(subtree)];

function treeItems(root, { colors = {}, width = 760, top = 34, gapY = 68, click, labelFor, subFor, badges = {} } = {}) {
  const pos = layoutTree(root, { width, top, gapY });
  const items = [];
  for (const [id, p] of pos) {
    items.push(circle(id, p.x, p.y, labelFor ? labelFor(p.node) : p.node.t, { r: 19, c: colors[id], click, sub: subFor?.(p.node), badge: badges[id], aria: `節點 ${p.node.t}` }));
    if (p.parent) items.push(edge('e' + id, p.parent.id, id, { c: colors['e' + id] }));
  }
  return items;
}

/* ── 樹的名詞 ── */
const terms = {
  options: [{ key: 'm', label: '點節點後標出', choices: [['info', '家族關係'], ['anc', '祖先'], ['desc', '子樹（後代）']] }],
  size: [760, 300],
  noReset: true,
  intro: '👆 <b>點任一個節點</b>，看它的父母、子女、兄弟、深度、高度、分支度。',
  init: () => ({ sel: null }),
  view(s, v) {
    const root = demoTree(), f = flat(root), colors = {};
    if (s.sel) {
      const n = f.by[s.sel];
      const p = f.parent[n.id];
      if (v.m === 'anc') for (let a = n; a; a = f.parent[a.id]) { colors[a.id] = a === n ? 'hl' : 'pur'; if (f.parent[a.id]) colors['e' + a.id] = 'hl'; }
      else if (v.m === 'desc') subtree(n).forEach((d) => { colors[d.id] = d === n ? 'hl' : 'ok'; if (d !== n) colors['e' + d.id] = 'ok'; });
      else {
        colors[n.id] = 'hl';
        if (p) { colors[p.id] = 'pur'; p.kids.filter((k) => k !== n).forEach((k) => { colors[k.id] = 'a'; }); }
        n.kids.forEach((k) => { colors[k.id] = 'ok'; });
      }
    }
    return treeItems(root, { colors, click: true });
  },
  run() {},
  click(id, v, s, rec) {
    s.sel = id;
    const f = flat(demoTree()), n = f.by[id], p = f.parent[id];
    const names = (a) => (a.length ? a.map((x) => x.t).join('、') : '無');
    const anc = [];
    for (let a = n; a; a = f.parent[a.id]) anc.push(a);
    const rows = [
      ['類型', !p ? 'root（根）' : n.kids.length ? 'internal（內部節點）' : 'external / leaf（葉節點）'],
      ['父節點', p ? p.t : '無'], ['子節點', names(n.kids)], ['兄弟 siblings', names(p ? p.kids.filter((k) => k !== n) : [])],
      ['祖先（含自己）', names(anc)], ['後代（含自己）', names(subtree(n))],
      ['分支度 degree（子樹數）', n.kids.length], ['深度 depth（到 root 的距離）', depthOf(f, n)], ['高度 height（到最遠 leaf 的距離）', heightOf(n)],
    ];
    const tip = { info: `黃 = 選取、紫 = 父、綠 = 子、藍 = 兄弟。整棵樹的 degree = 3（A 最多）、高度 = ${heightOf(demoTree())}。`, anc: '講義定義：節點<b>自己也算自己的祖先</b>。紫色路徑就是一條從根到它的 path。', desc: '節點 v 加上它所有後代 = 以 v 為根的<b>子樹 subtree</b>。' }[v.m];
    rec(tip, { tables: [{ title: `節點 ${n.t}`, rows }] });
  },
};

/* ── 樹的表示法（照 Set 5 的圖畫） ── */
/* 範例樹：(B(A, D(C, E), F)) */
const arrow = (id, a, b, o = {}) => edge(id, a, b, { arrow: true, ...o });

const repList = {
  size: [760, 455],
  intro: '上：邏輯樹。中：用 <b>child list</b> 串起來；中間節點的第一格不是資料，而是指向 D 的子 list。下：固定大小的節點。',
  view() {
    const items = [];
    const at = { B: [380, 30], A: [290, 90], D: [380, 90], F: [470, 90], C: [340, 150], E: [420, 150] };
    for (const [k, p] of Object.entries(at)) items.push(circle('t' + k, ...p, k, { r: 17 }));
    for (const e of ['BA', 'BD', 'BF', 'DC', 'DE']) items.push(edge('te' + e, 't' + e[0], 't' + e[1]));
    /* 兩格的 list 節點：x 是左格中心 */
    const cell = (id, x, y, data, next) => items.push(box(id, x, y, data, { w: 40, h: 30, rx: 1 }), box(id + 'n', x + 40, y, next, { w: 40, h: 30, rx: 1 }));
    const xs = [150, 280, 410, 540];
    cell('lB', xs[0], 225, 'B', '•');
    cell('lA', xs[1], 225, 'A', '•');
    cell('lS', xs[2], 225, '•', '•');
    cell('lF', xs[3], 225, 'F', '∅');
    cell('lD', xs[2], 305, 'D', '•');
    cell('lC', xs[2] + 130, 305, 'C', '•');
    cell('lE', xs[2] + 260, 305, 'E', '∅');
    const next = (id, x, y) => items.push(arrow(id, [x + 40, y], [x + 109, y]));
    [0, 1, 2].forEach((i) => next('a' + i, xs[i], 225));
    next('a3', xs[2], 305);
    next('a4', xs[2] + 130, 305);
    items.push(arrow('down', [xs[2], 225], [xs[2], 289], { c: 'ok' }));
    items.push(label('cl1', 300, 196, 'Child List', { sub: true }), label('cl2', 560, 340, 'Child List', { sub: true }));
    /* 節點結構 */
    items.push(label('st', 380, 380, 'degree k 的樹：固定大小的節點', { bold: true }));
    ['Data', 'Child 1', 'Child 2', '…', 'Child k'].forEach((t, i) => items.push(box('f' + i, 200 + i * 90, 415, t, { w: 90, h: 32, rx: 1, c: i ? undefined : 'a' })));
    return items;
  },
  run() {},
};

const repLcrs = {
  size: [760, 375],
  intro: '每個節點只有兩個指標：<span style="color:var(--green)"><b>left child</b></span>（最左邊的孩子）和<span style="color:var(--purple)"><b>right sibling</b></span>（右邊最近的兄弟）。',
  view() {
    const items = [
      box('sd', 380, 28, 'data', { w: 220, h: 28, rx: 1, c: 'a' }),
      box('sl', 325, 56, 'left child', { w: 110, h: 28, rx: 1, c: 'ok' }),
      box('sr', 435, 56, 'right sibling', { w: 110, h: 28, rx: 1, c: 'pur' }),
    ];
    const at = { B: [180, 135], A: [180, 230], D: [360, 230], F: [540, 230], C: [360, 325], E: [540, 325] };
    const child = { B: 'A', D: 'C' }, sib = { A: 'D', D: 'F', C: 'E' };
    for (const [k, [x, y]] of Object.entries(at)) {
      items.push(box(k, x, y, k, { w: 80, h: 26, rx: 1 }));
      items.push(box(k + 'l', x - 20, y + 26, child[k] ? '•' : '∅', { w: 40, h: 26, rx: 1 }));
      items.push(box(k + 'r', x + 20, y + 26, sib[k] ? '•' : '∅', { w: 40, h: 26, rx: 1 }));
      if (child[k]) { const [cx, cy] = at[child[k]]; items.push(arrow('c' + k, [x - 20, y + 26], [cx - 10, cy - 14], { c: 'ok' })); }
      if (sib[k]) { const [sx, sy] = at[sib[k]]; items.push(arrow('s' + k, [x + 20, y + 26], [sx - 41, sy])); }
    }
    return items;
  },
  run() {},
};

const repLinked = {
  size: [760, 435],
  intro: '節點物件存 <b>element</b>、<span style="color:var(--purple)"><b>parent</b></span> 參考、<b>children</b> 序列（sequence，長度依孩子數而定）。',
  view() {
    const items = ['element', 'parent', 'children'].map((t, i) => box('h' + i, 70 + i * 76, 30, t, { w: 76, h: 28, rx: 1, c: ['a', 'pur', 'ok'][i] }));
    const at = { B: [380, 90], A: [150, 250], D: [380, 250], F: [610, 250], C: [270, 400], E: [490, 400] };
    const kids = { B: ['A', 'D', 'F'], D: ['C', 'E'] };
    for (const [k, [x, y]] of Object.entries(at)) {
      items.push(box(k, x - 34, y, k, { w: 34, h: 30, rx: 1, c: 'a' }));
      items.push(box(k + 'p', x, y, k === 'B' ? '∅' : '•', { w: 34, h: 30, rx: 1 }));
      items.push(box(k + 'c', x + 34, y, kids[k] ? '•' : '∅', { w: 34, h: 30, rx: 1 }));
      if (!kids[k]) continue;
      const n = kids[k].length, sy = y + 70;
      kids[k].forEach((c, i) => {
        const cx = x + (i - (n - 1) / 2) * 34, id = k + 'q' + i;
        items.push(box(id, cx, sy, '•', { w: 34, h: 26, rx: 1, c: 'ok' }));
        items.push(arrow('k' + c, [cx, sy], [at[c][0], at[c][1] - 16], { c: 'ok' }));
      });
      items.push(arrow('seq' + k, [x + 34, y], [x + ((n - 1) / 2) * 34, sy - 14]));
    }
    /* parent 指標：[子節點, 起點, 終點, 彎曲] */
    const up = [['A', [150, 235], [328, 90], -45], ['D', [372, 235], [346, 106], -130], ['F', [610, 235], [432, 90], 45], ['C', [270, 385], [328, 250], -35], ['E', [490, 385], [432, 250], 35]];
    for (const [k, a, b, bend] of up) items.push(arrow('p' + k, a, b, { dash: true, bend }));
    items.push(label('sq', 450, 165, 'sequence', { sub: true, anchor: 'start' }));
    return items;
  },
  run() {},
};

const repBinary = {
  size: [760, 375],
  intro: '節點物件存 <b>element</b>、<span style="color:var(--purple)"><b>parent</b></span>、<b>left</b>、<b>right</b>，並實作 <b>Position ADT</b>。沒有的指標為 ∅。',
  view() {
    const items = [];
    const node = (k, x, y, [l, p, e, r], c = []) => items.push(
      box(k + 'l', x - 36, y, l, { w: 28, h: 48, rx: 1, c: c[0] }),
      box(k + 'p', x, y - 12, p, { w: 44, h: 24, rx: 1, c: c[1] }),
      box(k, x, y + 12, e, { w: 44, h: 24, rx: 1, c: c[2] }),
      box(k + 'r', x + 36, y, r, { w: 28, h: 48, rx: 1, c: c[3] }),
    );
    items.push(box('h0', 56, 40, 'left', { w: 52, h: 48, rx: 1, c: 'ok' }), box('h1', 118, 28, 'parent', { w: 72, h: 24, rx: 1, c: 'pur' }), box('h2', 118, 52, 'element', { w: 72, h: 24, rx: 1, c: 'a' }), box('h3', 180, 40, 'right', { w: 52, h: 48, rx: 1, c: 'ok' }));
    const at = { B: [380, 100], A: [230, 215], D: [530, 215], C: [430, 325], E: [630, 325] };
    const kids = { B: ['A', 'D'], D: ['C', 'E'] };
    for (const [k, [x, y]] of Object.entries(at)) node(k, x, y, [kids[k] ? '•' : '∅', k === 'B' ? '∅' : '•', k, kids[k] ? '•' : '∅'], [undefined, undefined, 'a']);
    for (const [k, ks] of Object.entries(kids)) {
      const [x, y] = at[k];
      ks.forEach((c, i) => items.push(arrow('k' + c, [x + (i ? 36 : -36), y], [at[c][0], at[c][1] - 25], { c: 'ok' })));
    }
    const up = [['A', [230, 203], [329, 88], -35], ['D', [530, 203], [431, 88], 35], ['C', [430, 313], [479, 215], -35], ['E', [630, 313], [581, 215], 35]];
    for (const [k, a, b, bend] of up) items.push(arrow('p' + k, a, b, { dash: true, bend }));
    return items;
  },
  run() {},
};

/* ── 深度 ── */
const depthSim = {
  actions: [{ id: 'run', label: '▶ 計算深度', primary: true }],
  code: ['depth(T, v)', '  if T.isRoot(v)', '    return 0', '  else', '    return 1 + depth(T, T.parent(v))'],
  size: [760, 270],
  intro: '👆 <b>點任一節點</b>，從它往上走到 root，算它的 depth（按「計算深度」則從 J 開始）。',
  init: () => ({ sel: 'J', colors: {}, badges: {} }),
  view(s) {
    return treeItems(demoTree(), { colors: s.colors, badges: s.badges, click: true });
  },
  run(a, v, s, rec) { this.click(s.sel, v, s, rec); },
  click(id, v, s, rec) {
    Object.assign(s, { sel: id, colors: {}, badges: {} });
    const f = flat(demoTree());
    const path = [];
    const up = (n) => {
      path.push(n);
      s.colors[n.id] = 'hl';
      const p = f.parent[n.id];
      rec(p ? `${n.t} 不是 root → 1 + depth(${p.t})` : `${n.t} 是 root → 回傳 0`, { line: p ? [3, 4] : [1, 2], hold: 900 });
      s.colors[n.id] = 'a';
      if (p) s.colors['e' + n.id] = 'hl';
      const d = p ? 1 + up(p) : 0;
      s.badges[n.id] = d; s.colors[n.id] = 'pur';
      if (p) rec(`depth(${n.t}) = 1 + depth(${p.t}) = <b>${d}</b>`, { line: 4, hold: 800 });
      return d;
    };
    const d = up(f.by[id]);
    s.colors[path.at(-1).id] = 'ok';
    s.colors[id] = 'hl';
    rec(`depth(${id}) = <b>${d}</b>：${id} 到 root 的距離是 ${d} 條邊（${path.map((n) => n.t).join(' → ')}）。時間 O(d_v)，最壞（樹像一條鏈）O(n)。`);
  },
};

/* ── 高度 ── */
const HEIGHT_CODE = {
  h2: ['height2(T, v)', '  if T.isExternal(v)', '    return 0', '  h = 0', '  for each w in T.children(v)', '    h = max{h, height2(T, w)}', '  return 1 + h'],
  h1: ['height1(T)', '  h = 0', '  for each v in T', '    if T.isExternal(v)', '      h = max{h, depth(T, v)}', '  return h'],
};
const heightSim = {
  options: [{ key: 'a', label: '演算法', choices: [['h2', 'height2（往下遞迴）'], ['h1', 'height1（每個 leaf 各算深度）']] }],
  actions: [{ id: 'run', label: '▶ 計算高度', primary: true }],
  code: (v) => HEIGHT_CODE[v.a],
  size: [760, 270],
  intro: (v) => `👆 <b>點任一節點</b>，算它的 height（按「計算高度」則從 root A 開始）。${v.a === 'h1' ? '<br>這裡的 T 是以所選節點為根的子樹。' : ''}`,
  init: () => ({ sel: 'A', colors: {}, badges: {} }),
  view(s) {
    return treeItems(demoTree(), { colors: s.colors, badges: s.badges, click: true });
  },
  run(a, v, s, rec) { this.click(s.sel, v, s, rec); },
  click(id, v, s, rec) {
    Object.assign(s, { sel: id, colors: {}, badges: {} });
    const f = flat(demoTree()), start = f.by[id];
    let visits = 0, h = 0;
    /* 起點到最遠 leaf 的路徑 */
    const deepest = (n) => (n.kids.length ? [n, ...deepest(n.kids.reduce((m, k) => (heightOf(k) > heightOf(m) ? k : m)))] : [n]);
    const done = (tail) => {
      const path = deepest(start);
      s.colors = {};
      path.forEach((n, k) => { s.colors[n.id] = k === 0 ? 'hl' : k === path.length - 1 ? 'ok' : 'pur'; if (k) s.colors['e' + n.id] = 'hl'; });
      const far = path.length > 1 ? `${id} 到最遠 leaf ${path.at(-1).t} 的距離是 ${h} 條邊（${path.map((n) => n.t).join(' → ')}）` : `${id} 自己就是 leaf，距離是 0`;
      rec(`height(${id}) = <b>${h}</b>：${far}。${tail}`, { line: v.a === 'h2' ? (start.kids.length ? 6 : 2) : 5, vars: { 走訪次數: visits } });
    };
    if (v.a === 'h2') {
      const go = (n) => {
        visits++;
        s.colors[n.id] = 'hl';
        rec(n.kids.length ? `height(${n.t})：要先問每個孩子。` : `${n.t} 是 leaf → height = 0。`, { line: n.kids.length ? [3, 4] : [1, 2], vars: { 走訪次數: visits }, hold: 800 });
        s.colors[n.id] = 'a';
        const r = n.kids.length ? 1 + Math.max(...n.kids.map(go)) : 0;
        s.badges[n.id] = r; s.colors[n.id] = 'ok';
        rec(`height(${n.t}) = ${n.kids.length ? '1 + 孩子中最大的 = ' : ''}<b>${r}</b>`, { line: n.kids.length ? 6 : 2, vars: { 走訪次數: visits }, hold: 800 });
        return r;
      };
      h = go(start);
      return done(`每個節點只走一次 → O(n)（本次 ${visits} 次）。`);
    }
    for (const leaf of subtree(start).filter((n) => !n.kids.length)) {
      s.colors = { [id]: 'a' };
      const path = [leaf];
      while (path.at(-1) !== start) path.push(f.parent[path.at(-1).id]);
      path.forEach((n, k) => { s.colors[n.id] = k === 0 ? 'hl' : 'pur'; if (n !== start) s.colors['e' + n.id] = 'hl'; });
      const d = path.length - 1;
      visits += path.length;
      h = Math.max(h, d);
      s.badges[leaf.id] = d;
      rec(`leaf ${leaf.t}：往上走到 ${id} 的距離 = ${d}，目前 h = ${h}。`, { line: 4, vars: { 走訪次數: visits } });
    }
    done(`共走訪 <b>${visits}</b> 次（共同的祖先會重複走），最壞 <b>O(n²)</b>。`);
  },
};

/* ── 一般樹的走訪 ── */
const paper = () => T('r', '標題', T('1', '1.動機', T('11', '1.1'), T('12', '1.2')), T('2', '2.方法', T('21', '2.1'), T('22', '2.2'), T('23', '2.3')), T('3', '參考'));
const files = () => T('cs', 'cs16/', T('hw', 'homework/', T('h1', 'h1c.pdf'), T('h2', 'h2c.pdf')), T('pg', 'programs/', T('ddr', 'DDR.py'), T('stk', 'Stocks.py'), T('rob', 'Robot.py')), T('todo', 'todo.txt'));
const SIZE = { cs: 0, hw: 0, pg: 0, h1: 3, h2: 2, ddr: 10, stk: 25, rob: 20, todo: 1 };
const general = {
  options: [
    { key: 'm', label: '走訪', choices: [['pre', 'Preorder：印出文件目錄'], ['post', 'Postorder：計算資料夾大小']] },
    { key: 'q', label: '模式', choices: [['watch', '看動畫'], ['quiz', '自己點順序']] },
  ],
  actions: [{ id: 'run', label: '▶ 走訪', primary: true }],
  code: (v) => (v.m === 'pre' ? ['preOrder(v)', '  visit(v)', '  for each child w of v', '    preOrder(w)'] : ['postOrder(v)', '  for each child w of v', '    postOrder(w)', '  visit(v)']),
  size: [760, 260],
  intro: (v) => (v.q === 'quiz' ? `👆 依照 <b>${v.m === 'pre' ? 'preorder' : 'postorder'}</b> 的順序點節點。` : v.m === 'pre' ? 'Preorder：<b>先</b>拜訪自己，再依序拜訪子樹。父一定在子之前。' : 'Postorder：<b>先</b>拜訪子樹，最後才是自己。適合由下往上累計。'),
  init: () => ({ colors: {}, badges: {}, size: {}, k: 0, out: [] }),
  view(s, v) {
    const root = v.m === 'pre' ? paper() : files();
    const items = treeItems(root, { colors: s.colors, badges: s.badges, click: v.q === 'quiz', gapY: 80, subFor: v.m === 'post' ? (n) => (s.size[n.id] !== undefined ? `${s.size[n.id]}K` : SIZE[n.id] ? `${SIZE[n.id]}K` : '') : undefined });
    items.push(label('out', 8, 252, `順序：${s.out.join(' → ')}`, { anchor: 'start', size: 11 }));
    return items;
  },
  order(v) {
    const out = [];
    const go = (n) => { if (v.m === 'pre') out.push(n); n.kids.forEach(go); if (v.m === 'post') out.push(n); };
    go(v.m === 'pre' ? paper() : files());
    return out;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    if (v.q === 'quiz') return rec('重新開始，請點第 1 個。');
    rec('從根開始。');
    let k = 0;
    const go = (n) => {
      s.colors[n.id] = 'a';
      const visit = () => {
        s.badges[n.id] = ++k;
        s.out.push(n.t);
        let note = `第 ${k} 個拜訪：<b>${esc(n.t)}</b>`;
        if (v.m === 'post') {
          const sum = (SIZE[n.id] ?? 0) + n.kids.reduce((t, c) => t + s.size[c.id], 0);
          s.size[n.id] = sum;
          note += n.kids.length ? `。大小 = 孩子相加 ${n.kids.map((c) => s.size[c.id] + 'K').join(' + ')} = <b>${sum}K</b>` : `（${sum}K）`;
        }
        s.colors[n.id] = 'ok';
        rec(note, { line: v.m === 'pre' ? 1 : 3, c: { [n.id]: 'hl' }, hold: 1100 });
      };
      if (v.m === 'pre') visit();
      else rec(n.kids.length ? `到了 ${esc(n.t)}，但要等子樹都做完才能拜訪它。` : `到達葉節點 ${esc(n.t)}。`, { line: [1, 2], c: { [n.id]: 'hl' }, hold: 700 });
      n.kids.forEach(go);
      if (v.m === 'post') visit();
    };
    go(v.m === 'pre' ? paper() : files());
    rec(v.m === 'pre' ? '完成，順序正好是文件的閱讀順序。每個節點一次 → O(n)。' : `完成，整個 cs16/ 共 <b>${s.size.cs}K</b>。O(n)。`);
  },
  click(id, v, s, rec) {
    if (v.q !== 'quiz') return;
    const order = this.order(v);
    const want = order[s.k];
    if (!want) return rec('已經全部點完了，按「走訪」重新開始。');
    if (id !== want.id) return rec(s.colors[id] === 'ok' ? '這個已經拜訪過了。' : `❌ 還不是它。提示：${v.m === 'pre' ? '先自己、再由左到右走子樹。' : '子樹全部拜訪完，才輪到父節點。'}`, { c: { [id]: 'bad' } });
    s.k++;
    s.colors[id] = 'ok';
    s.badges[id] = s.k;
    s.out.push(want.t);
    rec(s.k === order.length ? '🎉 全部正確！' : `✔ 正確，接著點第 ${s.k + 1} 個。`);
  },
};

/* ── 二元樹性質 ── */
const props = {
  options: [{ key: 's', label: '形狀', choices: [['full', '塞滿（n 最大）'], ['chain', '一條鏈（n 最小）'], ['proper', 'proper 且最瘦']] }],
  ranges: [{ key: 'h', label: '高度 h', min: 0, max: 4, value: 3 }],
  size: [760, 300],
  noReset: true,
  init: () => ({}),
  make(v) {
    let id = 0;
    const node = (l = null, r = null) => ({ id: 'b' + id++, left: l, right: r });
    if (v.s === 'full') { const f = (d) => node(d < v.h ? f(d + 1) : null, d < v.h ? f(d + 1) : null); return f(0); }
    if (v.s === 'chain') { const f = (d) => node(d < v.h ? f(d + 1) : null); return f(0); }
    const f = (d) => (d < v.h ? node(f(d + 1), node()) : node());
    return f(0);
  },
  count(root) {
    let n = 0, e = 0;
    const go = (x) => { if (!x) return; n++; if (!x.left && !x.right) e++; go(x.left); go(x.right); };
    go(root);
    return { n, e, i: n - e };
  },
  intro(v) {
    const h = v.h, { n, e, i } = this.count(this.make(v));
    const proper = v.s !== 'chain' || h === 0;
    return `h = ${h}：<b>n = ${n}</b>、外部節點 e = ${e}、內部節點 i = ${i}。<br>一般二元樹：${h + 1} ≤ n ≤ ${2 ** (h + 1) - 1}，1 ≤ e ≤ ${2 ** h}，${h} ≤ i ≤ ${2 ** h - 1}。${proper ? `<br>這是 proper（每個節點 0 或 2 個孩子）：n ≥ 2h+1 = ${2 * h + 1}、e ≥ h+1 = ${h + 1}，而且 <b>e = i + 1</b>（${e} = ${i} + 1）。` : '<br>鏈狀樹不是 proper（有節點只有一個孩子）。'}`;
  },
  view(s, v) {
    const pos = layoutBinary(this.make(v), { gapY: 60 });
    const items = [];
    for (const [id, p] of pos) {
      const leaf = !p.node.left && !p.node.right;
      items.push(circle(id, p.x, p.y, '', { r: 13, c: leaf ? 'ok' : 'a' }));
      if (p.parent) items.push(edge('e' + id, p.parent.id, id));
    }
    for (let d = 0; d <= v.h; d++) items.push(label('lv' + d, 6, 38 + d * 60, `深度 ${d}`, { anchor: 'start', sub: true }));
    return items;
  },
  run() {},
};

/* ── 陣列表示法 ── */
const AT = { 1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'G', 9: 'H', 10: 'K' };
const arrayRep = {
  options: [{ key: 't', label: '樹', choices: [['gen', '一般二元樹'], ['chain', '向右的一條鏈']] }],
  size: [760, 340],
  noReset: true,
  intro: 'Level numbering：根是 1，左孩子 2p、右孩子 2p+1。👆 點節點或陣列格，看父子怎麼用算的找到。',
  init: () => ({ sel: null }),
  view(s, v) {
    const map = v.t === 'gen' ? AT : { 1: 'A', 3: 'B', 7: 'C', 15: 'D' };
    const items = [], s0 = s.sel;
    const color = (p) => (s0 === null ? undefined : p === s0 ? 'hl' : p === Math.floor(s0 / 2) ? 'pur' : Math.floor(p / 2) === s0 ? 'ok' : undefined);
    const pos = (p) => { const d = Math.floor(Math.log2(p)), k = p - 2 ** d; return [(760 / 2 ** d) * (k + 0.5), 30 + d * 62]; };
    for (const [p, t] of Object.entries(map)) {
      const i = +p;
      items.push(circle('n' + i, ...pos(i), t, { r: 17, c: color(i), click: true, top: i, aria: `節點 ${t}，索引 ${i}` }));
      if (i > 1) items.push(edge('e' + i, 'n' + (i >> 1), 'n' + i));
    }
    for (let i = 0; i < 16; i++) items.push(box('a' + i, 30 + i * 46, 300, map[i] ?? '', { w: 42, c: color(i) ?? (map[i] ? undefined : 'ghost'), sub: i, click: i > 0 && !!map[i] }));
    items.push(label('al', 8, 270, '陣列（索引 0 不用）', { anchor: 'start', sub: true }));
    return items;
  },
  run() {},
  click(id, v, s, rec) {
    const i = +id.slice(1);
    const map = v.t === 'gen' ? AT : { 1: 'A', 3: 'B', 7: 'C', 15: 'D' };
    s.sel = i;
    const kid = (j) => (map[j] ? `索引 ${j}（${map[j]}）` : `索引 ${j}（空）`);
    rec(`<b>${map[i]}</b> 在索引 ${i}：父節點 ⌊${i}/2⌋ = ${i > 1 ? `${i >> 1}（${map[i >> 1]}，紫）` : '無'}；左孩子 2×${i} = ${kid(2 * i)}；右孩子 2×${i}+1 = ${kid(2 * i + 1)}。${v.t === 'chain' ? '<br>只有 4 個節點卻用到索引 15：<b>很不平衡的樹用陣列會浪費大量空間</b>（最壞 2ⁿ）。' : ''}`);
  },
};

/* ── 二元樹走訪 / Euler tour ── */
const BT = (id, left = null, right = null) => ({ id, left, right });
const sampleBT = () => BT('A', BT('B', BT('D'), BT('E', BT('H'), BT('I'))), BT('C', BT('F'), BT('G', BT('J'))));
const TR_CODE = {
  pre: ['preOrder(v)', '  visit(v)', '  if v.hasLeft(): preOrder(v.left)', '  if v.hasRight(): preOrder(v.right)'],
  in: ['inOrder(v)', '  if v.hasLeft(): inOrder(v.left)', '  visit(v)', '  if v.hasRight(): inOrder(v.right)'],
  post: ['postOrder(v)', '  if v.hasLeft(): postOrder(v.left)', '  if v.hasRight(): postOrder(v.right)', '  visit(v)'],
  euler: ['eulerTour(v)', '  動作：從左邊經過 v   // = preorder', '  if v.hasLeft(): eulerTour(v.left)', '  動作：從下方經過 v   // = inorder', '  if v.hasRight(): eulerTour(v.right)', '  動作：從右邊經過 v   // = postorder'],
};
function orderOf(root, m) {
  const out = [];
  const go = (n) => { if (!n) return; if (m === 'pre') out.push(n.id); go(n.left); if (m === 'in') out.push(n.id); go(n.right); if (m === 'post') out.push(n.id); };
  go(root);
  return out;
}
const traverse = {
  options: [
    { key: 'm', label: '走訪', choices: [['pre', 'Preorder'], ['in', 'Inorder'], ['post', 'Postorder'], ['euler', 'Euler tour']] },
    { key: 'q', label: '模式', choices: [['watch', '看動畫'], ['quiz', '自己點順序']] },
  ],
  actions: [{ id: 'run', label: '▶ 走訪', primary: true }],
  code: (v) => TR_CODE[v.m],
  size: [760, 330],
  intro: (v) => (v.q === 'quiz' ? (v.m === 'euler' ? 'Euler tour 請切回「看動畫」；練習請選 pre / in / post。' : `👆 依照 <b>${v.m}order</b> 的順序點節點。`) : '按「走訪」。三種走訪的<b>走路路線完全一樣</b>，差別只在<b>什麼時候</b>拜訪節點。'),
  init: () => ({ colors: {}, badges: {}, k: 0, out: [], at: null, trail: [], stack: [] }),
  view(s, v) {
    const pos = layoutBinary(sampleBT(), { gapY: 70, width: 700 });
    const items = [];
    for (const [id, p] of pos) {
      items.push(circle(id, p.x, p.y, id, { r: 18, c: s.colors[id], click: v.q === 'quiz', badge: s.badges[id], aria: `節點 ${id}` }));
      if (p.parent) items.push(edge('e' + id, p.parent.id, id));
    }
    if (s.trail.length > 1) items.push(line('trail', s.trail.map(([id, side]) => { const p = pos.get(id); return [p.x + (side === 0 ? -29 : side === 2 ? 29 : 0), p.y + (side === 1 ? 30 : 0)]; }), { c: 'hl', dash: true }));
    if (s.at) { const [id, side] = s.at, p = pos.get(id); items.push(circle('walker', p.x + (side === 0 ? -29 : side === 2 ? 29 : 0), p.y + (side === 1 ? 30 : 0), '', { r: 7, c: 'hl' })); }
    items.push(label('out', 8, 305, `輸出：${s.out.join(' ')}`, { anchor: 'start', bold: true, size: 14 }));
    items.push(label('stk', 8, 325, `呼叫堆疊：${s.stack.join(' → ')}`, { anchor: 'start', sub: true }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    if (v.q === 'quiz') return rec('重新開始，請點第 1 個。');
    const euler = v.m === 'euler';
    let k = 0;
    rec('從根開始。');
    const act = (n, side) => {
      s.at = [n.id, side];
      s.trail.push([n.id, side]);
      const mine = { pre: 0, in: 1, post: 2 }[v.m] === side;
      if (mine || euler) {
        s.out.push(euler ? n.id + ['左', '下', '右'][side] : n.id);
        if (mine) { s.badges[n.id] = ++k; s.colors[n.id] = 'ok'; }
        if (euler && side === 2) s.colors[n.id] = 'ok';
        rec(euler ? `從<b>${['左邊', '下方', '右邊'][side]}</b>經過 ${n.id}（相當於 ${['preorder', 'inorder', 'postorder'][side]} 的拜訪時機）。` : `拜訪 <b>${n.id}</b>`, { line: euler ? [1, 3, 5][side] : { pre: 1, in: 2, post: 3 }[v.m], hold: 1000 });
      }
    };
    const go = (n) => {
      s.stack.push(n.id);
      if (!s.colors[n.id]) s.colors[n.id] = 'a';
      act(n, 0);
      if (n.left) { go(n.left); s.at = [n.id, 1]; }
      act(n, 1);
      if (n.right) { go(n.right); s.at = [n.id, 2]; }
      act(n, 2);
      s.stack.pop();
    };
    go(sampleBT());
    s.at = null;
    if (euler) s.out = [];
    rec(euler ? '繞完一圈。每個節點被經過三次 → O(n)。preorder / inorder / postorder 都只是 Euler tour 在其中一次「做事」的特例。' : `完成：<b>${s.out.join(' ')}</b>。每個節點拜訪一次 → O(n)。`);
  },
  click(id, v, s, rec) {
    if (v.q !== 'quiz' || v.m === 'euler') return;
    const order = orderOf(sampleBT(), v.m);
    if (s.k >= order.length) return rec('已經完成，按「走訪」重新開始。');
    if (id !== order[s.k]) return rec(`❌ 不是 ${id}。${{ pre: '中 → 左 → 右', in: '左 → 中 → 右', post: '左 → 右 → 中' }[v.m]}，對每棵子樹都一樣。`, { c: { [id]: 'bad' } });
    s.k++;
    s.colors[id] = 'ok';
    s.badges[id] = s.k;
    s.out.push(id);
    rec(s.k === order.length ? '🎉 全部正確！' : `✔ 繼續點第 ${s.k + 1} 個。`);
  },
};

/* ── 算式樹 ── */
function parseExpr(src) {
  const tk = String(src).replace(/×|x(?=\s*[\d(])/g, '*').replace(/−/g, '-').replace(/÷/g, '/').match(/\d+|[a-z]|[+\-*/()]/gi) ?? [];
  let i = 0, id = 0;
  const node = (t, left = null, right = null) => ({ id: 'x' + id++, t, left, right });
  const factor = () => {
    const t = tk[i++];
    if (t === '(') { const e = expr(); if (tk[i++] !== ')') throw new Error('括號不配對'); return e; }
    if (t === undefined || /^[+\-*/)]$/.test(t)) throw new Error('缺少運算元');
    return node(t);
  };
  const term = () => { let l = factor(); while (tk[i] === '*' || tk[i] === '/') { const op = tk[i++]; l = node(op, l, factor()); } return l; };
  const expr = () => { let l = term(); while (tk[i] === '+' || tk[i] === '-') { const op = tk[i++]; l = node(op, l, term()); } return l; };
  const root = expr();
  if (i < tk.length) throw new Error('多了看不懂的符號');
  if (id > 25) throw new Error('算式太長');
  return root;
}
const show = (t) => (t === '*' ? '×' : t === '-' ? '−' : t === '/' ? '÷' : t);
const expr = {
  options: [{ key: 'm', label: '演算法', choices: [['eval', 'evalExp（postorder 求值）'], ['print', 'printExpression（inorder 加括號）']] }],
  inputs: [{ key: 'e', label: '算式', value: '2*(5-1)+3*2', width: 200 }],
  actions: [{ id: 'run', label: '▶ 執行', primary: true }],
  demo: 'run',
  size: [760, 330],
  code: (v) => (v.m === 'eval'
    ? ['evalExp(v)', '  if v.isLeaf()', '    return v.element', '  x = evalExp(v.left)', '  y = evalExp(v.right)', '  ⊕ = v.element', '  return x ⊕ y']
    : ['printExpression(v)', '  if v.isLeaf()', '    print v.element', '  else', '    print "("', '    printExpression(v.left)', '    print v.element', '    printExpression(v.right)', '    print ")"']),
  intro: '內部節點 = 運算子，葉節點 = 運算元。括號的資訊已經藏在樹的形狀裡。',
  init(v) {
    try { return { root: parseExpr(v.e), colors: {}, vals: {}, out: '' }; } catch (e) { return { root: null, err: e.message, colors: {}, vals: {}, out: '' }; }
  },
  view(s) {
    if (!s.root) return [label('err', 380, 150, `算式有誤：${s.err}`, { bold: true })];
    const pos = layoutBinary(s.root, { gapY: 56, width: 720, top: 26 });
    const items = [];
    for (const [id, p] of pos) {
      items.push(circle(id, p.x, p.y, show(p.node.t), { r: 17, c: s.colors[id], badge: s.vals[id] }));
      if (p.parent) items.push(edge('e' + id, p.parent.id, id));
    }
    items.push(label('out', 380, 320, s.out, { bold: true, size: 16 }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    if (!s.root) return rec(`算式有誤：${esc(s.err)}。`);
    rec('依照「先乘除後加減」建好的算式樹。');
    if (v.m === 'eval') {
      const go = (n) => {
        s.colors[n.id] = 'hl';
        if (!n.left) {
          const val = Number.isFinite(Number(n.t)) ? Number(n.t) : null;
          s.colors[n.id] = 'ok';
          rec(val === null ? `葉節點是變數 ${esc(n.t)}，無法求值（請只用數字）。` : `葉節點：回傳 ${val}`, { line: [1, 2], hold: 800 });
          return val;
        }
        rec(`運算子 ${show(n.t)}：要先有左右子樹的值。`, { line: [3, 4], hold: 800 });
        s.colors[n.id] = 'a';
        const x = go(n.left), y = go(n.right);
        const r = x === null || y === null ? null : Math.round({ '+': x + y, '-': x - y, '*': x * y, '/': x / y }[n.t] * 1000) / 1000;
        s.colors[n.id] = 'ok';
        s.vals[n.id] = r ?? '?';
        rec(`${x} ${show(n.t)} ${y} = <b>${r ?? '?'}</b>，回傳給父節點。`, { line: [5, 6], c: { [n.id]: 'hl' } });
        return r;
      };
      const r = go(s.root);
      s.out = r === null ? '' : `答案 = ${r}`;
      rec('子樹的值先算好才能算父節點 → 這就是 <b>postorder</b>。');
    } else {
      const say = (ch, id, line) => { s.out += ch; rec(`印出 <code>${esc(ch)}</code>`, { line, c: { [id]: 'hl' }, hold: 600 }); };
      const go = (n) => {
        if (!n.left) { s.colors[n.id] = 'ok'; say(show(n.t), n.id, [1, 2]); return; }
        say('(', n.id, 4);
        go(n.left);
        s.colors[n.id] = 'ok';
        say(show(n.t), n.id, 6);
        go(n.right);
        say(')', n.id, 8);
      };
      go(s.root);
      rec('完整加括號的中序式。往左子樹前印 "("、右子樹後印 ")"。');
    }
  },
};

/* ── 二元搜尋樹 ── */
let bid = 0;
const bnode = (key) => ({ id: 'k' + bid++, key, left: null, right: null });
function bstAdd(root, key) {
  if (!root) return bnode(key);
  let n = root;
  for (;;) {
    if (key === n.key) return root;
    const d = key < n.key ? 'left' : 'right';
    if (!n[d]) { n[d] = bnode(key); return root; }
    n = n[d];
  }
}
const buildBst = (keys) => keys.reduce(bstAdd, null);
const bstSize = (n) => (n ? 1 + bstSize(n.left) + bstSize(n.right) : 0);
const bstHeight = (n) => (n ? 1 + Math.max(bstHeight(n.left), bstHeight(n.right)) : -1);
function bstItems(root, colors, { gapY = 58, width = 740, click, ghost } = {}) {
  if (!root) return [label('empty', 380, 120, '空樹', { sub: true })];
  const pos = layoutBinary(root, { gapY, width, top: 34 });
  const items = [];
  for (const [id, p] of pos) {
    items.push(circle(id, p.x, p.y, p.node.key, { r: 18, c: colors[id], click, aria: `鍵值 ${p.node.key}`, from: p.parent ? [pos.get(p.parent.id).x, pos.get(p.parent.id).y] : undefined }));
    if (p.parent) items.push(edge('e' + id, p.parent.id, id, { c: colors['e' + id] }));
  }
  return items;
}
const BST_CODE = {
  search: ['search(node, key)', '  if node == null: 找不到', '  if key == node.key: 找到', '  else if key > node.key', '    search(node.right, key)', '  else', '    search(node.left, key)'],
  insert: ['insert(x)', '  先搜尋 x', '  if 找到: 不插入', '  else 在搜尋停下的節點 n', '    if x > n.key: x 當 n 的右孩子', '    else: x 當 n 的左孩子'],
  remove: ['remove(v)', '  if v 是葉節點: 直接刪', '  else if v 只有一個孩子 u', '    用 u 取代 v', '  else (兩個孩子)', '    y = v 右子樹中最小的節點（下一個鍵）', '    把 y 的內容搬到 v', '    刪除 y（y 最多一個孩子）'],
};
const BST_KEYS = [20, 12, 30, 10, 16, 25, 35, 8, 11, 15, 19];
const bst = {
  inputs: [{ key: 'x', label: '鍵值', value: '19' }],
  actions: [{ id: 'search', label: '搜尋', primary: true }, { id: 'insert', label: '插入' }, { id: 'remove', label: '刪除' }, { id: 'random', label: '隨機樹' }],
  code: (v) => BST_CODE[v._op ?? 'search'],
  size: [760, 330],
  intro: '左子樹的鍵都<b>比較小</b>、右子樹的鍵都<b>比較大</b>，而且每棵子樹也一樣。一開始是講義的樹：可以搜尋 19、插入 28、刪除 12、再刪除 16。👆 點節點會把它的鍵填進輸入框。',
  init: () => ({ root: buildBst(BST_KEYS), colors: {} }),
  view(s) { return bstItems(s.root, s.colors, { click: true }); },
  click(id, v, s, rec) {
    const find = (n) => n && (n.id === id ? n : find(n.left) ?? find(n.right));
    const n = find(s.root);
    if (!n) return;
    rec.set('x', String(n.key));
    s.colors = { [id]: 'a' };
    rec(`已填入 ${n.key}。按「搜尋」或「刪除」。`);
  },
  run(a, v, s, rec) {
    if (a === 'random') {
      s.colors = {};
      do s.root = buildBst(shuffle(Array.from({ length: 60 }, (_, i) => i + 1)).slice(0, 11));
      while (bstHeight(s.root) > 4);
      return rec('用隨機順序插入 11 個鍵產生的樹。');
    }
    v._op = a;
    s.colors = {};
    const x = num(v.x, null);
    if (x === null) return rec('請輸入整數鍵值。');
    /* 搜尋路徑 */
    let n = s.root, parent = null, steps = 0;
    const L = a === 'insert' ? 1 : null;
    while (n) {
      steps++;
      s.colors[n.id] = 'hl';
      const eq = x === n.key, right = x > n.key;
      rec(eq ? `${x} == ${n.key}，<b>找到了</b>。` : `${x} ${right ? '>' : '<'} ${n.key} → 往<b>${right ? '右' : '左'}</b>。另一邊整棵子樹都不用看。`, { line: L ?? (a === 'search' ? (eq ? 2 : right ? [3, 4] : [5, 6]) : 0), vars: { 比較次數: steps } });
      s.colors[n.id] = eq ? 'ok' : 'a';
      if (eq) break;
      parent = n;
      n = right ? n.right : n.left;
      if (n) s.colors['e' + n.id] = 'hl';
    }
    if (a === 'search') {
      return rec(n ? `比較 ${steps} 次。時間 = 走的層數 → <b>O(h)</b>。` : `走到 null：<b>${x} 不在樹裡</b>（比較 ${steps} 次，O(h)）。`, { line: n ? 2 : 1 });
    }
    if (a === 'insert') {
      if (n) return rec(`${x} 已經存在，不插入。`, { line: 2 });
      if (bstSize(s.root) >= 18) return rec('畫面放不下了，先刪幾個。');
      if (parent && steps > 4) return rec('再往下畫面放不下了（最多 5 層），換一個鍵值試試。');
      const m = bnode(x);
      if (!parent) s.root = m;
      else parent[x > parent.key ? 'right' : 'left'] = m;
      s.colors[m.id] = 'ok';
      return rec(parent ? `搜尋停在 ${parent.key} 下面：把 ${x} 接成它的<b>${x > parent.key ? '右' : '左'}</b>孩子。新節點一定是葉節點。O(h)。` : '樹是空的，新節點就是根。', { line: parent ? [3, x > parent.key ? 4 : 5] : 3 });
    }
    if (!n) return rec(`${x} 不在樹裡，沒有東西可刪。`, { line: 0 });
    const replace = (child) => {
      if (!parent) s.root = child;
      else parent[parent.left === n ? 'left' : 'right'] = child;
    };
    s.colors = { [n.id]: 'bad' };
    if (!n.left && !n.right) {
      rec(`${x} 是<b>葉節點</b>。`, { line: 1 });
      replace(null);
      s.colors = {};
      return rec('直接拿掉。', { line: 1 });
    }
    if (!n.left || !n.right) {
      const u = n.left ?? n.right;
      s.colors[u.id] = 'ok';
      rec(`${x} 只有一個孩子 ${u.key}。`, { line: 2 });
      replace(u);
      return rec(`讓 ${u.key}（連同它的子樹）接到 ${x} 原本的位置。左右大小關係仍然成立。`, { line: 3 });
    }
    rec(`${x} 有<b>兩個孩子</b>，不能直接拿掉。`, { line: 4 });
    let yp = n, y = n.right;
    s.colors[y.id] = 'hl';
    rec('找下一個鍵：先往右一步…', { line: 5 });
    while (y.left) {
      yp = y;
      y = y.left;
      s.colors[y.id] = 'hl';
      rec('…再一路往左。', { line: 5 });
    }
    s.colors[y.id] = 'ok';
    rec(`y = <b>${y.key}</b> 是比 ${x} 大的最小鍵，它一定<b>沒有左孩子</b>。`, { line: 5 });
    /* 讓 y 的節點滑到 v 的位置：交換 id */
    const oldKey = n.key;
    [n.id, y.id] = [y.id, n.id];
    n.key = y.key;
    y.key = oldKey;
    s.colors = { [n.id]: 'ok', [y.id]: 'bad' };
    rec(`用 ${n.key} 取代 ${oldKey}。`, { line: 6 });
    yp[yp.left === y ? 'left' : 'right'] = y.right;
    s.colors = { [n.id]: 'ok' };
    rec(`刪掉原本的 y（${y.right ? '它的右孩子遞補' : '它是葉節點'}）。整個過程 <b>O(h)</b>。`, { line: 7 });
  },
};

/* ── 插入順序決定高度 ── */
const bstShape = {
  inputs: [{ key: 'list', label: '插入順序', value: '', width: 250 }],
  actions: [{ id: 'mine', label: '用我的順序', primary: true }, { id: 'sorted', label: '遞增順序' }, { id: 'balanced', label: '中位數優先' }, { id: 'random', label: '隨機順序' }],
  size: [760, 400],
  intro: '同樣是 1～7 這些鍵，<b>插入順序不同，樹的高度就不同</b>，搜尋成本也就不同。',
  init: () => ({ root: null }),
  view(s) {
    return s.root ? bstItems(s.root, {}, { gapY: 56 }) : [label('empty', 380, 150, '選一種插入順序', { sub: true })];
  },
  run(a, v, s, rec) {
    let keys = a === 'sorted' ? [1, 2, 3, 4, 5, 6, 7] : a === 'balanced' ? [4, 2, 6, 1, 3, 5, 7] : a === 'random' ? shuffle([1, 2, 3, 4, 5, 6, 7]) : parseList(v.list, 7);
    if (!keys.length) keys = [5, 3, 8, 1, 4, 9, 7];
    s.root = null;
    rec(`插入順序：${keys.join(', ')}`);
    for (const k of keys) {
      s.root = bstAdd(s.root, k);
      rec(`插入 ${k}，目前高度 ${bstHeight(s.root)}。`, { hold: 800 });
    }
    const h = bstHeight(s.root), n = bstSize(s.root), best = Math.ceil(Math.log2(n + 1)) - 1;
    rec(`n = ${n}，高度 <b>${h}</b>（最好可以是 ${best}，最壞是 ${n - 1}）。${h === n - 1 && n > 2 ? '退化成一條鏈，搜尋變 <b>O(n)</b>。' : h === best ? '這是最矮的形狀，搜尋 O(log n)。' : ''} 保證高度 O(log n) 要靠平衡搜尋樹：AVL、2-4、Red-Black、B-tree。`);
  },
};

export default {
  'ch5-terms': terms,
  'ch5-rep-list': repList,
  'ch5-rep-lcrs': repLcrs,
  'ch5-rep-linked': repLinked,
  'ch5-rep-binary': repBinary,
  'ch5-depth': depthSim,
  'ch5-height': heightSim,
  'ch5-general': general,
  'ch5-props': props,
  'ch5-array': arrayRep,
  'ch5-traverse': traverse,
  'ch5-expr': expr,
  'ch5-bst': bst,
  'ch5-shape': bstShape,
};
