import { box, circle, label, ptr, edge, region, heapPos, parseList, num, shuffle } from '../kit.js';
import { esc } from '../engine.js';

let uid = 0;
const mk = (x) => ({ k: 'h' + uid++, x });

/* ── 連續背包 ── */
const OBJ = [{ k: 'o1', p: 25, w: 18 }, { k: 'o2', p: 24, w: 15 }, { k: 'o3', p: 15, w: 10 }];
const knapsack = {
  options: [{ key: 'c', label: '貪心準則', choices: [['p', '價值最大'], ['w', '重量最輕'], ['r', 'p/w 比值最大']] }],
  ranges: [{ key: 'M', label: '背包容量 M', min: 5, max: 43, value: 20 }],
  actions: [{ id: 'run', label: '▶ 裝背包', primary: true }],
  demo: 'run',
  size: [760, 250],
  code: ['把所有物品放進優先佇列（鍵 = 準則）', 'repeat', '  取出最符合準則的物品', '  裝得下就全裝，否則切一部分', 'until 背包滿'],
  intro: '物品可以切開。每次「挑最符合準則的」——這正是<b>優先佇列</b>要做的事。',
  init: () => ({ took: {}, order: null }),
  view(s, v) {
    const items = [label('ql', 8, 20, '優先佇列（左邊優先）', { anchor: 'start', bold: true }), label('bl', 8, 160, `背包 M = ${v.M}`, { anchor: 'start', bold: true })];
    const scale = 700 / v.M;
    items.push(box('bag', 370, 195, '', { w: 704, h: 46, c: 'cell' }));
    const order = s.order ?? OBJ;
    let used = 0, profit = 0, q = 0;
    for (const o of order) {
      const f = s.took[o.k];
      if (f === undefined) items.push(box(o.k, 130 + q++ * 200, 70, `p=${o.p}　w=${o.w}`, { w: 170, h: 44, sub: `p/w = ${(o.p / o.w).toFixed(2)}` }));
      else if (f > 0) {
        const w = o.w * f * scale;
        items.push(box(o.k, 20 + used * scale + w / 2, 195, `p=${o.p}${f < 1 ? ` × ${Math.round(o.w * f)}/${o.w}` : ''}`, { w: w - 2, h: 40, c: 'ok' }));
        used += o.w * f; profit += o.p * f;
      }
    }
    items.push(label('pf', 750, 160, `已裝 ${Math.round(used * 10) / 10}　總價值 ${Math.round(profit * 100) / 100}`, { anchor: 'end', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    s.took = {};
    const key = { p: (o) => o.p, w: (o) => -o.w, r: (o) => o.p / o.w }[v.c];
    const name = { p: '價值 p', w: '重量 w（越輕越先）', r: '比值 p/w' }[v.c];
    s.order = [...OBJ].sort((x, y) => key(y) - key(x));
    rec(`依 ${name} 排出優先順序。`, { line: 0 });
    let left = v.M, profit = 0;
    for (const o of s.order) {
      if (left <= 0) break;
      rec(`取出目前最優先的物品（p=${o.p}, w=${o.w}），剩餘容量 ${left}。`, { line: 2, c: { [o.k]: 'hl' }, vars: { 剩餘: left } });
      const f = Math.min(1, left / o.w);
      s.took[o.k] = f;
      left -= o.w * f;
      profit += o.p * f;
      rec(f < 1 ? `只裝得下 ${Math.round(f * o.w)}/${o.w}，價值 +${Math.round(o.p * f * 100) / 100}。` : `整個裝進去，價值 +${o.p}。`, { line: 3, vars: { 剩餘: Math.round(left * 10) / 10 } });
    }
    const all = ['p', 'w', 'r'].map((c) => {
      const k = { p: (o) => o.p, w: (o) => -o.w, r: (o) => o.p / o.w }[c];
      let l = v.M, pr = 0;
      for (const o of [...OBJ].sort((x, y) => k(y) - k(x))) { const f = Math.max(0, Math.min(1, l / o.w)); l -= o.w * f; pr += o.p * f; }
      return Math.round(pr * 100) / 100;
    });
    rec(`總價值 <b>${Math.round(profit * 100) / 100}</b>。連續背包用 p/w 比值的貪心法可得最佳解（0-1 背包不能切，貪心就不保證了）。`, { line: 4, tables: [{ title: `M = ${v.M} 時三種準則比較`, head: ['最大價值', '最輕重量', '最大 p/w'], rows: [all] }] });
  },
};

/* ── 用串列做優先佇列 ── */
const listPq = {
  options: [{ key: 't', label: '串列', choices: [['u', '未排序串列'], ['s', '排序串列']] }],
  inputs: [{ key: 'x', label: 'key', value: '6' }],
  actions: [{ id: 'insert', label: 'insert', primary: true }, { id: 'remove', label: 'removeMin' }, { id: 'min', label: 'min' }],
  size: [760, 180],
  intro: (v) => (v.t === 'u' ? '<b>未排序</b>：insert 直接接在尾端 O(1)；找最小值要整條掃過 Θ(n)。' : '<b>排序</b>：最小的永遠在最前面，removeMin O(1)；insert 要找位置 Θ(n)。'),
  init(v) {
    const a = [7, 4, 8, 2, 5];
    if (v.t === 's') a.sort((x, y) => x - y);
    return { L: a.map(mk), out: null, cost: 0, n: 0 };
  },
  view(s) {
    const items = [];
    s.L.forEach((e, i) => {
      items.push(box(e.k, 70 + i * 68, 80, e.x, { w: 50, from: [700, 150] }));
      if (i < s.L.length - 1) items.push(edge('e' + e.k, e.k, s.L[i + 1].k, { arrow: true }));
    });
    items.push(label('h', 70, 40, 'front', { sub: true }), label('c', 12, 165, `本次比較次數：${s.cost}`, { anchor: 'start', bold: true }));
    if (s.out) items.push(box(s.out.k, 660, 150, s.out.x, { w: 50, c: 'ok', top: '回傳' }));
    return items;
  },
  run(a, v, s, rec) {
    s.out = null; s.cost = 0;
    const sorted = v.t === 's';
    if (a === 'insert') {
      const x = num(v.x, null);
      if (x === null) return rec('請輸入整數 key。');
      if (s.L.length >= 10) return rec('畫面最多 10 個。');
      const e = mk(x);
      if (!sorted) { s.L.push(e); return rec(`insert(${x})：直接接在尾端 → <b>O(1)</b>，0 次比較。`, { c: { [e.k]: 'ok' } }); }
      let i = 0;
      while (i < s.L.length) {
        s.cost++;
        const go = s.L[i].x <= x;
        rec(`${s.L[i].x} ≤ ${x}？${go ? '是，繼續往後' : '否，就插在它前面'}`, { c: { [s.L[i].k]: 'hl' }, hold: 800 });
        if (!go) break;
        i++;
      }
      s.L.splice(i, 0, e);
      return rec(`插入完成，比較 ${s.cost} 次 → 最壞 <b>Θ(n)</b>。`, { c: { [e.k]: 'ok' } });
    }
    if (!s.L.length) return rec('優先佇列是空的。');
    let m = 0;
    if (!sorted) {
      for (let i = 1; i < s.L.length; i++) {
        s.cost++;
        if (s.L[i].x < s.L[m].x) m = i;
        rec(`掃描到 ${s.L[i].x}，目前最小 ${s.L[m].x}。`, { c: { [s.L[i].k]: 'hl', [s.L[m].k]: 'ok' }, hold: 700 });
      }
    }
    const e = s.L[m];
    if (a === 'min') return rec(`min() = <b>${e.x}</b>（不移除）。${sorted ? '就在開頭 → O(1)' : '要掃完整條 → Θ(n)'}。`, { c: { [e.k]: 'ok' } });
    rec(`最小值是 ${e.x}。`, { c: { [e.k]: 'bad' } });
    s.L.splice(m, 1);
    s.out = e;
    rec(`removeMin() 回傳 <b>${e.x}</b>，${sorted ? '直接拿第一個 → <b>O(1)</b>' : `比較了 ${s.cost} 次 → <b>Θ(n)</b>`}。`);
  },
};

/* ── Selection sort vs Insertion sort（用 PQ 排序）── */
const pqSort = {
  options: [{ key: 't', label: 'PQ 實作', choices: [['sel', '未排序串列 = Selection sort'], ['ins', '排序串列 = Insertion sort']] }],
  inputs: [{ key: 'list', label: '序列 S', value: '7,4,8,2,5,3,9', width: 190 }],
  actions: [{ id: 'run', label: '▶ 排序', primary: true }],
  demo: 'run',
  size: [760, 190],
  code: ['// Phase 1', 'while S 不空: P.insert(S 取出第一個)', '// Phase 2', 'while P 不空: S.append(P.removeMin())'],
  intro: '同一個「用優先佇列排序」的框架，換一種串列實作就變成不同的排序法。',
  init(v) {
    const a = parseList(v.list, 10);
    return { S: (a.length ? a : [7, 4, 8, 2, 5, 3, 9]).map(mk), P: [], c: 0, c1: 0 };
  },
  view(s) {
    const items = [label('sl', 8, 55, '序列 S', { anchor: 'start', bold: true }), label('pl', 8, 135, '優先佇列 P', { anchor: 'start', bold: true })];
    s.S.forEach((e, i) => items.push(box(e.k, 130 + i * 56, 50, e.x, { w: 46 })));
    s.P.forEach((e, i) => items.push(box(e.k, 130 + i * 56, 130, e.x, { w: 46, c: 'a' })));
    items.push(label('c', 750, 180, `比較次數 ${s.c}`, { anchor: 'end', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const ins = v.t === 'ins', n = s.S.length;
    rec('開始時 P 是空的。', { line: 0 });
    while (s.S.length) {
      const e = s.S.shift();
      let i = s.P.length;
      if (ins) {
        i = 0;
        while (i < s.P.length) { s.c++; if (s.P[i].x > e.x) break; i++; }
      }
      s.P.splice(i, 0, e);
      rec(ins ? `insert(${e.x})：找到正確位置插入，P 保持排序。` : `insert(${e.x})：直接放到尾端。`, { line: 1, c: { [e.k]: 'hl' }, hold: 800 });
    }
    s.c1 = s.c;
    rec(`Phase 1 結束：${ins ? `比較 ${s.c1} 次（最壞 1+2+…+n）` : '0 次比較，O(n)'}。`, { line: 2 });
    while (s.P.length) {
      let m = 0;
      if (!ins) for (let i = 1; i < s.P.length; i++) { s.c++; if (s.P[i].x < s.P[m].x) m = i; }
      const e = s.P[m];
      rec(ins ? `removeMin()：最小值就在最前面（${e.x}）。` : `removeMin()：掃過剩下 ${s.P.length} 個找到最小值 ${e.x}。`, { line: 3, c: { [e.k]: 'hl' }, hold: 700 });
      s.P.splice(m, 1);
      s.S.push(e);
      rec(`${e.x} 放回 S。`, { line: 3, c: { [e.k]: 'ok' }, hold: 500 });
    }
    rec(`排序完成，共比較 <b>${s.c}</b> 次（n = ${n}）。兩種最壞都是 <b>O(n²)</b>：${ins ? 'Insertion sort 把工作放在 insert；資料本來就快排好時比較次數很少。' : 'Selection sort 把工作放在 removeMin，不管資料長相都是 n(n−1)/2 次。'}`, { c: Object.fromEntries(s.S.map((e) => [e.k, 'ok'])) });
  },
};

/* ── Heap 共用 ── */
const HEAP0 = [10, 30, 15, 35, 40, 44, 25, 50, 38, 57, 61];
const HW = 760;
const cellAt = (i) => 16 + (i - 1) * 49 + 22;

/* h[0] 不用；元素 {k,x} */
function heapItems(h, colors = {}, { n = h.length - 1, click, arr = true, arrY = 310, extraSorted } = {}) {
  const items = [];
  for (let i = 1; i < h.length; i++) {
    const e = h[i];
    if (!e) continue;
    const inHeap = i <= n;
    const p = heapPos(i, { width: HW, gapY: 58, top: 28 });
    if (inHeap) {
      items.push(circle(e.k, p.x, p.y, e.x, { r: 17, c: colors[e.k], click, aria: `索引 ${i} 的 ${e.x}` }));
      if (i > 1) items.push(edge('e' + i, h[i >> 1].k, e.k, { c: colors['e' + i] }));
    }
    if (arr) items.push(box(e.k + 'a', cellAt(i), arrY, e.x, { w: 42, h: 32, c: colors[e.k] ?? (inHeap ? undefined : 'ok') }));
  }
  if (arr) for (let i = 1; i <= 15; i++) items.push(box('cell' + i, cellAt(i), arrY, '', { w: 46, c: 'cell', sub: i }));
  if (arr) items.sort((a, b) => (a.c === 'cell' ? -1 : b.c === 'cell' ? 1 : 0));
  return items;
}

const better = (v) => (v.t === 'max' ? (a, b) => a > b : (a, b) => a < b);

function* upheap(h, i, lt) {
  while (i > 1) {
    const p = i >> 1;
    const go = lt(h[i].x, h[p].x);
    yield { cmp: [i, p], go };
    if (!go) return;
    [h[i], h[p]] = [h[p], h[i]];
    yield { swap: [p, i] };
    i = p;
  }
}
function* downheap(h, i, n, lt) {
  while (2 * i <= n) {
    let c = 2 * i;
    if (c + 1 <= n && lt(h[c + 1].x, h[c].x)) c++;
    const go = lt(h[c].x, h[i].x);
    yield { cmp: [i, c], go, two: 2 * i + 1 <= n };
    if (!go) return;
    [h[i], h[c]] = [h[c], h[i]];
    yield { swap: [c, i] };
    i = c;
  }
}

const HEAP_CODE = {
  insert: ['insert(v)', '  把 size 加 1', '  把 v 放到陣列最後', '  while v 不是根 且 v.key < v.parent.key', '    exchange v, v.parent'],
  remove: ['removeMin()', '  輸出根 r', '  把最後一個元素搬到根', '  size 減 1', '  downheap(根)：', '    while 有孩子 且 較小的孩子 < 自己', '      和較小的孩子交換'],
};
const heap = {
  options: [{ key: 't', label: '種類', choices: [['min', 'Min-heap'], ['max', 'Max-heap']] }],
  inputs: [{ key: 'x', label: 'key', value: '8' }],
  actions: [{ id: 'insert', label: 'insert', primary: true }, { id: 'remove', label: 'removeMin / Max' }, { id: 'min', label: 'min / max' }],
  code: (v) => HEAP_CODE[v._op ?? 'insert'].map((l) => (v.t === 'max' ? l.replace(/Min/g, 'Max').replace('v.key < v.parent.key', 'v.key > v.parent.key').replace('較小的孩子 < 自己', '較大的孩子 > 自己').replace('和較小', '和較大') : l)),
  size: [760, 340],
  intro: (v) => `<b>完全二元樹</b> + <b>heap property</b>（父 ${v.t === 'min' ? '≤' : '≥'} 子），所以根就是${v.t === 'min' ? '最小' : '最大'}值。樹和下面的陣列是<b>同一份資料</b>。講義範例：insert 8，再 removeMin。`,
  init(v) {
    let vals = [...HEAP0];
    if (v.t === 'max') vals = [61, 57, 44, 50, 40, 15, 25, 35, 38, 30, 10];
    return { h: [null, ...vals.map(mk)], out: null };
  },
  view(s) {
    const items = heapItems(s.h);
    if (s.out) items.push(circle(s.out.k, 700, 40, s.out.x, { r: 17, c: 'ok', sub: '回傳' }));
    return items;
  },
  run(a, v, s, rec) {
    const h = s.h, lt = better(v), name = v.t === 'min' ? '最小' : '最大';
    s.out = null;
    const mark = (ids, c) => Object.fromEntries(ids.flatMap((i) => [[h[i].k, c]]));
    let swaps = 0;
    const replay = (gen, line, up) => {
      for (const st of gen) {
        if (st.cmp) {
          const [i, j] = st.cmp;
          const why = up ? `和父節點比：${h[i].x} ${v.t === 'min' ? '<' : '>'} ${h[j].x}？` : `${st.two ? `兩個孩子中較${name.slice(1)}的是 ${h[j].x}。` : `只有左孩子 ${h[j].x}。`}${h[j].x} ${v.t === 'min' ? '<' : '>'} ${h[i].x}？`;
          rec(`${why} <b>${st.go ? '是 → 交換' : '否 → 停止'}</b>`, { line, c: { ...mark([i], 'hl'), ...mark([j], 'a') }, vars: { 目前索引: i, 交換次數: swaps } });
        } else {
          swaps++;
          rec(`交換索引 ${st.swap[0]} 和 ${st.swap[1]}。`, { line: up ? 4 : 6, c: mark([st.swap[0]], 'hl'), vars: { 交換次數: swaps }, hold: 900 });
        }
      }
    };
    if (a === 'min') {
      if (h.length < 2) return rec('heap 是空的。');
      return rec(`${name}值就在根（索引 1）：<b>${h[1].x}</b> → <b>O(1)</b>。`, { c: { [h[1].k]: 'ok' } });
    }
    if (a === 'insert') {
      v._op = 'insert';
      const x = num(v.x, null);
      if (x === null) return rec('請輸入整數 key。');
      if (h.length > 15) return rec('畫面最多 15 個節點，先 remove 一些。');
      const e = mk(x);
      h.push(e);
      const i = h.length - 1;
      rec(`先放在<b>最後一個位置</b>（索引 ${i}）：這樣仍然是完全二元樹，但可能違反 heap property。`, { line: [1, 2], c: { [e.k]: 'hl' } });
      replay(upheap(h, i, lt), 3, true);
      return rec(`up-heap 完成，交換 ${swaps} 次。最多走樹高 ⌊log n⌋ 層 → <b>O(log n)</b>。`, { c: { [e.k]: 'ok' } });
    }
    v._op = 'remove';
    if (h.length < 2) return rec('heap 是空的。');
    const top = h[1];
    rec(`${name}值在根：${top.x}。要拿走它。`, { line: 1, c: { [top.k]: 'bad' } });
    const last = h.pop();
    s.out = top;
    if (h.length === 1) return rec(`heap 只有一個元素，拿走後就空了。`);
    h[1] = last;
    rec(`把<b>最後一個</b>元素 ${last.x} 搬到根，樹的形狀仍是完全二元樹。`, { line: [2, 3], c: { [last.k]: 'hl' } });
    replay(downheap(h, 1, h.length - 1, lt), [4, 5], false);
    rec(`down-heap 完成，回傳 <b>${top.x}</b>。交換 ${swaps} 次 → <b>O(log n)</b>。`, { c: { [last.k]: 'ok' } });
  },
};

/* ── Heap 練習：自己決定跟誰交換 ── */
const quiz = {
  options: [{ key: 'm', label: '練習', choices: [['down', 'removeMin 的 down-heap'], ['up', 'insert 的 up-heap']] }],
  actions: [{ id: 'new', label: '出新題目', primary: true }, { id: 'stop', label: '不用交換了' }],
  size: [760, 260],
  intro: '按「出新題目」後，👆 <b>點要和黃色節點交換的節點</b>；如果已經符合 min-heap，按「不用交換了」。',
  init: () => ({ h: null, at: 0, miss: 0 }),
  view(s) {
    if (!s.h) return [label('t', 380, 120, '按「出新題目」開始', { sub: true })];
    return heapItems(s.h, s.at ? { [s.h[s.at].k]: 'hl' } : {}, { click: true, arr: false });
  },
  answer(v, s) {
    const h = s.h, i = s.at, n = h.length - 1;
    if (v.m === 'up') return i > 1 && h[i].x < h[i >> 1].x ? i >> 1 : 0;
    let c = 2 * i;
    if (c > n) return 0;
    if (c + 1 <= n && h[c + 1].x < h[c].x) c++;
    return h[c].x < h[i].x ? c : 0;
  },
  run(a, v, s, rec) {
    if (a === 'new') {
      const vals = shuffle(Array.from({ length: 80 }, (_, i) => i + 10)).slice(0, 11).sort((x, y) => x - y);
      s.h = [null, ...vals.map(mk)];
      s.miss = 0;
      if (v.m === 'down') { s.h[1] = s.h.pop(); s.at = 1; return rec('根剛被移除，最後一個元素搬上來了。黃色節點要跟誰交換？'); }
      s.h.push(mk(Math.max(1, s.h[1].x + (Math.random() < 0.5 ? -5 : 3))));
      s.at = s.h.length - 1;
      return rec('新元素剛放在最後面。黃色節點要跟誰交換？');
    }
    if (!s.h || !s.at) return rec('先按「出新題目」。');
    if (this.answer(v, s) === 0) { const k = s.h[s.at].k; s.at = 0; return rec(`✔ 正確，heap property 恢復了。這題錯了 ${s.miss} 次。`, { c: { [k]: 'ok' } }); }
    s.miss++;
    rec('❌ 還需要交換：黃色節點和它的' + (v.m === 'up' ? '父節點' : '某個孩子') + '順序不對。');
  },
  click(id, v, s, rec) {
    if (!s.h || !s.at) return;
    const j = s.h.findIndex((e) => e?.k === id);
    const want = this.answer(v, s);
    if (j !== want) {
      s.miss++;
      const hint = !want ? '其實已經不用交換了。' : v.m === 'up' ? 'up-heap 只和父節點比。' : (j >> 1) === s.at ? '要挑兩個孩子中<b>較小</b>的，否則交換後那個較小的孩子會比父親小。' : 'down-heap 只和自己的孩子交換。';
      return rec(`❌ ${hint}`, { c: { [id]: 'bad' } });
    }
    [s.h[s.at], s.h[j]] = [s.h[j], s.h[s.at]];
    s.at = j;
    rec('✔ 交換。接下來呢？（不需要再換就按「不用交換了」）');
  },
};

/* ── 建堆：逐一插入 vs heapify ── */
const build = {
  options: [{ key: 't', label: '建堆方式', choices: [['bottom', 'Heapify（由下往上）O(n)'], ['ins', '逐一 insert O(n log n)']] }],
  inputs: [{ key: 'list', label: '資料（最多 15）', value: '35,40,20,30,25,15,28', width: 230 }],
  actions: [{ id: 'run', label: '▶ 建 min-heap', primary: true }, { id: 'worst', label: '用最壞資料（遞減 15 個）' }],
  size: [760, 340],
  code: (v) => (v.t === 'bottom' ? ['for i = ⌊n/2⌋ down to 1', '  downheap(i)'] : ['for i = 1 to n', '  insert(A[i])   // up-heap']),
  intro: '同樣的資料，兩種建法做的比較和交換次數不同。',
  init(v) {
    const a = parseList(v.list, 15);
    return { h: [null, ...(a.length ? a : [35, 40, 20, 30, 25, 15, 28]).map(mk)], n: null, cmp: 0, sw: 0 };
  },
  view(s) {
    const items = heapItems(s.h, {}, { n: s.n ?? s.h.length - 1 });
    items.push(label('cnt', 752, 20, `比較 ${s.cmp}　交換 ${s.sw}`, { anchor: 'end', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    if (a === 'worst') rec.set('list', '15,14,13,12,11,10,9,8,7,6,5,4,3,2,1');
    Object.assign(s, this.init(v));
    const h = s.h, N = h.length - 1, lt = (x, y) => x < y;
    const replay = (gen, line) => {
      for (const st of gen) {
        if (st.cmp) {
          s.cmp += st.two ? 2 : 1;
          const [i, j] = st.cmp;
          rec(`比較 ${h[i].x} 和 ${h[j].x}${st.go ? ' → 要交換' : ' → 不用動'}`, { line, c: { [h[i].k]: 'hl', [h[j].k]: 'a' }, hold: 650 });
        } else {
          s.sw++;
          rec('交換。', { line, c: { [h[st.swap[0]].k]: 'hl' }, hold: 650 });
        }
      }
    };
    if (v.t === 'bottom') {
      rec('直接把陣列看成完全二元樹。葉節點本身已經是合法的小 heap，所以從最後一個<b>有孩子</b>的節點往回處理。', { line: 0 });
      for (let i = N >> 1; i >= 1; i--) {
        rec(`downheap(索引 ${i})`, { line: 1, c: { [h[i].k]: 'hl' }, vars: { i } });
        replay(downheap(h, i, N, lt), 1);
      }
    } else {
      s.n = 0;
      rec('heap 從空的開始（陣列中綠色部分還沒加入）。', { line: 0 });
      for (let i = 1; i <= N; i++) {
        s.n = i;
        rec(`insert(${h[i].x})`, { line: 1, c: { [h[i].k]: 'hl' }, vars: { i } });
        replay(upheap(h, i, lt), 1);
      }
    }
    rec(`完成：比較 <b>${s.cmp}</b> 次、交換 <b>${s.sw}</b> 次。${v.t === 'bottom' ? '大多數節點在底層、能下沉的距離很短：Σ 2ⁱ·(h−i) = O(n)。' : '大多數節點在底層、卻要往上爬最遠：Σ i·2ⁱ = O(n log n)。'}切換另一種方式比一比。`);
  },
};

/* ── Heap sort ── */
const heapsort = {
  inputs: [{ key: 'list', label: '資料（最多 11）', value: '7,4,8,2,5,3,9', width: 210 }],
  actions: [{ id: 'run', label: '▶ Heap sort', primary: true }],
  demo: 'run',
  size: [760, 340],
  code: ['// Phase 1：全部放進 heap', 'for x in S: P.insert(x)', '// Phase 2：依序拿最小值', 'while P 不空: S.append(P.removeMin())'],
  intro: '用 heap 當優先佇列來排序：n 次 insert + n 次 removeMin，每次 O(log n) → <b>O(n log n)</b>。',
  init(v) {
    const a = parseList(v.list, 11);
    return { S: (a.length ? a : [7, 4, 8, 2, 5, 3, 9]).map(mk), h: [null] };
  },
  view(s) {
    const items = heapItems(s.h, {}, { arr: false });
    items.push(label('sl', 8, 318, '序列 S', { anchor: 'start', bold: true }));
    s.S.forEach((e, i) => items.push(circle(e.k, 100 + i * 46, 312, e.x, { r: 17, c: e.done ? 'ok' : undefined })));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const h = s.h, lt = (x, y) => x < y;
    rec('heap 是空的。', { line: 0 });
    const replay = (gen, line) => { for (const st of gen) if (st.swap) rec('調整 heap…', { line, c: { [h[st.swap[0]].k]: 'hl' }, hold: 550 }); };
    while (s.S.length) {
      const e = s.S.shift();
      h.push(e);
      rec(`insert(${e.x})`, { line: 1, c: { [e.k]: 'hl' }, hold: 700 });
      replay(upheap(h, h.length - 1, lt), 1);
    }
    rec(`全部進 heap，最小的 ${h[1].x} 在根。`, { line: 2, c: { [h[1].k]: 'ok' } });
    while (h.length > 1) {
      const top = h[1], last = h.pop();
      if (h.length > 1) h[1] = last;
      top.done = true;
      s.S.push(top);
      rec(`removeMin() → ${top.x}，接到 S 後面。`, { line: 3, hold: 800 });
      replay(downheap(h, 1, h.length - 1, lt), 3);
    }
    rec('排序完成。');
  },
};

export default {
  'ch6-knapsack': knapsack,
  'ch6-list': listPq,
  'ch6-sort': pqSort,
  'ch6-heap': heap,
  'ch6-quiz': quiz,
  'ch6-build': build,
  'ch6-heapsort': heapsort,
};
