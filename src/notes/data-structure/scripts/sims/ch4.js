import { box, circle, label, ptr, edge, num } from '../kit.js';
import { esc } from '../engine.js';

let uid = 0;
const mk = (x) => ({ k: 'n' + uid++, x });

/* 一個節點 = data 欄 + next 欄 */
const nodeItems = (n, x, y, o = {}) => [
  box(n.k, x - 14, y, n.x, { w: 46, h: 38, rx: 3, c: o.c, from: o.from }),
  box(n.k + 'x', x + 23, y, o.nil ? '∅' : '•', { w: 28, h: 38, rx: 3, c: o.c, from: o.from && [o.from[0] + 37, o.from[1]] }),
];
const link = (a, b, o = {}) => edge('e' + a, a + 'x', b, { arrow: true, ...o });

/* ── 單向鏈結串列 ── */
const SLL_CODE = {
  addHead: ['insertAtHead(e)', '  v = new Node(e)', '  v.next = head', '  head = v', '  if tail == null: tail = v'],
  removeHead: ['removeHead()', '  if head == null: 報錯', '  t = head', '  head = head.next', '  回收 t'],
  addTail: ['insertAtTail(e)', '  v = new Node(e)', '  v.next = null', '  tail.next = v', '  tail = v'],
  removeTail: ['removeTail()      // 單向串列只能從頭走', '  p = head', '  while p.next != tail', '    p = p.next', '  p.next = null', '  tail = p'],
  search: ['find(e)', '  p = head', '  while p != null', '    if p.data == e: return p', '    p = p.next', '  return null'],
};
const X = (i) => 90 + i * 100;
const sll = {
  inputs: [{ key: 'x', label: '資料', value: '40' }],
  actions: [
    { id: 'addHead', label: '插到頭', primary: true }, { id: 'addTail', label: '插到尾' },
    { id: 'removeHead', label: '刪頭' }, { id: 'removeTail', label: '刪尾' }, { id: 'search', label: '搜尋' },
  ],
  code: (v) => SLL_CODE[v._op ?? 'addHead'],
  size: [760, 250],
  intro: '每個節點存<b>資料</b>和指向下一個節點的 <b>next</b>；∅ 代表 null。試試每一種操作，注意指標改接的<b>順序</b>。',
  init: () => ({ list: [mk(10), mk(20), mk(30)], head: null, tail: null, fresh: null, p: null, pre: {} }),
  view(s) {
    const L = s.list, items = [];
    const head = s.head ?? L[0]?.k, tail = s.tail ?? L.at(-1)?.k;
    const pos = {};
    L.forEach((n, i) => {
      const at = s.pos?.[n.k] ?? [X(i), 120];
      pos[n.k] = at;
      items.push(...nodeItems(n, at[0], at[1], { nil: s.nil?.[n.k] ?? (!s.pos?.[n.k] && i === L.length - 1 && !(s.links && s.links[n.k])) }));
      const to = s.links && n.k in s.links ? s.links[n.k] : L[i + 1]?.k;
      if (to) items.push(link(n.k, to));
    });
    if (s.fresh) {
      const [fx, fy] = s.fresh.at;
      pos[s.fresh.n.k] = s.fresh.at;
      items.push(...nodeItems(s.fresh.n, fx, fy, { c: 'hl', nil: !s.fresh.next, from: [fx, 250] }));
      if (s.fresh.next) items.push(link(s.fresh.n.k, s.fresh.next, { c: 'hl' }));
    }
    if (head && pos[head]) items.push(ptr('head', pos[head][0] - 24, pos[head][1] - 22, 'head', { c: 'a', len: 26 }));
    if (tail && pos[tail]) items.push(ptr('tail', pos[tail][0] + 12, pos[tail][1] - 22, 'tail', { c: 'ok', len: 42 }));
    if (s.p && pos[s.p]) items.push(ptr('p', pos[s.p][0], pos[s.p][1] + 22, 'p', { dir: 'up', c: 'hl' }));
    if (!L.length && !s.fresh) items.push(label('empty', 380, 120, '空串列：head = tail = null', { sub: true }));
    items.push(label('sz', 12, 240, `size = ${L.length}`, { anchor: 'start', sub: true }));
    return items;
  },
  run(a, v, s, rec) {
    v._op = a;
    Object.assign(s, { head: null, tail: null, fresh: null, p: null, pos: null, nil: null, links: null });
    const L = s.list;
    const x = String(v.x).trim().slice(0, 4);
    if (['addHead', 'addTail', 'search'].includes(a) && !x) return rec('請輸入資料。');
    if ((a === 'addHead' || a === 'addTail') && L.length >= 6) return rec('示範畫面最多 6 個節點，先刪幾個吧。');

    if (a === 'addHead') {
      const n = mk(x);
      /* 原串列先右移一格，讓出開頭 */
      s.pos = Object.fromEntries(L.map((m, i) => [m.k, [X(i + 1), 120]]));
      s.fresh = { n, at: [X(0), 200], next: null };
      rec(`① 配置新節點並放入資料 ${esc(x)}。`, { line: 1 });
      if (L.length) {
        s.fresh.next = L[0].k;
        rec('② <b>先</b>讓新節點的 next 指向舊的 head。（順序反過來就會弄丟整條串列）', { line: 2 });
      } else rec('② 串列是空的，next = null。', { line: 2 });
      s.head = n.k;
      s.tail = L.length ? null : n.k;
      rec('③ head 改指向新節點。', { line: [3, 4], c: { head: 'hl' } });
      L.unshift(n);
      s.fresh = s.pos = s.head = s.tail = null;
      return rec('完成。不管串列多長都只改兩個指標 → <b>O(1)</b>。', { c: { [n.k]: 'ok', [n.k + 'x']: 'ok' } });
    }
    if (a === 'removeHead') {
      if (!L.length) return rec('<b>錯誤</b>：空串列沒有東西可刪。', { line: 1 });
      const old = L[0];
      rec('要移除第一個節點。', { line: 2, c: { [old.k]: 'bad', [old.k + 'x']: 'bad' } });
      s.pos = { [old.k]: [X(0), 200] };
      s.links = { [old.k]: L[1]?.k ?? null };
      s.head = L[1]?.k ?? 'none';
      if (L.length === 1) s.tail = 'none';
      rec('① head 移到 head.next。', { line: 3, c: { head: 'hl', [old.k]: 'bad', [old.k + 'x']: 'bad' } });
      L.shift();
      s.pos = s.links = s.head = s.tail = null;
      return rec(`② 沒有人指向 ${esc(old.x)} 了，交給垃圾回收。<b>O(1)</b>。`, { line: 4 });
    }
    if (a === 'addTail') {
      const n = mk(x);
      if (!L.length) { L.push(n); return rec('串列是空的：head 和 tail 都指向新節點。', { line: [1, 4], c: { [n.k]: 'ok', [n.k + 'x']: 'ok' } }); }
      s.fresh = { n, at: [X(L.length), 200], next: null };
      rec('① 配置新節點，② next 設為 null（它會是最後一個）。', { line: [1, 2] });
      const last = L.at(-1);
      s.links = { [last.k]: n.k };
      s.nil = { [last.k]: false };
      s.tail = last.k;
      rec('③ 舊的最後節點 next 指向新節點。', { line: 3, c: { ['e' + last.k]: 'hl' } });
      s.tail = n.k;
      rec('④ tail 移到新節點。', { line: 4, c: { tail: 'hl' } });
      L.push(n);
      s.fresh = s.links = s.nil = s.tail = null;
      return rec('完成。因為有 tail 指標，不必走訪 → <b>O(1)</b>。', { c: { [n.k]: 'ok', [n.k + 'x']: 'ok' } });
    }
    if (a === 'removeTail') {
      if (!L.length) return rec('<b>錯誤</b>：空串列沒有東西可刪。');
      if (L.length === 1) { L.pop(); return rec('只有一個節點：head = tail = null。'); }
      const last = L.at(-1);
      rec('要刪最後一個，必須找到它<b>前一個</b>節點。但單向串列不能往回走！', { line: 0, c: { [last.k]: 'bad', [last.k + 'x']: 'bad' } });
      let i = 0;
      s.p = L[0].k;
      rec('只能從 head 出發。', { line: 1, c: { p: 'hl' } });
      while (L[i + 1] !== last) {
        i++;
        s.p = L[i].k;
        rec(`p.next 還不是 tail，往後走（第 ${i} 步）。`, { line: [2, 3], c: { [L[i].k]: 'hl' }, hold: 800 });
      }
      const pre = L[i];
      s.links = { [pre.k]: null };
      s.nil = { [pre.k]: true };
      s.tail = last.k;
      s.pos = { [last.k]: [X(L.length - 1), 200] };
      rec('找到了。p.next = null，斷開最後節點。', { line: 4, c: { [pre.k]: 'ok' } });
      s.tail = pre.k;
      rec('tail = p。', { line: 5, c: { tail: 'hl' } });
      L.pop();
      s.links = s.nil = s.tail = s.p = s.pos = null;
      return rec(`完成。走了整條串列 → <b>O(n)</b>。這就是為什麼需要<b>雙向</b>串列。`);
    }
    for (let i = 0; i < L.length; i++) {
      s.p = L[i].k;
      const hit = String(L[i].x) === x;
      rec(`p.data = ${esc(L[i].x)} ${hit ? '== ' : '≠ '}${esc(x)}`, { line: hit ? 3 : [2, 4], c: { [L[i].k]: hit ? 'ok' : 'hl' }, hold: 900 });
      if (hit) return rec(`找到了，在第 ${i + 1} 個節點。`, { line: 3, c: { [L[i].k]: 'ok' } });
    }
    s.p = null;
    rec(`走到 null 都沒找到。最壞情況要看完 n 個 → <b>O(n)</b>（不能像陣列直接跳到第 k 個）。`, { line: 5 });
  },
};

/* ── 用串列做堆疊 / 佇列 ── */
const WORDS = ['pig', 'dog', 'fox', 'cat', 'owl', 'bee', 'ant', 'emu'];
function adt(kind) {
  const isStack = kind === 'stack';
  return {
    inputs: [{ key: 'x', label: '元素', value: 'pig' }],
    actions: [{ id: 'in', label: isStack ? 'push' : 'enqueue', primary: true }, { id: 'out', label: isStack ? 'pop' : 'dequeue' }],
    size: [760, 270],
    intro: isStack
      ? '<b>push / pop 都在串列頭端</b>（tail 當堆疊底部）。兩個操作都只改指標 → O(1)，而且沒有容量上限。'
      : '<b>enqueue 在 tail、dequeue 在 head</b>。反過來的話，dequeue 就得刪尾端，變成 O(n)。',
    init: () => ({ L: [], out: null, n: 0 }),
    view(s) {
      const items = [label('t1', 80, 20, isStack ? '抽象的堆疊' : '抽象的佇列', { bold: true }), label('t2', 440, 20, '底層的鏈結串列', { bold: true })];
      s.L.forEach((n, i) => {
        if (isStack) items.push(box(n.k + 'a', 80, 240 - (s.L.length - 1 - i) * 34, n.x, { w: 90, h: 30, c: 'a' }));
        else items.push(box(n.k + 'a', 40 + i * 46, 60, n.x, { w: 42, h: 30, c: 'a' }));
      });
      const y = isStack ? 130 : 170, x0 = isStack ? 230 : 90, gap = isStack ? 90 : 100;
      s.L.forEach((n, i) => {
        items.push(...nodeItems(n, x0 + i * gap, y, { nil: i === s.L.length - 1, from: isStack ? [x0, y + 80] : [x0 + i * gap, y + 80] }));
        if (i < s.L.length - 1) items.push(link(n.k, s.L[i + 1].k));
      });
      if (s.L.length) {
        items.push(ptr('head', x0 - 24, y - 22, isStack ? 'head = top' : 'head = front', { c: 'a', len: 24 }));
        items.push(ptr('tail', x0 + (s.L.length - 1) * gap + 12, y + 22, isStack ? 'tail = bottom' : 'tail = rear', { c: 'ok', dir: 'up' }));
      } else items.push(label('empty', 440, y, '空的：head = tail = null', { sub: true }));
      if (s.out) items.push(box(s.out.k + 'a', 660, 240, s.out.x, { w: 90, h: 30, c: 'ok', top: '回傳值' }));
      return items;
    },
    run(a, v, s, rec) {
      s.out = null;
      if (a === 'in') {
        const x = String(v.x).trim().slice(0, 5);
        if (!x) return rec('請輸入元素。');
        if (s.L.length >= (isStack ? 6 : 7)) return rec('畫面放不下了，先拿一些出來。');
        const n = mk(x);
        if (isStack) s.L.unshift(n); else s.L.push(n);
        rec(isStack ? `push(${esc(x)})：新節點接在<b>頭端</b>。` : `enqueue(${esc(x)})：新節點接在<b>尾端</b>。`, { c: { [n.k]: 'ok', [n.k + 'x']: 'ok', [n.k + 'a']: 'ok' } });
        s.n++;
        rec.set('x', WORDS[s.n % WORDS.length]);
        return;
      }
      if (!s.L.length) return rec('空的，沒有東西可以拿。');
      const n = s.L[0];
      rec(`${isStack ? 'pop' : 'dequeue'}()：拿<b>頭端</b>的 ${esc(n.x)}。`, { c: { [n.k]: 'bad', [n.k + 'x']: 'bad', [n.k + 'a']: 'bad' } });
      s.L.shift();
      s.out = n;
      rec(`head 移到下一個節點，回傳 <b>${esc(n.x)}</b>。`);
    },
  };
}

/* ── 環狀串列 ── */
const circular = {
  inputs: [{ key: 'x', label: '元素', value: '50' }],
  actions: [{ id: 'insert', label: 'insert(v)', primary: true }, { id: 'delete', label: 'delete()' }, { id: 'advance', label: 'advance()' }],
  size: [760, 320],
  intro: '最後一個節點的 next 指回第一個，沒有 head / tail，用一個 <b>cursor</b> 走訪。insert / delete 都作用在 <b>cursor 的下一個</b>。',
  init: () => ({ L: [mk(10), mk(20), mk(30), mk(40)], cur: null }),
  view(s) {
    const items = [], n = s.L.length, cx = 380, cy = 160, R = 40 + n * 11;
    const cur = s.cur ?? s.L[0]?.k;
    const at = (i, r) => [cx + r * Math.cos((i / Math.max(1, n)) * 2 * Math.PI - Math.PI / 2), cy + r * Math.sin((i / Math.max(1, n)) * 2 * Math.PI - Math.PI / 2)];
    s.L.forEach((m, i) => {
      const [x, y] = at(i, n === 1 ? 0 : R);
      items.push(circle(m.k, x, y, m.x, { r: 21, c: m.k === cur ? 'a' : undefined, from: [cx, cy] }));
      if (n > 1) items.push(edge('e' + m.k, m.k, s.L[(i + 1) % n].k, { arrow: true, bend: n === 2 ? 34 : -16 }));
      if (m.k === cur) {
        const [px, py] = at(i, (n === 1 ? 0 : R) + 24);
        const up = py < cy - 10, side = px > cx + 10 ? 'left' : px < cx - 10 ? 'right' : up || n === 1 ? 'down' : 'up';
        items.push(ptr('cur', px, py, 'cursor', { dir: side, c: 'hl' }));
      }
    });
    if (n === 1) items.push(label('self', cx, cy + 46, '（next 指向自己）', { sub: true }));
    if (!n) items.push(label('empty', cx, cy, '空串列', { sub: true }));
    return items;
  },
  run(a, v, s, rec) {
    const L = s.L;
    const ci = () => Math.max(0, L.findIndex((m) => m.k === (s.cur ?? L[0]?.k)));
    if (L.length && !s.cur) s.cur = L[0].k;
    if (a === 'insert') {
      const x = String(v.x).trim().slice(0, 4);
      if (!x) return rec('請輸入元素。');
      if (L.length >= 7) return rec('畫面最多 7 個節點。');
      const m = mk(x);
      if (!L.length) { L.push(m); s.cur = m.k; return rec('串列是空的：新節點成為 cursor，next 指向<b>自己</b>。', { c: { [m.k]: 'ok' } }); }
      const i = ci();
      rec(`要插在 cursor（${esc(L[i].x)}）的後面。`, { c: { [L[i].k]: 'hl' } });
      L.splice(i + 1, 0, m);
      return rec(`v.next = cursor.next，cursor.next = v。<b>O(1)</b>。`, { c: { [m.k]: 'ok', ['e' + m.k]: 'ok', ['e' + L[i].k]: 'ok' } });
    }
    if (a === 'delete') {
      if (!L.length) return rec('空串列。');
      if (L.length === 1) { L.pop(); s.cur = null; return rec('只剩 cursor 自己，刪掉後串列變空。'); }
      const i = ci(), t = L[(i + 1) % L.length];
      rec(`delete() 移除 cursor <b>下一個</b>節點：${esc(t.x)}。`, { c: { [t.k]: 'bad' } });
      L.splice((i + 1) % L.length, 1);
      return rec(`cursor.next = cursor.next.next，回傳 <b>${esc(t.x)}</b>。`, { c: { ['e' + s.cur]: 'ok' } });
    }
    if (!L.length) return rec('空串列。');
    s.cur = L[(ci() + 1) % L.length].k;
    rec('advance()：cursor = cursor.next。一直呼叫就會繞圈走訪（round robin 很適合用它）。', { c: { [s.cur]: 'hl' } });
  },
};

/* ── 雙向串列 ── */
const DLL_CODE = {
  after: ['insertAfter(p, X)', '  q = new Node(X)', '  q.prev = p', '  q.next = p.next', '  p.next.prev = q', '  p.next = q', '  return q'],
  del: ['delete(p)', '  p.prev.next = p.next', '  p.next.prev = p.prev', '  p.prev = p.next = null   // 回收', '  return p.data'],
};
const dll = {
  inputs: [{ key: 'x', label: '資料', value: '5' }, { key: 'i', label: '位置 p（0=header）', value: '1', enter: 'after' }],
  actions: [{ id: 'first', label: '插到開頭', primary: true }, { id: 'after', label: 'insertAfter(p)' }, { id: 'removeLast', label: '刪最後一個' }, { id: 'del', label: 'delete(p)' }],
  code: (v) => DLL_CODE[v._op ?? 'after'],
  size: [760, 230],
  intro: '每個節點有 <b>prev</b> 和 <b>next</b>。兩端放不存資料的 <b>header / trailer</b>（dummy、sentinel），插入和刪除就不必特別處理「空串列」或「頭尾」。綠線 = next、紫線 = prev。',
  init: () => ({ L: [{ k: 'H', x: 'header' }, mk(10), mk(20), mk(30), { k: 'T', x: 'trailer' }], fresh: null, nx: {}, pv: {}, low: null }),
  view(s) {
    const items = [], n = s.L.length;
    const gap = Math.min(120, 660 / Math.max(1, n - 1));
    const pos = (i) => 380 + (i - (n - 1) / 2) * gap;
    const w = Math.min(64, gap - 26);
    s.L.forEach((m, i) => {
      const sentinel = m.k === 'H' || m.k === 'T';
      items.push(box(m.k, s.fresh?.k === m.k ? (pos(i - 1) + pos(i + 1)) / 2 : pos(i), s.low === m.k ? 185 : 100, m.x, { w, h: 46, c: sentinel ? 'ghost' : s.fresh?.k === m.k ? 'hl' : undefined, sub: sentinel ? undefined : i }));
      if (s.fresh?.k === m.k) { items.at(-1).y = 185; items.at(-1).from = [pos(i), 260]; }
      const nx = m.k in s.nx ? s.nx[m.k] : s.L[i + 1]?.k;
      const pv = m.k in s.pv ? s.pv[m.k] : s.L[i - 1]?.k;
      if (nx) items.push(edge('nx' + m.k, m.k, nx, { arrow: true, c: 'ok', oa: [w / 2, -10], ob: [-w / 2 - 2, -10] }));
      if (pv) items.push(edge('pv' + m.k, m.k, pv, { arrow: true, c: 'pur', oa: [-w / 2, 10], ob: [w / 2 + 2, 10] }));
    });
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, { fresh: null, nx: {}, pv: {}, low: null });
    const L = s.L;
    if (a === 'first' || a === 'after') {
      v._op = 'after';
      const x = String(v.x).trim().slice(0, 4);
      const i = a === 'first' ? 0 : num(v.i, -1);
      if (!x) return rec('請輸入資料。');
      if (i < 0 || i > L.length - 2) return rec(`位置要在 0（header）～ ${L.length - 2} 之間。`);
      if (L.length >= 7) return rec('畫面最多 5 個資料節點。');
      const p = L[i], nxt = L[i + 1], q = mk(x);
      rec(a === 'first' ? '插到開頭 = 在 header 後面插入。' : `在位置 ${i} 的節點後面插入。`, { c: { [p.k]: 'a' } });
      L.splice(i + 1, 0, q);
      s.fresh = q;
      s.nx = { [p.k]: nxt.k, [q.k]: null };
      s.pv = { [nxt.k]: p.k, [q.k]: null };
      rec('① 配置新節點 q。', { line: 1, c: { [p.k]: 'a' } });
      s.pv[q.k] = p.k;
      rec('② q.prev = p', { line: 2, c: { ['pv' + q.k]: 'hl' } });
      s.nx[q.k] = nxt.k;
      rec('③ q.next = p.next。先接好新節點自己的兩條線，原串列完全沒被動到。', { line: 3, c: { ['nx' + q.k]: 'hl' } });
      s.pv[nxt.k] = q.k;
      rec('④ p.next.prev = q', { line: 4, c: { ['pv' + nxt.k]: 'hl' } });
      s.nx[p.k] = q.k;
      rec('⑤ p.next = q。這步放最後，因為 ③④ 都要靠 p.next 找到後面的節點。', { line: 5, c: { ['nx' + p.k]: 'hl' } });
      Object.assign(s, { fresh: null, nx: {}, pv: {} });
      return rec('完成。改 4 個指標 → <b>O(1)</b>。', { line: 6, c: { [q.k]: 'ok' } });
    }
    v._op = 'del';
    const i = a === 'removeLast' ? L.length - 2 : num(v.i, -1);
    if (L.length === 2) return rec('串列是空的（只剩 header 和 trailer）。');
    if (i < 1 || i > L.length - 2) return rec(`可刪除的位置是 1 ～ ${L.length - 2}（不能刪 header / trailer）。`);
    const t = L[i], p = L[i - 1], q = L[i + 1];
    rec(a === 'removeLast' ? '最後一個資料節點 = trailer.prev，<b>直接找得到</b>，不用走訪。' : `要刪位置 ${i}。`, { c: { [t.k]: 'bad', ...(a === 'removeLast' ? { T: 'a' } : {}) } });
    s.low = t.k;
    s.nx = { [p.k]: q.k };
    rec('① p.prev.next = p.next（前面的節點跳過它）', { line: 1, c: { ['nx' + p.k]: 'hl', [t.k]: 'bad' } });
    s.pv = { [q.k]: p.k };
    rec('② p.next.prev = p.prev（後面的節點也跳過它）', { line: 2, c: { ['pv' + q.k]: 'hl', [t.k]: 'bad' } });
    s.nx[t.k] = null;
    s.pv[t.k] = null;
    rec('③ 清掉它自己的指標。', { line: 3, c: { [t.k]: 'bad' } });
    L.splice(i, 1);
    Object.assign(s, { low: null, nx: {}, pv: {} });
    rec(`回傳 <b>${esc(t.x)}</b>。<b>O(1)</b>：單向串列刪尾要 O(n)，雙向串列解決了。`, { line: 4 });
  },
};

export default {
  'ch4-sll': sll,
  'ch4-stack': adt('stack'),
  'ch4-queue': adt('queue'),
  'ch4-circular': circular,
  'ch4-dll': dll,
};
