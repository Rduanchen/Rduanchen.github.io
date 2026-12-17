import { box, circle, label, ptr, edge, region, array, cellX, num } from '../kit.js';
import { esc } from '../engine.js';

let uid = 0;
const nid = () => 'k' + uid++;

/* ── 最高分陣列：未排序 vs 排序 ── */
const SCORES = [['Mike', 116], ['Rob', 99], ['Paul', 89], ['Anna', 78], ['Rose', 56], ['Jack', 34]];
const NAMES = ['Amy', 'Ben', 'Cody', 'Dora', 'Eli', 'Fay', 'Gus', 'Hana'];
const SC = { x: 30, w: 66 };
const highscore = {
  options: [{ key: 't', label: '陣列類型', choices: [['sorted', '排序（高→低）'], ['unsorted', '未排序']] }],
  inputs: [{ key: 's', label: '分數', value: '90' }, { key: 'i', label: '移除索引', value: '3', enter: 'remove' }],
  actions: [{ id: 'insert', label: '插入分數', primary: true }, { id: 'remove', label: '移除' }],
  size: [760, 180],
  intro: '容量 maxEntries = 10。每一格是一筆 entry（分數 + 名字）。',
  init(v) {
    const list = v.t === 'sorted' ? SCORES : [SCORES[2], SCORES[0], SCORES[4], SCORES[1], SCORES[5], SCORES[3]];
    return { a: list.map(([n, s]) => ({ k: nid(), n, s })), extra: null, n: 0 };
  },
  view(s) {
    const items = array('a', Array(10).fill(null), { ...SC, y: 90 });
    s.a.forEach((e, i) => e && items.push(box(e.k, cellX(i, SC), 90, e.s, { w: 58, top: undefined, sub: undefined, h: 32 }), label(e.k + 'n', cellX(i, SC), 70 - 4, e.n, { sub: true })));
    if (s.extra) items.push(box(s.extra.k, s.extra.x, 150, s.extra.s, { w: 58, h: 32, c: 'hl', from: [700, 160] }), label(s.extra.k + 'n', s.extra.x + 64, 154, s.extra.n, { sub: true }));
    items.push(label('num', 30, 30, `numEntries = ${s.a.filter(Boolean).length}`, { anchor: 'start', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    const count = () => s.a.filter(Boolean).length;
    if (a === 'remove') {
      const i = num(v.i, -1);
      if (i < 0 || i >= count()) return rec(`<b>例外</b>：索引 ${esc(v.i)} 超出範圍（合法值 0 ～ ${count() - 1}）。`);
      const gone = s.a[i];
      rec(`移除索引 ${i}（${gone.n}，${gone.s} 分）。`, { c: { [gone.k]: 'bad' } });
      s.a[i] = null;
      rec('這一格空了。陣列中間不能有洞。');
      const last = s.a.length - 1;
      for (let j = i; j < last; j++) {
        s.a[j] = s.a[j + 1];
        s.a[j + 1] = null;
        rec(`索引 ${j + 1} 的元素左移到 ${j}。`, { c: { [s.a[j].k]: 'hl' }, hold: 800 });
      }
      s.a = s.a.filter(Boolean);
      return rec(`完成，右邊的元素都左移了一格 → 移除是 <b>O(n)</b>。`);
    }
    const score = num(v.s, null);
    if (score === null) return rec('請輸入整數分數。');
    const e = { k: nid(), n: NAMES[s.n++ % NAMES.length], s: score };
    const sorted = v.t === 'sorted';
    const full = count() >= 10;
    s.extra = { ...e, x: cellX(0, SC) };
    rec(`新紀錄：${e.n} ${score} 分。${full ? '陣列已滿。' : ''}`);
    if (!sorted) {
      if (!full) {
        const i = count();
        s.extra = null; s.a.push(e);
        return rec(`未排序：直接放到第一個空格（索引 ${i}）→ <b>O(1)</b>。`, { c: { [e.k]: 'ok' } });
      }
      let m = 0;
      for (let j = 0; j < 10; j++) {
        if (s.a[j].s < s.a[m].s) m = j;
        s.extra.x = cellX(j, SC);
        rec(`要淘汰最低分，但沒排序，只能逐一找：目前最低 ${s.a[m].s}。`, { c: { [s.a[j].k]: 'hl', [s.a[m].k]: 'bad' }, hold: 600 });
      }
      if (score <= s.a[m].s) { s.extra = null; return rec(`${score} 沒有高於最低分 ${s.a[m].s}，不放入。`); }
      s.extra = null; s.a[m] = e;
      return rec(`比最低分高，取代索引 ${m} → 找最低分花了 <b>O(n)</b>。`, { c: { [e.k]: 'ok' } });
    }
    if (full) {
      const low = s.a[9];
      if (score <= low.s) { s.extra = null; return rec(`排序好的陣列，最低分就在最後（${low.s}）。${score} 不夠高，不放入。`, { c: { [low.k]: 'bad' } }); }
      rec(`比最後一名 ${low.s} 高，淘汰最後一名。`, { c: { [low.k]: 'bad' } });
      s.a.pop();
    }
    let j = count();
    s.extra.x = cellX(j, SC);
    while (j > 0 && s.a[j - 1].s < score) {
      s.a[j] = s.a[j - 1];
      s.a[j - 1] = null;
      j--;
      s.extra.x = cellX(j, SC);
      rec(`${s.a[j + 1].s} < ${score}，往右挪一格。`, { c: { [s.a[j + 1].k]: 'hl' }, hold: 800 });
    }
    s.extra = null;
    s.a[j] = e;
    rec(`放進索引 ${j}，仍然由高到低。為了保持順序要搬移 → <b>O(n)</b>。`, { c: { [e.k]: 'ok' } });
  },
};

/* ── 二維陣列 ── */
const grid = {
  size: [760, 250],
  noReset: true,
  intro: '二維陣列 = <b>每一格本身又是一個陣列</b>。👆 點任一個元素，看怎麼用兩個索引找到它。',
  init: () => ({ r: null, c: null }),
  view(s) {
    const items = [label('a', 40, 24, 'A（外層陣列，存列的參考）', { anchor: 'start', bold: true })];
    for (let r = 0; r < 3; r++) {
      const y = 70 + r * 64;
      items.push(box('o' + r, 80, y, `A[${r}]`, { w: 66, c: s.r === r ? 'hl' : undefined }), edge('e' + r, 'o' + r, `${r},0`, { arrow: true, c: s.r === r ? 'hl' : undefined }));
      for (let c = 0; c < 5; c++) items.push(box(`${r},${c}`, 220 + c * 62, y, r * 10 + c * 3 + 1, { w: 56, click: true, sub: `[${c}]`, c: s.r === r && s.c === c ? 'ok' : s.r === r ? 'a' : undefined, aria: `第 ${r} 列第 ${c} 行` }));
    }
    return items;
  },
  run() {},
  click(id, v, s, rec) {
    if (!id.includes(',')) return;
    const [r, c] = id.split(',').map(Number);
    s.r = r; s.c = null;
    rec(`第一步：A[${r}] 取得第 ${r} 列那個陣列。`);
    s.c = c;
    rec(`第二步：在該列取索引 ${c} → <b>A[${r}][${c}] = ${r * 10 + c * 3 + 1}</b>。兩次索引，仍是 O(1)。`);
  },
};

/* ── 可擴充陣列 ── */
const dyn = {
  options: [{ key: 'st', label: '擴充策略', choices: [['dbl', 'Doubling（容量×2）'], ['inc', 'Incremental（容量 +c）']] }],
  ranges: [{ key: 'c', label: 'c（只影響 +c 策略）', min: 1, max: 4, value: 2 }],
  actions: [{ id: 'push', label: 'push 一個', primary: true }, { id: 'push8', label: '連續 push 到 16 個' }],
  size: [760, 270],
  intro: (v) => `從容量 1 的空陣列開始。滿了就配置新陣列 B、把 A 複製過去、再讓 A 指向 B。目前策略：<b>${v.st === 'dbl' ? '容量乘 2' : `容量加 ${v.c}`}</b>。`,
  init: () => ({ cap: 1, a: [], B: null, ins: 0, copy: 0, n: 0 }),
  view(s) {
    const items = [];
    const row = (p, cap, vals, y, name) => {
      const w = Math.min(44, Math.floor(690 / cap) - 4);
      items.push(label(p + 'name', 8, y + 5, name, { anchor: 'start', bold: true }));
      for (let i = 0; i < cap; i++) items.push(box(p + i, 34 + i * (w + 4) + w / 2, y, '', { w, c: 'cell' }));
      vals.forEach((x, i) => x !== null && items.push(box('v' + x, 34 + i * (w + 4) + w / 2, y, x, { w: w - 4, h: 30 })));
    };
    row('A', s.cap, s.a, 50, 'A');
    if (s.B) row('B', s.B.cap, s.B.a, 120, 'B');
    const total = s.ins + s.copy;
    items.push(
      label('s1', 34, 185, `n = ${s.n}　容量 = ${s.cap}`, { anchor: 'start', bold: true }),
      label('s2', 34, 212, `寫入新元素 ${s.ins} 次 ＋ 複製 ${s.copy} 次 ＝ 總工作量 ${total}`, { anchor: 'start' }),
      label('s3', 34, 239, `攤銷成本 T(n)/n = ${s.n ? (total / s.n).toFixed(2) : '—'}`, { anchor: 'start', bold: true }),
    );
    return items;
  },
  run(a, v, s, rec) {
    const limit = a === 'push8' ? 16 : s.n + 1;
    if (s.n >= 16) return rec('示範到 16 個為止，按「重設」換個策略比較看看。');
    while (s.n < Math.min(limit, 16)) {
      const x = s.n + 1;
      if (s.a.length === s.cap) {
        const nc = v.st === 'dbl' ? s.cap * 2 : s.cap + v.c;
        s.B = { cap: nc, a: [] };
        rec(`push(${x})：A 滿了！配置容量 ${nc} 的新陣列 B。`);
        s.B.a = [...s.a];
        s.copy += s.a.length;
        s.a = Array(s.cap).fill(null);
        rec(`把 ${s.B.a.length} 個元素逐一複製到 B（這次 push 花 O(n)）。`);
        s.a = s.B.a; s.cap = nc; s.B = null;
        rec('A = B，舊陣列回收。', { hold: 900 });
      }
      s.a.push(x); s.n++; s.ins++;
      rec(`push(${x})：有空位，直接寫入。`, { c: { ['v' + x]: 'ok' }, hold: a === 'push8' ? 500 : 900 });
    }
    rec(v.st === 'dbl'
      ? `n = ${s.n}：複製次數是 1+2+4+…，永遠小於 2n，總工作量 ≤ 3n → 每次 push <b>攤銷 O(1)</b>。`
      : `n = ${s.n}：每 ${v.c} 次就要重新配置一次，複製量是 c+2c+3c+… → 總工作量 O(n²)，每次 push <b>攤銷 O(n)</b>。`);
  },
};

/* ── Credit 記帳法 ── */
const credit = {
  actions: [{ id: 'push', label: 'push（收 3 點）', primary: true }],
  size: [760, 200],
  intro: '每次 push 收 <b>3 點</b>：1 點付自己的寫入，另外 2 點存起來，留給下次擴充時的複製。只要存款永遠不為負，每次 push 的攤銷成本就是常數。',
  init: () => ({ cap: 4, cells: [{ x: 1, $: 0 }, { x: 2, $: 0 }] }),
  view(s) {
    const items = [];
    const w = Math.min(44, Math.floor(700 / s.cap) - 4);
    for (let i = 0; i < s.cap; i++) items.push(box('c' + i, 30 + i * (w + 4) + w / 2, 110, '', { w, c: 'cell' }));
    let bank = 0;
    s.cells.forEach((e, i) => {
      const x = 30 + i * (w + 4) + w / 2;
      items.push(box('v' + e.x, x, 110, e.x, { w: w - 4, h: 30 }));
      for (let k = 0; k < e.$; k++) items.push(circle(`m${e.x}-${k}`, x, 72 - k * 22, '$', { r: 9, c: 'ok', size: 11 }));
      bank += e.$;
    });
    items.push(label('b', 30, 170, `存款 ${bank} 點　容量 ${s.cap}　元素 ${s.cells.length}`, { anchor: 'start', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    if (s.cells.length >= 16) return rec('示範到 16 個為止，按「重設」再看一次。');
    if (s.cells.length === s.cap) {
      rec('滿了，要擴充成兩倍。複製每個元素需要 1 點，從存款付。', { c: Object.fromEntries(s.cells.map((e) => ['v' + e.x, 'hl'])) });
      let need = s.cells.length;
      for (const e of s.cells) while (need && e.$) { e.$--; need--; }
      s.cap *= 2;
      rec(`複製費用付清（${need === 0 ? '存款剛好夠用' : `還差 ${need} 點，是一開始就放著的 2 個元素`}）。`);
    }
    const x = s.cells.length + 1;
    s.cells.push({ x, $: 2 });
    rec(`push(${x})：收 3 點，1 點付寫入，2 點放在新元素上。`, { c: { ['v' + x]: 'ok' } });
  },
};

/* ── 陣列實作堆疊 ── */
const STACK_CODE = {
  push: ['push(o)', '  if t == S.length - 1', '    print "stack is full, stops"', '  else', '    t = t + 1', '    S[t] = o'],
  pop: ['pop()', '  if isEmpty()', '    print "stack is empty, stops"', '  else', '    t = t - 1', '    return S[t + 1]'],
  top: ['top()', '  if isEmpty() 報錯', '  return S[t]', '', 'size():    return t + 1', 'isEmpty(): return t < 0'],
};
const stackSim = {
  inputs: [{ key: 'x', label: '元素', value: '7' }],
  ranges: [{ key: 'n', label: '陣列大小 n', min: 3, max: 7, value: 5 }],
  actions: [{ id: 'push', label: 'push', primary: true }, { id: 'pop', label: 'pop' }, { id: 'top', label: 'top' }],
  code: (v) => STACK_CODE[v._op ?? 'push'],
  size: [760, 320],
  intro: '<b>後進先出 (LIFO)</b>。t 指著最上面那個元素；空的時候 t = −1。',
  init: (v) => ({ a: [], n: v.n, t: -1, out: null }),
  view(s) {
    const items = [];
    const Y = (i) => 280 - i * 38;
    for (let i = 0; i < s.n; i++) items.push(box('c' + i, 300, Y(i), '', { w: 100, h: 36, c: 'cell' }), label('ix' + i, 236, Y(i) + 4, i, { sub: true }));
    s.a.forEach((e) => items.push(box(e.k, 300, Y(s.a.indexOf(e)), e.x, { w: 90, h: 32, from: [520, 40] })));
    items.push(ptr('t', 354, s.t < 0 ? 304 : Y(s.t), `t = ${s.t}`, { dir: 'left', c: 'a', len: 36 }));
    if (s.out) items.push(box(s.out.k, 560, 60, s.out.x, { w: 90, h: 32, c: 'ok', sub: '回傳值' }));
    items.push(label('sz', 480, 280, `size() = ${s.t + 1}`, { anchor: 'start', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    v._op = a;
    s.out = null;
    if (a === 'push') {
      const x = String(v.x).trim().slice(0, 6);
      if (!x) return rec('請輸入元素。');
      rec(`push(${esc(x)})：t 是否等於 n − 1 = ${s.n - 1}？`, { line: 1, vars: { t: s.t } });
      if (s.t === s.n - 1) return rec('<b>堆疊滿了</b>。陣列大小固定是這種實作的限制（解法：可擴充陣列）。', { line: 2, c: { t: 'bad' } });
      s.t++;
      rec(`t 加 1 變成 ${s.t}。`, { line: 4, vars: { t: s.t } });
      const e = { k: nid(), x };
      s.a.push(e);
      rec(`放進 S[${s.t}]。只動一格 → <b>O(1)</b>。`, { line: 5, c: { [e.k]: 'ok' }, vars: { t: s.t } });
    } else {
      rec(`${a}()：先檢查是不是空的。`, { line: 1, vars: { t: s.t } });
      if (s.t < 0) return rec('<b>堆疊是空的</b>，沒有東西可以' + (a === 'pop' ? '彈出' : '看') + '。', { line: a === 'pop' ? 2 : 1 });
      const e = s.a[s.t];
      if (a === 'top') return rec(`top() 回傳 <b>${esc(e.x)}</b>，但<b>不移除</b>它。`, { line: 2, c: { [e.k]: 'ok' } });
      rec(`最上面是 ${esc(e.x)}。`, { line: 3, c: { [e.k]: 'hl' } });
      s.t--;
      s.a.pop();
      s.out = e;
      rec(`t 減 1，回傳 <b>${esc(e.x)}</b>。<code>t = t-1; return S[t+1]</code> 回傳的就是剛才的頂端。`, { line: [4, 5], vars: { t: s.t } });
    }
  },
};

/* ── 用堆疊反轉陣列 ── */
const stackReverse = {
  inputs: [{ key: 'list', label: '資料', value: 'w x y z h', width: 160 }],
  actions: [{ id: 'run', label: '▶ 反轉', primary: true }],
  demo: 'run',
  size: [760, 300],
  code: ['for i = 0 to n-1', '  S.push(A[i])', 'for i = 0 to n-1', '  A[i] = S.pop()'],
  intro: '利用 LIFO：依序全部推進去，再依序彈出來，順序就反過來了。',
  init(v) {
    const vals = String(v.list).split(/[,\s]+/).filter(Boolean).slice(0, 7);
    return { a: (vals.length ? vals : ['w', 'x', 'y']).map((x) => ({ k: nid(), x })), st: [] };
  },
  view(s) {
    const items = [label('la', 40, 45, 'A', { bold: true }), label('ls', 640, 290, '堆疊 S', { bold: true })];
    s.a.forEach((_, i) => items.push(box('c' + i, 90 + i * 58, 40, '', { w: 52, c: 'cell', sub: i })));
    s.a.forEach((e, i) => e && items.push(box(e.k, 90 + i * 58, 40, e.x, { w: 46, h: 32 })));
    for (let i = 0; i < s.a.length; i++) items.push(box('sc' + i, 640, 254 - i * 36, '', { w: 70, h: 34, c: 'cell' }));
    s.st.forEach((e, i) => items.push(box(e.k, 640, 254 - i * 36, e.x, { w: 62, h: 30, c: 'a' })));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const n = s.a.length;
    rec('堆疊是空的。');
    for (let i = 0; i < n; i++) {
      const e = s.a[i];
      s.st.push(e); s.a[i] = null;
      rec(`push(A[${i}] = ${esc(e.x)})`, { line: 1, hold: 800 });
    }
    rec('全部進堆疊了；最後進去的在最上面。', { line: 2 });
    for (let i = 0; i < n; i++) {
      const e = s.st.pop();
      s.a[i] = e;
      rec(`A[${i}] = pop() → ${esc(e.x)}`, { line: 3, c: { [e.k]: 'ok' }, hold: 800 });
    }
    rec('反轉完成：每個元素 push、pop 各一次 → O(n) 時間、O(n) 額外空間。');
  },
};

/* ── 括號配對 / HTML 標籤配對 ── */
function matcher({ code, sample, tokenize, isOpen, isClose, matches, intro, inputLabel }) {
  return {
    inputs: [{ key: 'str', label: inputLabel, value: sample, width: 330 }],
    actions: [{ id: 'run', label: '▶ 掃描', primary: true }],
    demo: 'run',
    size: [760, 320],
    code,
    intro,
    init(v) {
      return { tk: tokenize(v.str).slice(0, 16), i: -1, st: [], mark: {} };
    },
    view(s) {
      const items = [];
      const w = Math.min(64, Math.floor(730 / Math.max(1, s.tk.length)) - 4);
      s.tk.forEach((t, i) => items.push(box('t' + i, 16 + i * (w + 4) + w / 2, 46, t, { w, c: s.mark[i] })));
      if (s.i >= 0) items.push(ptr('p', 16 + s.i * (w + 4) + w / 2, 26, 'i', { c: 'a', len: 8 }));
      items.push(label('sl', 380, 310, '堆疊 S（存尚未配對的開始符號）', { bold: true }));
      s.st.forEach((e, k) => items.push(box('s' + e.i, 380, 274 - k * 30, e.t, { w: 110, h: 27, c: 'a', from: [16 + e.i * (w + 4) + w / 2, 46] })));
      return items;
    },
    run(a, v, s, rec) {
      Object.assign(s, this.init(v));
      if (!s.tk.length) return rec('沒有可以掃描的符號。');
      rec('準備由左到右掃一次。');
      for (let i = 0; i < s.tk.length; i++) {
        s.i = i;
        const t = s.tk[i];
        if (isOpen(t)) {
          s.st.push({ t, i });
          s.mark[i] = 'a';
          rec(`<code>${esc(t)}</code> 是開始符號 → push。`, { line: [2, 3], hold: 900 });
        } else if (isClose(t)) {
          if (!s.st.length) {
            s.mark[i] = 'bad';
            return rec(`<code>${esc(t)}</code> 是結束符號，但堆疊是空的 → <b>false</b>（沒有東西可以配）。`, { line: [5, 6] });
          }
          const top = s.st.at(-1);
          if (!matches(top.t, t)) {
            s.mark[i] = 'bad'; s.mark[top.i] = 'bad';
            return rec(`pop 出 <code>${esc(top.t)}</code>，和 <code>${esc(t)}</code> <b>種類不同</b> → false。`, { line: [7, 8], c: { ['s' + top.i]: 'bad' } });
          }
          rec(`<code>${esc(t)}</code> 要和堆疊頂端 <code>${esc(top.t)}</code> 配。`, { line: 7, c: { ['s' + top.i]: 'hl', ['t' + i]: 'hl' }, hold: 800 });
          s.st.pop();
          s.mark[i] = 'ok'; s.mark[top.i] = 'ok';
          rec('配對成功，pop 掉。', { line: 7, hold: 800 });
        } else {
          rec(`<code>${esc(t)}</code> 不是分組符號，略過。`, { line: 1, c: { ['t' + i]: 'hl' }, hold: 500 });
        }
      }
      s.i = -1;
      if (!s.st.length) rec('掃完且堆疊<b>空了</b> → <b>true</b>，全部配對成功。', { line: [9, 10] });
      else rec(`掃完但堆疊還有 ${s.st.length} 個沒配到 → <b>false</b>。`, { line: [11, 12], c: Object.fromEntries(s.st.map((e) => ['s' + e.i, 'bad'])) });
    },
  };
}
const MATCH_CODE = ['ParenMatch(X, n)', 'for i = 0 to n-1', '  if X[i] is opening', '    S.push(X[i])', '  else if X[i] is closing', '    if S.isEmpty()', '      return false', '    if S.pop() 與 X[i] 種類不符', '      return false', 'if S.isEmpty()', '  return true', 'else', '  return false'];
const paren = matcher({
  code: MATCH_CODE, inputLabel: '算式', sample: '()(()){([()])}',
  intro: '試試講義的錯誤例子：<code>)(()){([()])}</code> 或 <code>({[])}</code>。',
  tokenize: (s) => [...String(s).replace(/\s/g, '')],
  isOpen: (t) => '([{'.includes(t),
  isClose: (t) => ')]}'.includes(t),
  matches: (a, b) => '([{'.indexOf(a) === ')]}'.indexOf(b),
});
const html = matcher({
  code: MATCH_CODE, inputLabel: 'HTML', sample: '<body><h1>Title</h1><p><b>Hi</b></p></body>',
  intro: '同一個演算法：<code>&lt;tag&gt;</code> 是開始符號，<code>&lt;/tag&gt;</code> 是結束符號。改成 <code>&lt;b&gt;&lt;i&gt;x&lt;/b&gt;&lt;/i&gt;</code> 看交錯巢狀怎麼被抓到。',
  tokenize: (s) => String(s).match(/<\/?[a-zA-Z0-9]+>|[^<\s]+/g) ?? [],
  isOpen: (t) => /^<[^/].*>$/.test(t),
  isClose: (t) => /^<\/.*>$/.test(t),
  matches: (a, b) => a.slice(1) === b.slice(2),
});

/* ── 直線陣列佇列的問題 ── */
const linearQueue = {
  options: [{ key: 'm', label: 'dequeue 做法', choices: [['shift', '每次把後面往前搬（front 固定在 0）'], ['drift', '只移動 f（不搬）']] }],
  actions: [{ id: 'enq', label: 'enqueue', primary: true }, { id: 'deq', label: 'dequeue' }],
  size: [760, 170],
  intro: '先看直接用陣列做佇列會遇到什麼問題，才知道為什麼需要<b>環狀</b>。',
  init: () => ({ a: ['A', 'B', 'C', 'D', 'E', null, null, null], f: 0, r: 5, n: 5 }),
  view(s) {
    const o = { x: 40, w: 60 };
    const items = array('a', Array(8).fill(null), { ...o, y: 80 });
    s.a.forEach((x, i) => x && items.push(box('q' + x, cellX(i, o), 80, x, { w: 52, h: 32, from: [700, 80] })));
    items.push(ptr('f', cellX(s.f, o) - 9, 58, 'f', { c: 'a' }), ptr('r', (s.r < 8 ? cellX(s.r, o) : 570) + 9, 104, 'r', { dir: 'up', c: 'hl' }));
    return items;
  },
  run(a, v, s, rec) {
    if (a === 'enq') {
      if (s.r >= 8) return rec(v.m === 'drift' && s.f > 0 ? `<b>r 撞到陣列尾端了</b>，可是前面明明還有 ${s.f} 個空格！解法：讓索引繞回開頭（環狀陣列）。` : '陣列滿了。', { c: { r: 'bad' } });
      const x = String.fromCharCode(65 + (s.n++ % 26));
      s.a[s.r] = x;
      s.r++;
      return rec(`enqueue(${x})：放在 r，r 右移。O(1)。`, { c: { ['q' + x]: 'ok' } });
    }
    if (s.f >= s.r) return rec('佇列是空的。');
    const x = s.a[s.f];
    rec(`dequeue()：移除前端 ${x}。`, { c: { ['q' + x]: 'bad' } });
    s.a[s.f] = null;
    if (v.m === 'drift') {
      s.f++;
      return rec('只把 f 右移 → O(1)，但前面的空格再也用不到。', { c: { f: 'hl' } });
    }
    rec('前端空了。');
    for (let i = 1; i < s.r; i++) {
      s.a[i - 1] = s.a[i];
      s.a[i] = null;
      rec(`${s.a[i - 1]} 往前搬。`, { c: { ['q' + s.a[i - 1]]: 'hl' }, hold: 500 });
    }
    s.r--;
    rec('每次 dequeue 都要搬 n − 1 個元素 → <b>O(n)</b>，太慢。');
  },
};

/* ── 環狀陣列佇列 ── */
const CQ_CODE = {
  enq: ['enqueue(o)', '  if size() == N - 1', '    print "queue is full, stop"', '  else', '    Q[r] = o', '    r = (r + 1) mod N'],
  deq: ['dequeue()', '  if isEmpty()', '    print "queue is empty, stop"', '  else', '    o = Q[f]      // 講義誤植為 Q[r]', '    f = (f + 1) mod N', '    return o'],
};
const circularQueue = {
  inputs: [{ key: 'x', label: '元素', value: 'A' }],
  ranges: [{ key: 'N', label: '陣列大小 N', min: 4, max: 10, value: 8 }],
  actions: [{ id: 'enq', label: 'enqueue', primary: true }, { id: 'deq', label: 'dequeue' }],
  code: (v) => CQ_CODE[v._op ?? 'enq'],
  size: [760, 340],
  intro: '把陣列<b>想成一個環</b>：索引走到 N−1 之後回到 0。f 指前端元素，r 指「後端元素的下一格」。上面是環、下面是實際的記憶體（直線陣列）。',
  init: (v) => ({ N: v.N, a: Array(v.N).fill(null), f: 0, r: 0, out: null, n: 0 }),
  view(s) {
    const items = [], N = s.N, cx = 270, cy = 130, R = 88;
    const at = (i, rr) => [cx + rr * Math.cos((i / N) * 2 * Math.PI - Math.PI / 2), cy + rr * Math.sin((i / N) * 2 * Math.PI - Math.PI / 2)];
    const low = (i) => 60 + i * 56;
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i, R), [ix, iy] = at(i, R - 34);
      items.push(circle('c' + i, x, y, '', { r: 22, c: 'ghost' }), label('ci' + i, ix, iy + 4, i, { sub: true }), box('l' + i, low(i), 306, '', { w: 52, c: 'cell', sub: i }));
    }
    s.a.forEach((e, i) => {
      if (!e) return;
      const [x, y] = at(i, R);
      items.push(circle(e.k, x, y, e.x, { r: 19, c: 'a', from: [600, 130] }), box(e.k + 'b', low(i), 306, e.x, { w: 46, h: 32, c: 'a' }));
    });
    const [fx, fy] = at(s.f, R + 24), [rx, ry] = at(s.r, R + 24);
    const same = s.f === s.r;
    items.push(circle('fm', fx - (same ? 13 : 0), fy, 'f', { r: 11, c: 'ok' }), circle('rm', rx + (same ? 13 : 0), ry, 'r', { r: 11, c: 'hl' }));
    const size = (N - s.f + s.r) % N;
    items.push(label('i1', 480, 60, `f = ${s.f}　r = ${s.r}`, { anchor: 'start', bold: true }), label('i2', 480, 90, `size = (N−f+r) mod N = ${size}`, { anchor: 'start' }), label('i3', 480, 118, `isEmpty = (f == r) → ${s.f === s.r}`, { anchor: 'start' }), label('i4', 480, 146, `isFull = size == N−1 → ${size === N - 1}`, { anchor: 'start' }));
    if (s.out) items.push(circle(s.out.k, 560, 210, s.out.x, { r: 19, c: 'ok', sub: '回傳值' }));
    return items;
  },
  run(a, v, s, rec) {
    v._op = a;
    s.out = null;
    const size = () => (s.N - s.f + s.r) % s.N;
    const vars = () => ({ f: s.f, r: s.r, size: size() });
    if (a === 'enq') {
      const x = String(v.x).trim().slice(0, 3);
      if (!x) return rec('請輸入元素。');
      rec(`enqueue(${esc(x)})：size 是否等於 N − 1 = ${s.N - 1}？`, { line: 1, vars: vars() });
      if (size() === s.N - 1) return rec('<b>佇列滿了</b>。故意空一格不用：如果全部放滿，f == r，會和「空的」分不出來。', { line: 2, c: { ['c' + s.r]: 'bad' }, vars: vars() });
      const e = { k: nid(), x };
      s.a[s.r] = e;
      rec(`寫到 Q[r] = Q[${s.r}]。`, { line: 4, c: { [e.k]: 'hl' }, vars: vars() });
      const old = s.r;
      s.r = (s.r + 1) % s.N;
      rec(`r = (${old} + 1) mod ${s.N} = <b>${s.r}</b>${s.r < old ? '，<b>繞回開頭了！</b>' : ''}`, { line: 5, c: { rm: 'hl' }, vars: vars() });
      s.n++;
      rec.set('x', String.fromCharCode(65 + (s.n % 26)));
    } else {
      rec('dequeue()：f == r 嗎？', { line: 1, vars: vars() });
      if (s.f === s.r) return rec('<b>佇列是空的</b>。', { line: 2, vars: vars() });
      const e = s.a[s.f];
      rec(`取出 Q[f] = Q[${s.f}] = ${esc(e.x)}。`, { line: 4, c: { [e.k]: 'hl', [e.k + 'b']: 'hl' }, vars: vars() });
      s.a[s.f] = null;
      const old = s.f;
      s.f = (s.f + 1) % s.N;
      s.out = e;
      rec(`f = (${old} + 1) mod ${s.N} = <b>${s.f}</b>。沒有任何元素需要搬移 → <b>O(1)</b>。`, { line: [5, 6], vars: vars() });
    }
  },
};

/* ── Round robin ── */
const roundRobin = {
  actions: [{ id: 'step', label: '服務下一個', primary: true }, { id: 'all', label: '▶ 跑到全部完成' }],
  size: [760, 190],
  code: ['repeat', '  e = Q.dequeue()', '  服務 e（用一個時間片）', '  Q.enqueue(e)   // 還沒做完才放回去'],
  intro: '分時系統：每個行程輪流用 CPU 一個時間片（這裡 = 2 單位），沒做完就排回隊尾。',
  init: () => ({ q: [{ k: 'p1', n: 'P1', left: 5 }, { k: 'p2', n: 'P2', left: 2 }, { k: 'p3', n: 'P3', left: 3 }, { k: 'p4', n: 'P4', left: 1 }], cpu: null, t: 0 }),
  view(s) {
    const items = [region('cpur', 560, 40, 150, 90, 'CPU'), label('ql', 40, 40, '佇列（左邊是 front）', { anchor: 'start', bold: true }), label('time', 40, 170, `時間 = ${s.t}`, { anchor: 'start', bold: true })];
    s.q.forEach((p, i) => items.push(box(p.k, 90 + i * 100, 90, `${p.n}　剩 ${p.left}`, { w: 90, h: 40 })));
    if (s.cpu) items.push(box(s.cpu.k, 635, 90, `${s.cpu.n}　剩 ${s.cpu.left}`, { w: 90, h: 40, c: 'hl' }));
    return items;
  },
  run(a, v, s, rec) {
    if (!s.q.length) return rec('所有行程都完成了，按「重設」再跑一次。');
    do {
      s.cpu = s.q.shift();
      rec(`dequeue → ${s.cpu.n} 上 CPU。`, { line: 1, hold: 800 });
      const used = Math.min(2, s.cpu.left);
      s.cpu.left -= used;
      s.t += used;
      rec(`${s.cpu.n} 執行 ${used} 單位。`, { line: 2, hold: 800 });
      const p = s.cpu;
      s.cpu = null;
      if (p.left) { s.q.push(p); rec(`${p.n} 還沒做完 → enqueue 回隊尾。`, { line: 3, c: { [p.k]: 'a' }, hold: 900 }); }
      else rec(`${p.n} <b>完成</b>，離開系統。`, { line: 3, hold: 900 });
    } while (a === 'all' && s.q.length);
  },
};

/* ── Deque ── */
const deque = {
  inputs: [{ key: 'x', label: '元素', value: '9' }],
  actions: [{ id: 'if', label: 'insertFirst', primary: true }, { id: 'il', label: 'insertLast' }, { id: 'rf', label: 'removeFirst' }, { id: 'rl', label: 'removeLast' }],
  size: [760, 170],
  intro: '<b>雙端佇列</b>：前後兩端都能放、都能拿。只用一端就是堆疊，一端進另一端出就是佇列。',
  init: () => ({ q: [{ k: nid(), x: '3' }, { k: nid(), x: '5' }, { k: nid(), x: '8' }], out: null }),
  view(s) {
    const items = [region('tube', 60, 55, 640, 54, '')];
    const start = 380 - ((s.q.length - 1) * 56) / 2;
    s.q.forEach((e, i) => items.push(box(e.k, start + i * 56, 82, e.x, { w: 48 })));
    items.push(label('f', 90, 40, '前端 first', { bold: true }), label('r', 670, 40, '後端 last', { bold: true }), label('sz', 380, 135, `size = ${s.q.length}`, { sub: true }));
    if (s.out) items.push(box(s.out.k, s.out.front ? 90 : 670, 140, s.out.x, { w: 48, c: 'ok' }));
    return items;
  },
  run(a, v, s, rec) {
    s.out = null;
    const names = { if: 'insertFirst', il: 'insertLast', rf: 'removeFirst', rl: 'removeLast' };
    if (a[0] === 'i') {
      const x = String(v.x).trim().slice(0, 4);
      if (!x) return rec('請輸入元素。');
      if (s.q.length >= 10) return rec('示範畫面最多 10 個。');
      const e = { k: nid(), x, from: null };
      if (a === 'if') s.q.unshift(e); else s.q.push(e);
      return rec(`${names[a]}(${esc(x)})`, { c: { [e.k]: 'ok' }, mod: {} });
    }
    if (!s.q.length) return rec(`${names[a]}()：deque 是空的。`);
    const front = a === 'rf';
    const e = front ? s.q[0] : s.q.at(-1);
    rec(`${names[a]}() 要拿走 ${esc(e.x)}。`, { c: { [e.k]: 'hl' } });
    if (front) s.q.shift(); else s.q.pop();
    s.out = { ...e, front };
    rec(`回傳 <b>${esc(e.x)}</b>。`);
  },
};

/* ── 後序式求值 ── */
const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b };
const postfix = {
  inputs: [{ key: 'e', label: '後序式（單位數可連寫）', value: '2 4 6 + *', width: 220 }],
  actions: [{ id: 'run', label: '▶ 求值', primary: true }],
  demo: 'run',
  size: [760, 300],
  code: ['PostfixEvaluation(expression)', '  Initialize stack S', '  由左到右掃描每個符號 c', '  if c is operand', '    push(S, c)', '  else // operator', '    a = pop(S)   // 右運算元', '    b = pop(S)   // 左運算元', '    push(S, b ⊕ a)', '  return pop(S)'],
  intro: '後序式不需要括號。掃一次：遇到數字就堆起來，遇到運算子就拿上面兩個來算。',
  init(v) {
    const raw = String(v.e).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    const tk = /\d\d/.test(raw) || /\d\s+\d/.test(raw) ? raw.match(/\d+|[+\-*/]/g) ?? [] : raw.match(/\d|[+\-*/]/g) ?? [];
    return { tk: tk.slice(0, 15), i: -1, st: [], mark: {}, calc: '' };
  },
  view(s) {
    const items = [];
    s.tk.forEach((t, i) => items.push(box('t' + i, 40 + i * 46, 46, t, { w: 40, c: s.mark[i] })));
    if (s.i >= 0) items.push(ptr('p', 40 + s.i * 46, 26, '', { c: 'a', len: 14 }));
    items.push(label('sl', 200, 292, '運算元堆疊', { bold: true }), label('calc', 500, 170, s.calc, { bold: true, size: 20 }));
    s.st.forEach((e, k) => items.push(box(e.k, 200, 256 - k * 34, e.x, { w: 80, h: 30, c: 'a', from: e.from })));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    if (!s.tk.length) return rec('沒有可以讀的符號。');
    rec('堆疊是空的。', { line: 1 });
    for (let i = 0; i < s.tk.length; i++) {
      s.i = i; s.mark[i] = 'hl'; s.calc = '';
      const c = s.tk[i];
      if (!OPS[c]) {
        s.st.push({ k: nid(), x: Number(c), from: [40 + i * 46, 46] });
        rec(`${c} 是運算元 → push。`, { line: [3, 4], hold: 900 });
      } else {
        if (s.st.length < 2) return rec(`<b>後序式不合法</b>：運算子 ${c} 需要兩個運算元。`, { line: [6, 7] });
        const x = s.st.pop(), y = s.st.pop();
        const r = Math.round(OPS[c](y.x, x.x) * 1000) / 1000;
        s.calc = `${y.x} ${c} ${x.x} = ?`;
        rec(`${c} 是運算子：pop 兩次，a = ${x.x}、b = ${y.x}。順序是 <b>b ${c} a</b>（減法、除法不能顛倒）。`, { line: [6, 7] });
        s.calc = `${y.x} ${c} ${x.x} = ${r}`;
        s.st.push({ k: nid(), x: r, from: [500, 165] });
        rec(`把結果 <b>${r}</b> push 回去。`, { line: 8, hold: 1000 });
      }
      s.mark[i] = 'dim';
    }
    s.i = -1; s.calc = '';
    if (s.st.length !== 1) return rec('<b>後序式不合法</b>：掃完後堆疊應該只剩一個值。');
    rec(`掃描完畢，答案是 <b>${s.st[0].x}</b>。`, { line: 9, c: { [s.st[0].k]: 'ok' } });
  },
};

/* ── 中序轉後序 ── */
const PREC = { '+': 1, '-': 1, '*': 2, '/': 2 };
const infix = {
  inputs: [{ key: 'e', label: '中序式', value: 'A+B*C-D', width: 220 }],
  actions: [{ id: 'run', label: '▶ 轉換', primary: true }],
  demo: 'run',
  size: [760, 280],
  code: ['由左到右讀每個符號', '  運算元 → 直接輸出', "  '(' → push", "  ')' → 一直 pop 輸出到 '(' 為止", '  運算子 op：', '    while 頂端優先權 ≥ op 的優先權', '      pop 頂端並輸出', '    push op', '讀完後，堆疊剩下的依序 pop 輸出'],
  intro: '運算子要<b>先忍著不輸出</b>，等到知道後面沒有優先權更高的才放出來。試試 <code>A*B+C</code>、<code>(A+B)*C+D+E*F-G</code>。',
  init(v) {
    const tk = (String(v.e).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').match(/[A-Za-z0-9]+|[+\-*/()]/g) ?? []).slice(0, 17);
    return { tk, i: -1, st: [], out: [], mark: {} };
  },
  view(s) {
    const items = [label('il', 8, 50, '輸入', { anchor: 'start', sub: true }), label('ol', 8, 240, '輸出', { anchor: 'start', sub: true }), label('sl', 700, 214, '運算子堆疊', { sub: true })];
    s.tk.forEach((t, i) => items.push(box('t' + i, 62 + i * 38, 46, t, { w: 34, c: s.mark[i] })));
    if (s.i >= 0) items.push(ptr('p', 62 + s.i * 38, 26, '', { c: 'a', len: 14 }));
    s.out.forEach((e, k) => items.push(box('o' + e.i, 62 + k * 38, 236, e.t, { w: 34, c: 'ok' })));
    s.st.forEach((e, k) => items.push(box('o' + e.i, 700, 188 - k * 34, e.t, { w: 50, h: 30, c: 'a', from: [62 + e.i * 38, 46] })));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    if (!s.tk.length) return rec('沒有可以讀的符號。');
    const top = () => s.st.at(-1);
    const emit = () => s.out.push(s.st.pop());
    rec('堆疊與輸出都是空的。', { line: 0 });
    for (let i = 0; i < s.tk.length; i++) {
      s.i = i; s.mark[i] = 'hl';
      const t = s.tk[i];
      if (t === '(') { s.st.push({ t, i }); rec("'(' 先推進堆疊當作擋板。", { line: 2, hold: 900 }); }
      else if (t === ')') {
        while (s.st.length && top().t !== '(') { emit(); rec('遇到右括號：把括號內的運算子倒出來。', { line: 3, hold: 800 }); }
        if (!s.st.length) return rec('<b>括號不配對</b>：多了一個 )。');
        s.st.pop();
        rec("'(' 丟掉（後序式不需要括號）。", { line: 3, hold: 900 });
      } else if (PREC[t]) {
        while (s.st.length && PREC[top().t] >= PREC[t]) {
          const x = top().t;
          emit();
          rec(`頂端 ${x} 的優先權 ≥ ${t} → 先把 ${x} 輸出。`, { line: [5, 6] });
        }
        s.st.push({ t, i });
        rec(s.st.length > 1 && s.st.at(-2).t !== '(' ? `${t} 的優先權比底下的 ${s.st.at(-2).t} 高 → 直接 push。` : `push ${t}。`, { line: 7, hold: 1000 });
      } else {
        s.out.push({ t, i });
        rec(`${esc(t)} 是運算元 → 直接輸出。`, { line: 1, hold: 700 });
      }
      s.mark[i] = 'dim';
    }
    s.i = -1;
    while (s.st.length) {
      if (top().t === '(') return rec('<b>括號不配對</b>：少了一個 )。');
      emit();
      rec('讀完了，清空堆疊。', { line: 8, hold: 800 });
    }
    rec(`後序式：<b><code>${esc(s.out.map((e) => e.t).join(' '))}</code></b>。運算元順序不變，只有運算子的位置改變。`);
  },
};

export default {
  'ch3-highscore': highscore,
  'ch3-grid': grid,
  'ch3-dyn': dyn,
  'ch3-credit': credit,
  'ch3-stack': stackSim,
  'ch3-stackrev': stackReverse,
  'ch3-paren': paren,
  'ch3-html': html,
  'ch3-linq': linearQueue,
  'ch3-circq': circularQueue,
  'ch3-rr': roundRobin,
  'ch3-deque': deque,
  'ch3-postfix': postfix,
  'ch3-infix': infix,
};
