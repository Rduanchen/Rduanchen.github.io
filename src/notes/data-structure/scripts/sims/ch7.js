import { box, circle, label, ptr, edge, region, line, num, shuffle, randInt } from '../kit.js';
import { esc } from '../engine.js';

let uid = 0;
const id = (p = 'm') => p + uid++;

/* ── Map vs Dictionary ADT（未排序串列實作）── */
const mapAdt = {
  options: [{ key: 't', label: 'ADT', choices: [['map', 'Map（key 不可重複）'], ['dict', 'Dictionary（key 可重複）']] }],
  inputs: [{ key: 'k', label: 'key', value: '2' }, { key: 'val', label: 'value', value: 'E' }],
  actions: [{ id: 'put', label: 'put / insert', primary: true }, { id: 'get', label: 'get / find' }, { id: 'all', label: 'findAll' }, { id: 'remove', label: 'remove' }],
  size: [760, 180],
  intro: (v) => (v.t === 'map' ? '<b>Map</b>：put 遇到相同的 key 會<b>取代</b>舊值並回傳舊值；找不到回傳 null。' : '<b>Dictionary</b>：insert 永遠新增一筆（key 可重複）；find 回傳找到的第一筆，findAll 回傳全部。'),
  init: () => ({ L: [['5', 'A'], ['7', 'B'], ['2', 'C'], ['8', 'D']].map(([k, val]) => ({ id: id(), k, val })), out: '' }),
  view(s) {
    const items = [box('H', 40, 80, 'header', { w: 56, c: 'ghost' })];
    let prev = 'H';
    s.L.forEach((e, i) => {
      items.push(box(e.id, 116 + i * 68, 80, `(${e.k},${e.val})`, { w: 54, from: [116 + i * 68, 150] }), edge('e' + e.id, prev, e.id, { arrow: true }));
      prev = e.id;
    });
    items.push(box('T', 116 + s.L.length * 68 + 8, 80, 'trailer', { w: 56, c: 'ghost' }), edge('eT', prev, 'T', { arrow: true }));
    items.push(label('sz', 12, 30, `size() = ${s.L.length}　isEmpty() = ${!s.L.length}`, { anchor: 'start', bold: true }), label('out', 12, 160, s.out, { anchor: 'start', bold: true, size: 14 }));
    return items;
  },
  run(a, v, s, rec) {
    const k = String(v.k).trim().slice(0, 3), val = String(v.val).trim().slice(0, 3) || '?';
    const map = v.t === 'map';
    s.out = '';
    if (!k) return rec('請輸入 key。');
    const scan = (all) => {
      const hits = [];
      for (const e of s.L) {
        const hit = e.k === k;
        if (hit) hits.push(e);
        rec(`比較 key：${esc(e.k)} ${hit ? '==' : '≠'} ${esc(k)}`, { c: { [e.id]: hit ? 'ok' : 'hl' }, hold: 650 });
        if (hit && !all) break;
      }
      return hits;
    };
    if (a === 'put') {
      if (map) {
        const [hit] = scan(false);
        if (hit) {
          const old = hit.val;
          hit.val = val;
          s.out = `put 回傳 ${old}（舊值）`;
          return rec(`key 已存在 → 換成新值 ${esc(val)}，回傳舊值 <b>${esc(old)}</b>。`, { c: { [hit.id]: 'ok' } });
        }
      }
      if (s.L.length >= 8) return rec('畫面最多 8 筆。');
      const e = { id: id(), k, val };
      s.L.push(e);
      s.out = map ? 'put 回傳 null' : `insert 回傳 (${k},${val})`;
      return rec(map ? '沒有這個 key → 新增，回傳 null。因為要確認沒有重複，put 是 <b>O(n)</b>。' : '不用檢查重複，直接接在尾端 → insert 是 <b>O(1)</b>。', { c: { [e.id]: 'ok' } });
    }
    const hits = scan(a === 'all');
    if (a === 'all') {
      s.out = `findAll(${k}) → ${hits.length ? hits.map((e) => `(${e.k},${e.val})`).join(', ') : '（空）'}`;
      return rec(`findAll 一定要看完整個串列 → O(n)。${map ? '（Map 沒有這個操作，因為最多一筆。）' : ''}`, { c: Object.fromEntries(hits.map((e) => [e.id, 'ok'])) });
    }
    const hit = hits[0];
    if (!hit) { s.out = `${a}(${k}) → null`; return rec('整條串列都看完了，沒有 → <b>null</b>，最壞 O(n)。'); }
    if (a === 'get') { s.out = `回傳 ${map ? hit.val : `(${hit.k},${hit.val})`}`; return rec(`找到了，回傳 <b>${esc(hit.val)}</b>。`, { c: { [hit.id]: 'ok' } }); }
    rec('要移除這一筆。', { c: { [hit.id]: 'bad' } });
    s.L = s.L.filter((e) => e !== hit);
    s.out = `remove 回傳 ${map ? hit.val : `(${hit.k},${hit.val})`}`;
    rec('前後節點接起來。搜尋 O(n)，拔除本身 O(1)。');
  },
};

/* ── Hash code 與壓縮函數 ── */
const hashCode = {
  options: [{ key: 'm', label: 'hash code', choices: [['sum', 'Component sum（加總）'], ['poly', 'Polynomial（多項式 + Horner）']] }],
  ranges: [{ key: 'z', label: 'z（多項式用）', min: 2, max: 41, value: 33 }],
  inputs: [{ key: 'key', label: '字串 key', value: 'stop', width: 120 }],
  actions: [{ id: 'run', label: '▶ 計算', primary: true }, { id: 'ana', label: '比較 stop / pots' }],
  demo: 'run',
  size: [760, 210],
  intro: 'h(x) = h₂(h₁(x))：先用 <b>hash code</b> h₁ 把 key 變整數，再用<b>壓縮函數</b> h₂ 放進 [0, N−1]。',
  init: () => ({ ch: [], acc: null, idx: null, i: -1 }),
  view(s) {
    const items = [];
    s.ch.forEach((c, i) => items.push(box('c' + i, 60 + i * 60, 40, c, { w: 52, c: i === s.i ? 'hl' : undefined, sub: c.charCodeAt(0) })));
    items.push(label('a', 40, 110, 'h₁（hash code）', { anchor: 'start', sub: true }), box('acc', 200, 135, s.acc ?? '', { w: 320, c: 'a' }));
    items.push(label('m', 420, 110, 'h₂(y) = y mod 13', { anchor: 'start', sub: true }));
    for (let i = 0; i < 13; i++) items.push(box('b' + i, 30 + i * 54, 185, i, { w: 48, h: 30, c: s.idx === i ? 'ok' : 'cell' }));
    return items;
  },
  run(a, v, s, rec) {
    const z = v.z;
    const sum = (w) => [...w].reduce((t, c) => t + c.charCodeAt(0), 0);
    const poly = (w) => [...w].reduceRight((t, c) => (Math.imul(t, z) + c.charCodeAt(0)) >>> 0, 0);
    if (a === 'ana') {
      return rec('<b>字母相同、順序不同</b>的字串：加總法分不出來（一定碰撞）；多項式法把位置也算進去。', { tables: [{ title: `N = 13、z = ${z}`, head: ['key', '加總', '→ 格子', '多項式', '→ 格子'], rows: ['stop', 'pots', 'tops', 'spot'].map((w) => [w, sum(w), sum(w) % 13, poly(w), poly(w) % 13]) }] });
    }
    const w = [...String(v.key).replace(/\s/g, '').slice(0, 9)];
    if (!w.length) return rec('請輸入字串。');
    Object.assign(s, { ch: w, acc: 0, idx: null, i: -1 });
    rec('把 key 切成固定長度的片段：這裡每個字元是一個 aᵢ（下方是字元碼）。');
    if (v.m === 'sum') {
      let t = 0;
      w.forEach((c, i) => {
        t += c.charCodeAt(0);
        s.i = i; s.acc = t;
        rec(`累加 '${esc(c)}'：${t}`, { hold: 800 });
      });
    } else {
      let t = 0;
      for (let i = w.length - 1; i >= 0; i--) {
        const before = t;
        t = (Math.imul(t, z) + w[i].charCodeAt(0)) >>> 0;
        s.i = i; s.acc = t;
        rec(`Horner：p = a${i} + z·p = ${w[i].charCodeAt(0)} + ${z}×${before} = ${t}`, { hold: 1000 });
      }
    }
    s.i = -1; s.idx = s.acc % 13;
    rec(`壓縮：${s.acc} mod 13 = <b>${s.idx}</b>，放進第 ${s.idx} 格。${v.m === 'poly' ? 'Horner 法只要 n 次乘法和加法 → O(n)（溢位直接忽略）。' : ''}`);
  },
};

/* ── 雜湊表：chaining 與 open addressing ── */
const N = 13, Q = 7;
const h1 = (k) => ((k % N) + N) % N;
const d2 = (k) => Q - (((k % Q) + Q) % Q);
const probeAt = (m, k, j) => (m === 'linear' ? (h1(k) + j) % N : m === 'double' ? (h1(k) + j * d2(k)) % N : (h1(k) + j * j) % N);
const SLIDE_KEYS = [18, 41, 22, 44, 59, 32, 31, 73];
const bx = (i) => 34 + i * 58;
const HT_CODE = {
  chain: ['put(k, v)', '  i = h(k) = k mod N', '  在 A[i] 的串列找 k', '  找到就取代，否則加進串列'],
  linear: ['put(k, o)', '  if 表滿了: 丟例外', '  for j = 0 to N-1', '    i = (h(k) + j) mod N', '    if A[i] 是空的 或 AVAILABLE', '      A[i] = (k, o);  return'],
  double: ['put(k, o)', "  d(k) = 7 - (k mod 7)     // 第二個雜湊，不可為 0", '  for j = 0 to N-1', '    i = (h(k) + j·d(k)) mod N', '    if A[i] 是空的 或 AVAILABLE', '      A[i] = (k, o);  return'],
  quad: ['put(k, o)', '  for j = 0 to N-1', '    i = (h(k) + j²) mod N', '    if A[i] 是空的 或 AVAILABLE', '      A[i] = (k, o);  return', '  // 不保證能找到空格'],
};
const FORMULA = { chain: 'h(k) = k mod 13', linear: 'i = (h(k) + j) mod 13', double: 'i = (h(k) + j·(7 − k mod 7)) mod 13', quad: 'i = (h(k) + j²) mod 13' };
const table = {
  options: [{ key: 'm', label: '碰撞處理', choices: [['chain', 'Separate chaining'], ['linear', 'Linear probing'], ['double', 'Double hashing'], ['quad', 'Quadratic probing']] }],
  inputs: [{ key: 'k', label: 'key', value: '18' }],
  actions: [{ id: 'put', label: 'put', primary: true }, { id: 'get', label: 'get' }, { id: 'remove', label: 'remove' }, { id: 'demo', label: '▶ 插入講義 8 個 key' }],
  code: (v) => HT_CODE[v.m],
  size: (v) => [760, v.m === 'chain' ? 320 : 180],
  intro: (v) => `N = 13、h(x) = x mod 13。${{ chain: '每一格掛一條<b>鏈結串列</b>，撞在一起就排進同一條。', linear: '撞到就看<b>下一格</b>（環狀）。注意資料會愈黏愈成團（clustering）。', double: '撞到就用第二個雜湊函數決定<b>每次跳幾格</b>；N 是質數才能探遍所有格子。', quad: '撞到就跳 1、4、9…格。（講義只提到名稱，這裡一併示範作比較。）' }[v.m]}`,
  init: () => ({ a: Array(N).fill(null), chain: Array.from({ length: N }, () => []), cursor: null, probes: [] }),
  view(s, v) {
    const items = [];
    const chain = v.m === 'chain';
    const count = chain ? s.chain.reduce((t, c) => t + c.length, 0) : s.a.filter((e) => e && !e.gone).length;
    for (let i = 0; i < N; i++) {
      const e = s.a[i];
      items.push(box('c' + i, bx(i), 70, '', { w: 52, c: 'cell', sub: i }));
      if (chain) {
        let prev = 'c' + i;
        s.chain[i].forEach((e, j) => {
          items.push(box(e.id, bx(i), 138 + j * 46, e.k, { w: 46, h: 30, from: [bx(i), 20] }), edge('e' + e.id, prev, e.id, { arrow: true }));
          prev = e.id;
        });
      } else if (e) items.push(box(e.id, bx(i), 70, e.gone ? 'AVAIL' : e.k, { w: 46, h: 32, c: e.gone ? 'bad' : undefined, from: [380, 20] }));
    }
    s.probes.forEach(([i, j]) => items.push(label('pr' + j, bx(i), 122 + Math.max(0, s.probes.filter(([p], n) => p === i && n < s.probes.findIndex(([, t]) => t === j)).length) * 14, `j=${j}`, { sub: true })));
    if (s.cursor !== null) items.push(ptr('cur', bx(s.cursor), 49, '', { c: 'a', len: 20 }));
    items.push(label('f', 8, 16, FORMULA[v.m], { anchor: 'start', sub: true }), label('lf', 752, 16, `n = ${count}　負載因子 α = n/N = ${(count / N).toFixed(2)}`, { anchor: 'end', bold: true }));
    return items;
  },
  run(a, v, s, rec) {
    const m = v.m;
    s.probes = []; s.cursor = null;
    if (a === 'demo') {
      Object.assign(s, this.init(v));
      rec(`依序插入 ${SLIDE_KEYS.join(', ')}。`);
      for (const k of SLIDE_KEYS) this.op('put', k, v, s, rec);
      s.probes = []; s.cursor = null;
      return rec(m === 'linear' ? '完成。5～11 格連成一大團，之後落在這個區間的 key 都要探很多次（primary clustering）。' : m === 'double' ? '完成。跟 linear probing 比，資料分散得多。' : '完成。', { line: null });
    }
    const k = num(v.k, null);
    if (k === null || k < 0) return rec('請輸入非負整數 key。');
    this.op(a, k, v, s, rec);
  },
  op(a, k, v, s, rec) {
    const m = v.m;
    s.probes = [];
    const base = h1(k);
    if (m === 'chain') {
      const list = s.chain[base];
      s.cursor = base;
      rec(`h(${k}) = ${k} mod 13 = <b>${base}</b>`, { line: 1, c: { ['c' + base]: 'hl' }, hold: 800 });
      let hit = null;
      for (const e of list) {
        rec(`在串列裡比較 ${e.k} ${e.k === k ? '==' : '≠'} ${k}`, { line: 2, c: { [e.id]: e.k === k ? 'ok' : 'hl' }, hold: 650 });
        if (e.k === k) { hit = e; break; }
      }
      if (a === 'put') {
        if (hit) return rec(`${k} 已存在，更新 value。`, { line: 3, c: { [hit.id]: 'ok' } });
        if (list.length >= 4) return rec('畫面上每條串列最多顯示 4 個，換個 key 吧。');
        const e = { id: id('t'), k };
        list.push(e);
        return rec(list.length > 1 ? `第 ${base} 格已經有人（<b>碰撞</b>），接在同一條串列後面。` : `第 ${base} 格是空的，放進去。`, { line: 3, c: { [e.id]: 'ok' }, hold: 900 });
      }
      if (!hit) return rec(`串列走完了，<b>${k} 不在表裡</b>。`, { line: 2 });
      if (a === 'get') return rec(`找到 ${k}。期望串列長度 = α，所以期望 O(1 + α)。`, { c: { [hit.id]: 'ok' } });
      rec(`從串列移除 ${k}。`, { c: { [hit.id]: 'bad' } });
      s.chain[base] = list.filter((e) => e !== hit);
      return rec('移除完成。chaining 刪除就是一般的串列刪除。');
    }
    const openLine = { linear: [2, 3], double: [2, 3], quad: [1, 2] }[m];
    const putLine = { linear: [4, 5], double: [4, 5], quad: [3, 4] }[m];
    rec(`h(${k}) = ${k} mod 13 = <b>${base}</b>${m === 'double' ? `；d(${k}) = 7 − (${k} mod 7) = <b>${d2(k)}</b>` : ''}`, { line: m === 'double' ? 1 : openLine, hold: 800 });
    let firstFree = -1, found = -1;
    const seen = new Set();
    for (let j = 0; j < N; j++) {
      const i = probeAt(m, k, j);
      const e = s.a[i];
      s.cursor = i;
      s.probes.push([i, j]);
      const state = !e ? '空的' : e.gone ? 'AVAILABLE（刪除過）' : `放著 ${e.k}`;
      rec(`探測 j=${j} → 第 ${i} 格：${state}`, { line: openLine, c: { ['c' + i]: 'hl', ...(e ? { [e.id]: e.gone ? 'bad' : e.k === k ? 'ok' : 'hl' } : {}) }, vars: { 探測次數: j + 1 }, hold: 700 });
      if (e && !e.gone && e.k === k) { found = i; break; }
      if (e?.gone && firstFree < 0) firstFree = i;
      if (!e) { if (firstFree < 0) firstFree = i; break; }
      seen.add(i);
      /* put 遇到第一個可用格就能放（但仍要確認後面沒有同一個 key） */
    }
    if (a === 'put') {
      if (found >= 0) return rec(`${k} 已經在第 ${found} 格，更新 value。`, { line: putLine, c: { [s.a[found].id]: 'ok' } });
      if (firstFree < 0) return rec(m === 'quad' ? '<b>插入失敗</b>：quadratic probing 只會走到部分格子，即使表沒滿也可能找不到空位。' : '<b>表滿了</b>，丟出例外。開放定址的 α 不能超過 1。', { line: m === 'quad' ? 5 : 1 });
      s.cursor = firstFree;
      const e = { id: id('t'), k };
      const reuse = !!s.a[firstFree]?.gone;
      s.a[firstFree] = e;
      return rec(`放進第 <b>${firstFree}</b> 格${reuse ? '（重複利用 AVAILABLE 的格子）' : ''}。`, { line: putLine, c: { [e.id]: 'ok' }, hold: 1000 });
    }
    if (found < 0) return rec(`遇到空格或探完全部都沒看到 → <b>${k} 不在表裡</b>。`);
    if (a === 'get') return rec(`在第 ${found} 格找到 ${k}。`, { c: { [s.a[found].id]: 'ok' } });
    s.a[found] = { ...s.a[found], gone: true };
    rec(`第 ${found} 格不能直接清空，改放 <b>AVAILABLE</b> 記號：否則後面探測序列上的 key 會因為「遇到空格就停」而找不到。`, { c: { [s.a[found].id]: 'bad' } });
  },
};

/* ── 雜湊練習 ── */
const hashQuiz = {
  options: [{ key: 'm', label: '規則', choices: [['linear', 'Linear probing'], ['double', 'Double hashing']] }],
  actions: [{ id: 'new', label: '重新出題', primary: true }],
  size: [760, 130],
  intro: '👆 目前的 key 應該放進哪一格？直接點它。',
  init: () => ({ a: Array(N).fill(null), queue: shuffle(Array.from({ length: 90 }, (_, i) => i + 10)).slice(0, 8), miss: 0 }),
  view(s, v) {
    const items = [];
    for (let i = 0; i < N; i++) items.push(box('c' + i, bx(i), 70, s.a[i] ?? '', { w: 52, click: true, c: s.a[i] === null ? undefined : 'a', sub: i, aria: `第 ${i} 格` }));
    const k = s.queue[0];
    items.push(label('q', 8, 24, k === undefined ? `全部放完！點錯 ${s.miss} 次。` : `插入 key = ${k}　　${FORMULA[v.m]}`, { anchor: 'start', bold: true, size: 16 }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    rec('新的一組 key。');
  },
  click(cell, v, s, rec) {
    const k = s.queue[0];
    if (k === undefined) return;
    const i = +cell.slice(1);
    let want = -1;
    for (let j = 0; j < N; j++) { const p = probeAt(v.m, k, j); if (s.a[p] === null) { want = p; break; } }
    if (i !== want) {
      s.miss++;
      return rec(`❌ 不是第 ${i} 格。先算 h(${k}) = ${h1(k)}${v.m === 'double' ? `，步長 d = ${d2(k)}` : ''}；若已被占用就依規則往下找。`, { c: { [cell]: 'bad' } });
    }
    s.a[want] = k;
    s.queue.shift();
    rec(`✔ ${k} 放進第 ${want} 格。`, { c: { [cell]: 'ok' } });
  },
};

/* ── 排序搜尋表：二分搜尋 ── */
const BS = [2, 5, 6, 8, 11, 12, 15, 17, 19, 22, 23, 27, 31];
const searchTable = {
  inputs: [{ key: 'k', label: 'key', value: '12' }],
  actions: [{ id: 'find', label: 'find（二分搜尋）', primary: true }, { id: 'linear', label: '線性搜尋比較' }, { id: 'insert', label: 'insert' }, { id: 'remove', label: 'remove' }],
  size: [760, 180],
  code: ['find(k)', '  l = 0;  h = n - 1', '  while l ≤ h', '    m = ⌊(l + h) / 2⌋', '    if A[m] == k: return m', '    else if k < A[m]: h = m - 1', '    else: l = m + 1', '  return null'],
  intro: '用<b>排好序的陣列</b>做 dictionary：可以二分搜尋，每次丟掉一半。講義範例 find(12)。',
  init: () => ({ a: BS.map((x) => ({ id: id('s'), x })), l: null, h: null, m: null }),
  view(s) {
    const n = s.a.length;
    const w = Math.min(48, Math.floor(730 / Math.max(1, n)) - 4);
    const X = (i) => 16 + i * (w + 4) + w / 2;
    const items = [];
    s.a.forEach((e, i) => items.push(box(e.id, X(i), 85, e.x, { w, sub: i, c: s.l !== null && (i < s.l || i > s.h) ? 'dim' : undefined, from: [X(i), 20] })));
    const clamp = (i) => X(Math.max(0, Math.min(n - 1, i)));
    if (s.l !== null) items.push(ptr('l', clamp(s.l) - 6, 118, 'l', { dir: 'up', c: 'a' }), ptr('h', clamp(s.h) + 6, 118, 'h', { dir: 'up', c: 'a', len: 36 }));
    if (s.m !== null) items.push(ptr('m', X(s.m), 63, 'm', { c: 'hl' }));
    return items;
  },
  run(a, v, s, rec) {
    const k = num(v.k, null);
    Object.assign(s, { l: null, h: null, m: null });
    if (k === null) return rec('請輸入整數 key。');
    const A = s.a;
    if (a === 'linear') {
      for (let i = 0; i < A.length; i++) {
        s.m = i;
        const hit = A[i].x === k;
        rec(`第 ${i + 1} 次比較：${A[i].x}${hit ? ' == ' : ' ≠ '}${k}`, { c: { [A[i].id]: hit ? 'ok' : 'hl' }, hold: 500 });
        if (hit) return rec(`線性搜尋用了 <b>${i + 1}</b> 次比較。按 find 比比看。`, { c: { [A[i].id]: 'ok' } });
      }
      s.m = null;
      return rec(`看完 ${A.length} 個都沒有 → O(n)。`);
    }
    let l = 0, h = A.length - 1, cmp = 0;
    s.l = l; s.h = h;
    rec('一開始整個陣列都是候選。', { line: 1, vars: { l, h } });
    while (l <= h) {
      const m = (l + h) >> 1;
      s.m = m;
      cmp++;
      rec(`m = ⌊(${l}+${h})/2⌋ = ${m}，A[m] = ${A[m].x}`, { line: [3, 4], c: { [A[m].id]: 'hl' }, vars: { l, h, m, 比較次數: cmp } });
      if (A[m].x === k) break;
      if (k < A[m].x) { h = m - 1; s.h = h; rec(`${k} < ${A[m].x}：右半邊（含 m）全部不可能。`, { line: 5, vars: { l, h } }); }
      else { l = m + 1; s.l = l; rec(`${k} > ${A[m].x}：左半邊（含 m）全部不可能。`, { line: 6, vars: { l, h } }); }
    }
    const found = l <= h;
    if (a === 'find') {
      return rec(found ? `找到了，在索引 ${s.m}。只比較 <b>${cmp}</b> 次 → <b>O(log n)</b>。` : `l > h，<b>${k} 不存在</b>。比較 ${cmp} 次。`, { line: found ? 4 : 7, c: found ? { [A[s.m].id]: 'ok' } : {} });
    }
    const pos = found ? s.m : l;
    Object.assign(s, { l: null, h: null, m: null });
    if (a === 'insert') {
      if (A.length >= 15) return rec('畫面最多 15 個。');
      const e = { id: id('s'), x: k };
      A.splice(pos, 0, e);
      return rec(`搜尋只要 O(log n)，但插進索引 ${pos} 要把右邊 <b>${A.length - 1 - pos}</b> 個往右搬 → insert 是 <b>O(n)</b>。`, { c: { [e.id]: 'ok', ...Object.fromEntries(A.slice(pos + 1).map((x) => [x.id, 'hl'])) } });
    }
    if (!found) return rec(`${k} 不在表裡，無法刪除。`);
    rec(`刪除索引 ${pos}。`, { c: { [A[pos].id]: 'bad' } });
    A.splice(pos, 1);
    rec(`右邊 <b>${A.length - pos}</b> 個要左移補洞 → remove 是 <b>O(n)</b>。`, { c: Object.fromEntries(A.slice(pos).map((x) => [x.id, 'hl'])) });
  },
};

/* ── Skip list ── */
const NEG = -Infinity, POS = Infinity;
const keyText = (k) => (k === NEG ? '−∞' : k === POS ? '+∞' : k);
const tower = (k, level) => ({ id: id('k'), k, level });
const skip = {
  inputs: [{ key: 'k', label: 'key', value: '78' }],
  actions: [{ id: 'search', label: '搜尋', primary: true }, { id: 'insert', label: '插入（擲硬幣）' }, { id: 'remove', label: '刪除' }],
  size: [760, 300],
  intro: '最底層 S0 是完整的排序串列；每一層是下一層的<b>子集合</b>。搜尋：右邊的 key <b>比目標小就往右</b> (scan forward)，<b>比目標大就往下</b> (drop down)。',
  init: () => ({
    T: [tower(NEG, 3), tower(12, 0), tower(23, 1), tower(26, 0), tower(31, 2), tower(34, 1), tower(44, 0), tower(56, 0), tower(64, 1), tower(78, 0), tower(POS, 3)],
    at: null, path: [], coins: '', hl: {},
  }),
  view(s) {
    const items = [];
    const H = Math.max(...s.T.map((t) => t.level));
    const w = Math.min(46, Math.floor(700 / s.T.length) - 6);
    const gap = 700 / s.T.length;
    const X = (i) => 48 + i * gap + gap / 2;
    const Y = (l) => 250 - l * Math.min(52, 210 / Math.max(1, H));
    for (let l = 0; l <= H; l++) {
      items.push(label('S' + l, 8, Y(l) + 4, 'S' + l, { anchor: 'start', bold: true }));
      let prev = null;
      s.T.forEach((t, i) => {
        if (t.level < l) return;
        const nid = `${t.id}-${l}`;
        items.push(box(nid, X(i), Y(l), keyText(t.k), { w, h: 26, c: s.hl[nid], from: [X(i), 290] }));
        if (prev) items.push(edge('h' + nid, prev, nid, { arrow: true }));
        if (l > 0) items.push(edge('v' + nid, nid, `${t.id}-${l - 1}`));
        prev = nid;
      });
    }
    if (s.at) { const [i, l] = s.at; items.push(ptr('p', X(i), Y(l) - 14, 'p', { c: 'hl', len: 8 })); }
    if (s.coins) items.push(label('coin', 380, 290, s.coins, { bold: true, size: 14 }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, { at: null, coins: '', hl: {} });
    const k = num(v.k, null);
    if (k === null) return rec('請輸入整數 key。');
    const T = s.T;
    const found = T.find((t) => t.k === k);
    let flips = 0;
    if (a === 'insert') {
      if (found) return rec(`${k} 已經存在（這個示範的 key 不重複）。`);
      if (T.length >= 16) return rec('畫面放不下了，先刪幾個。');
      let i = 0;
      const coins = [];
      for (;;) {
        const head = Math.random() < 0.5 && i < 4;
        coins.push(head ? '正' : '反');
        s.coins = `擲硬幣：${coins.join(' ')}`;
        if (!head) break;
        i++;
        rec('擲出<b>正面</b>，再升一層。', { hold: 700 });
      }
      flips = i;
      rec(`擲到反面停止：正面 ${i} 次 → ${k} 要出現在 S0 ～ S${i}。（升到第 i 層的機率 1/2ⁱ）`);
      const H = T[0].level;
      if (flips >= H) {
        T[0].level = T.at(-1).level = flips + 1;
        rec(`i ≥ 目前高度：新增只含 ±∞ 的串列，讓最上層永遠是空的。`);
      }
    }
    if (a === 'remove' && !found) return rec(`${k} 不在 skip list 裡。`);
    let i = 0, l = T[0].level, cmp = 0;
    const nextAt = (i, l) => { let j = i + 1; while (T[j].level < l) j++; return j; };
    s.at = [i, l];
    rec(`從最上層的 −∞ 出發。`);
    const preds = [];
    for (;;) {
      const j = nextAt(i, l);
      const y = T[j].k;
      cmp++;
      const nid = `${T[j].id}-${l}`;
      s.hl[nid] = 'hl';
      /* 搜尋遇到相等就停；插入/刪除需要走到每一層的前一個位置 */
      if (y === k && a === 'search') {
        s.hl[nid] = 'ok';
        return rec(`S${l}：next = ${k}，<b>找到了！</b>共比較 ${cmp} 次。`, { vars: { 比較次數: cmp } });
      }
      if (y < k) {
        rec(`S${l}：next = ${keyText(y)} < ${k} → <b>往右</b>。`, { vars: { 比較次數: cmp }, hold: 800 });
        delete s.hl[nid];
        i = j;
        s.hl[`${T[i].id}-${l}`] = 'a';
        s.at = [i, l];
        continue;
      }
      delete s.hl[nid];
      preds[l] = i;
      if (l === 0) { rec(`S0：next = ${keyText(y)} ${y === k ? `= ${k}，找到最底層的位置。` : `> ${k}，沒有更下面的層了。`}`, { vars: { 比較次數: cmp } }); break; }
      rec(`S${l}：next = ${keyText(y)} ${y === k ? '= ' : '> '}${k} → <b>往下</b>。`, { vars: { 比較次數: cmp }, hold: 800 });
      l--;
      s.hl[`${T[i].id}-${l}`] = 'a';
      s.at = [i, l];
    }
    if (a === 'search') return rec(`回傳 null：<b>${k} 不存在</b>。期望比較次數 O(log n)。`);
    s.at = null;
    if (a === 'insert') {
      const t = tower(k, flips);
      T.splice(preds[0] + 1, 0, t);
      s.hl = Object.fromEntries(Array.from({ length: flips + 1 }, (_, l) => [`${t.id}-${l}`, 'ok']));
      return rec(`在每一層 S0～S${flips} 走下來的位置 pⱼ 後面插入 ${k}。期望時間 O(log n)。`);
    }
    s.hl = Object.fromEntries(Array.from({ length: found.level + 1 }, (_, l) => [`${found.id}-${l}`, 'bad']));
    rec(`${k} 出現在 S0～S${found.level}，全部都要移除。`);
    T.splice(T.indexOf(found), 1);
    s.hl = {};
    const top = Math.max(0, ...T.slice(1, -1).map((t) => t.level)) + 1;
    const trimmed = T[0].level > top;
    T[0].level = T.at(-1).level = Math.min(T[0].level, top);
    rec(trimmed ? '移除後有多個只剩 ±∞ 的串列，只保留一個。' : '移除完成。');
  },
};

export default {
  'ch7-map': mapAdt,
  'ch7-hashcode': hashCode,
  'ch7-hash': table,
  'ch7-quiz': hashQuiz,
  'ch7-search': searchTable,
  'ch7-skip': skip,
};
