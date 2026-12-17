import { box, label, ptr, region, line, array, cellX, parseList, edge } from '../kit.js';
import { esc } from '../engine.js';

/* ── Set ADT ── */
const setAdt = {
  inputs: [{ key: 'x', label: '元素', value: '5' }, { key: 'to', label: '集合（A 或 B）', value: 'A', width: 44 }],
  actions: [
    { id: 'insert', label: 'Insert', primary: true }, { id: 'delete', label: 'Delete' }, { id: 'isin', label: 'isIn' },
    { id: 'union', label: 'Union' }, { id: 'inter', label: 'Intersection' }, { id: 'diff', label: 'Difference A−B' },
  ],
  size: [760, 250],
  intro: 'ADT 只規定<b>存什麼、能做什麼、什麼情況算錯</b>，不規定怎麼實作。試試看對 A、B 兩個集合操作。',
  init: () => ({ A: [1, 3, 5, 7], B: [3, 4, 5, 8], R: null, name: '' }),
  view(s) {
    const items = [];
    const row = (id, title, arr, y) => {
      items.push(label(id + 't', 40, y + 5, title, { bold: true, anchor: 'start' }), region(id + 'r', 150, y - 24, 580, 48));
      const gap = Math.min(52, 540 / Math.max(1, arr.length - 1));
      arr.forEach((x, i) => items.push(box(`${id}-${x}`, 180 + i * gap, y, x, { w: Math.min(44, gap - 4) })));
    };
    row('A', '集合 A', s.A, 40);
    row('B', '集合 B', s.B, 104);
    if (s.R) row('R', s.name, s.R, 190);
    return items;
  },
  run(a, v, s, rec) {
    const k = String(v.to).trim().toUpperCase() === 'B' ? 'B' : 'A';
    const x = String(v.x).trim();
    s.R = null;
    const has = (set) => set.some((e) => String(e) === x);
    const val = Number.isFinite(Number(x)) ? Number(x) : x;
    if (['insert', 'delete', 'isin'].includes(a) && !x) return rec('<b>錯誤條件</b>：沒有給元素。');
    if (a === 'insert') {
      if (has(s[k])) return rec(`Insert(${esc(x)})：${k} 裡已經有了。<b>集合不存重複元素</b>，內容不變。`, { c: { [`${k}-${val}`]: 'bad' } });
      if (s[k].length >= 11) return rec('<b>錯誤條件</b>：示範用的集合最多放 11 個。');
      s[k].push(val);
      return rec(`Insert(${esc(x)}) 到 ${k}。`, { c: { [`${k}-${val}`]: 'ok' } });
    }
    if (a === 'delete') {
      if (!has(s[k])) return rec(`<b>錯誤條件</b>：刪除不存在的元素 ${esc(x)}。ADT 要定義這時怎麼回應。`);
      rec(`找到 ${esc(x)}。`, { c: { [`${k}-${val}`]: 'bad' } });
      s[k] = s[k].filter((e) => String(e) !== x);
      return rec(`Delete(${esc(x)}) 完成。`);
    }
    if (a === 'isin') return rec(`isIn(${esc(x)}, ${k}) 回傳 <b>${has(s[k])}</b>。`, { c: has(s[k]) ? { [`${k}-${val}`]: 'ok' } : {} });
    s.R = [];
    s.name = { union: 'A ∪ B', inter: 'A ∩ B', diff: 'A − B' }[a];
    rec(`計算 ${s.name}，結果集合一開始是空的。`);
    const scan = a === 'union' ? [...s.A.map((e) => ['A', e]), ...s.B.map((e) => ['B', e])] : s.A.map((e) => ['A', e]);
    for (const [from, e] of scan) {
      const inB = s.B.includes(e);
      const take = a === 'union' ? !s.R.includes(e) : a === 'inter' ? inB : !inB;
      if (take) s.R.push(e);
      rec(`看 ${from} 的 ${esc(e)}：${a === 'union' ? (take ? '放進結果' : '結果已經有了，跳過') : `${inB ? '在' : '不在'} B 裡 → ${take ? '放進結果' : '跳過'}`}`, { c: { [`${from}-${e}`]: 'hl', ...(take ? { [`R-${e}`]: 'ok' } : {}) }, hold: 1100 });
    }
    rec(`${s.name} = { ${s.R.join(', ')} }`, { c: Object.fromEntries(s.R.map((e) => [`R-${e}`, 'ok'])) });
  },
};

/* ── 股票交易系統 ADT ── */
const stock = {
  inputs: [{ key: 'id', label: '股票', value: '2330', width: 60 }, { key: 'sh', label: '股數', value: '100' }, { key: 'pr', label: '價格', value: '600' }, { key: 'no', label: '取消單號', value: '1' }],
  actions: [{ id: 'buy', label: 'order buy', primary: true }, { id: 'sell', label: 'order sell' }, { id: 'cancel', label: 'cancel' }],
  size: [760, 230],
  intro: '存的資料是<b>買賣單</b>；操作是 buy、sell、cancel。這個範例只認得 2330、2317、2454 三檔股票。',
  init: () => ({ orders: [], next: 1 }),
  view(s) {
    const items = [label('h', 40, 24, '目前掛單（資料）', { bold: true, anchor: 'start' })];
    if (!s.orders.length) items.push(label('none', 40, 60, '（空）', { sub: true, anchor: 'start' }));
    s.orders.forEach((o, i) => items.push(box('o' + o.no, 130 + (i % 3) * 230, 60 + Math.floor(i / 3) * 52, `#${o.no} ${o.side} ${o.id} ×${o.sh} @${o.pr}`, { w: 210, c: o.side === '買' ? 'a' : 'pur' })));
    return items;
  },
  run(a, v, s, rec) {
    if (a === 'cancel') {
      const no = Number(v.no);
      const o = s.orders.find((x) => x.no === no);
      if (!o) return rec(`<b>錯誤條件</b>：取消不存在的訂單 #${esc(v.no)}。`);
      rec(`cancel(#${no})：找到這張單。`, { c: { ['o' + no]: 'bad' } });
      s.orders = s.orders.filter((x) => x.no !== no);
      return rec('訂單已取消。');
    }
    if (!['2330', '2317', '2454'].includes(String(v.id).trim())) return rec(`<b>錯誤條件</b>：${a} 不存在的股票「${esc(v.id)}」。`);
    if (!(Number(v.sh) > 0 && Number(v.pr) > 0)) return rec('<b>錯誤條件</b>：股數與價格必須是正數。');
    if (s.orders.length >= 9) return rec('示範畫面最多 9 張單，先取消幾張吧。');
    const o = { no: s.next++, side: a === 'buy' ? '買' : '賣', id: String(v.id).trim(), sh: Number(v.sh), pr: Number(v.pr) };
    s.orders.push(o);
    rec(`order ${a}(${o.id}, ${o.sh}, ${o.pr}) 回傳訂單 #${o.no}。`, { c: { ['o' + o.no]: 'ok' } });
  },
};

/* ── 常見函數成長 ── */
const F = [
  ['1', () => 1, 'dim'], ['log n', (n) => Math.log2(n), 'pur'], ['n', (n) => n, 'a'], ['n log n', (n) => n * Math.log2(n), 'ok'],
  ['n²', (n) => n * n, 'orange'], ['n³', (n) => n ** 3, 'pink'], ['2ⁿ', (n) => 2 ** n, 'bad'],
];
const fmt = (x) => (x >= 1e6 ? x.toExponential(1) : Math.round(x * 10) / 10);
const growth = {
  options: [{ key: 's', label: 'Y 軸', choices: [['log', '對數刻度'], ['lin', '線性刻度']] }],
  ranges: [{ key: 'n', label: '看到 n =', min: 4, max: 64, value: 16 }],
  size: [760, 340],
  noReset: true,
  intro: (v) => (v.s === 'lin' ? '線性刻度：大的函數一下就衝出畫面，其他的被壓在底部。拖拉 n 看看。' : '對數刻度：每往上一格是 10 倍。順序永遠是 1 < log n < n < n log n < n² < n³ < 2ⁿ（n 夠大時）。'),
  init: () => ({}),
  view(s, v) {
    const X = 60, Y = 20, W = 540, H = 280, N = v.n;
    const top = v.s === 'log' ? 1e8 : N * N;
    const px = (n) => X + ((n - 1) / (N - 1)) * W;
    const py = (y) => Y + H - H * (v.s === 'log' ? Math.log10(Math.max(1, y)) / Math.log10(top) : y / top);
    const items = [line('ax', [[X, Y], [X, Y + H], [X + W, Y + H]]), label('xl', X + W, Y + H + 26, `n = ${N}`, { anchor: 'end', sub: true })];
    const ticks = v.s === 'log' ? [1, 10, 100, 1000, 1e4, 1e6, 1e8] : [0, top / 2, top];
    ticks.forEach((t, i) => items.push(label('t' + i, X - 8, py(t) + 4, t >= 1e4 ? t.toExponential(0) : Math.round(t), { anchor: 'end', sub: true })));
    F.forEach(([name, f, c], i) => {
      const pts = [];
      for (let k = 0; k <= 120; k++) {
        const n = 1 + ((N - 1) * k) / 120;
        const y = f(n);
        if (y > top) { pts.push([px(n), Y]); break; }
        pts.push([px(n), py(y)]);
      }
      items.push(line('f' + i, pts, { c }), line('k' + i, [[620, 40 + i * 36], [644, 40 + i * 36]], { c }), label('l' + i, 652, 40 + i * 36 + 4, `${name} = ${fmt(f(N))}`, { anchor: 'start' }));
    });
    return items;
  },
  run() {},
};

/* ── 計算基本操作數 ── */
const COUNT_CODE = ['currentMax = A[0]                  // 2', 'for i = 1 to n-1                   // 2n+1', '  if A[i] > currentMax             // 2(n-1)', '    currentMax = A[i]              // 0 ~ 2(n-1)', '  (i 遞增)                          // 2(n-1)', 'return currentMax                  // 1'];
const count = {
  options: [{ key: 'case', label: '輸入', choices: [['worst', '最壞：遞增'], ['best', '最好：第一個最大'], ['custom', '自訂']] }],
  inputs: [{ key: 'list', label: '自訂資料', value: '3, 9, 2, 11, 5', width: 190 }],
  actions: [{ id: 'run', label: '▶ 一步步數', primary: true }],
  demo: 'run',
  size: [760, 200],
  code: COUNT_CODE,
  intro: '把虛擬碼每一行的基本操作（讀陣列、比較、指定、回傳…）加起來。',
  init(v) {
    const a = v.case === 'worst' ? [2, 5, 8, 11, 14, 17] : v.case === 'best' ? [17, 5, 8, 11, 14, 2] : parseList(v.list, 9);
    return { a: a.length ? a : [1], i: null, max: null, t: [0, 0, 0, 0, 0, 0] };
  },
  view(s) {
    const items = array('a', s.a, { x: 40, w: 48, y: 74 });
    if (s.i !== null && s.i < s.a.length) items.push(ptr('i', cellX(s.i), 50, 'i', { c: 'a' }));
    items.push(label('ml', 600, 48, 'currentMax', { sub: true }), box('m', 600, 74, s.max ?? '?', { w: 70, c: 'ok' }));
    const total = s.t.reduce((a, b) => a + b, 0);
    s.t.forEach((t, i) => items.push(box('t' + i, 80 + i * 90, 150, t, { w: 76, sub: `第 ${i + 1} 行` })));
    items.push(label('sum', 640, 155, `合計 ${total}`, { bold: true, size: 18 }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const n = s.a.length;
    const add = (row, k, note, line = row, extra = {}) => { s.t[row] += k; rec(note, { line, c: { ['t' + row]: 'hl', ...extra }, hold: 1000 }); };
    s.max = s.a[0];
    add(0, 2, '索引 A[0]（1）+ 指定給 currentMax（1）= 2。');
    s.t[1] += 1;
    for (let i = 1; i < n; i++) {
      s.i = i;
      add(1, 2, `迴圈條件檢查（i = ${i}）。`);
      add(2, 2, `讀 A[${i}] 並比較：${s.a[i]} > ${s.max}？`, 2, { ['ac' + i]: 'hl' });
      if (s.a[i] > s.max) {
        s.max = s.a[i];
        add(3, 2, `成立：再花 2 個操作更新 currentMax = ${s.max}。`, 3, { m: 'hl' });
      }
      add(4, 2, 'i 加 1 並指定回去。', 4);
    }
    s.i = null;
    add(1, 2, '最後一次條件檢查失敗，離開迴圈。', 1);
    add(5, 1, '回傳。', 5);
    const total = s.t.reduce((x, y) => x + y, 0);
    rec(`n = ${n}：共 <b>${total}</b> 個操作。範圍是 6n = ${6 * n}（最好）到 8n − 2 = ${8 * n - 2}（最壞）。兩端都是 n 的一次式 → <b>O(n)</b>。`);
  },
};

/* ── Big-O / Ω / Θ 定義實驗室 ── */
const EX = [
  { id: '0', t: '3n+2 與 n', f: (n) => 3 * n + 2, g: (n) => n, fs: '3n+2', gs: 'n' },
  { id: '1', t: '10n²+4n+2 與 n²', f: (n) => 10 * n * n + 4 * n + 2, g: (n) => n * n, fs: '10n²+4n+2', gs: 'n²' },
  { id: '2', t: '3n³+20n²+5 與 n³', f: (n) => 3 * n ** 3 + 20 * n * n + 5, g: (n) => n ** 3, fs: '3n³+20n²+5', gs: 'n³' },
  { id: '3', t: '3log n+5 與 log n', f: (n) => 3 * Math.log2(n) + 5, g: (n) => Math.log2(n), fs: '3 log n+5', gs: 'log n' },
  { id: '4', t: 'n² 與 n（反例）', f: (n) => n * n, g: (n) => n, fs: 'n²', gs: 'n' },
];
const bigoh = {
  options: [
    { key: 'ex', label: '例子', choices: EX.map((e) => [e.id, e.t]) },
    { key: 'm', label: '記號', choices: [['O', 'Big-Oh（上界）'], ['W', 'Big-Omega（下界）'], ['T', 'Big-Theta（夾住）']] },
  ],
  ranges: [{ key: 'c', label: '上界常數 c', min: 1, max: 40, value: 4 }, { key: 'c1', label: '下界常數 c₁', min: 1, max: 40, value: 3 }, { key: 'n0', label: 'n₀', min: 1, max: 40, value: 2 }],
  size: [760, 320],
  noReset: true,
  init: () => ({}),
  intro(v) {
    const e = EX[+v.ex];
    const up = v.m !== 'W', low = v.m !== 'O';
    const fail = (ok) => { for (let n = v.n0; n <= 100000; n += n < 200 ? 1 : 97) if (!ok(n)) return n; return null; };
    const fu = up ? fail((n) => e.f(n) <= v.c * e.g(n) + 1e-9) : null;
    const cl = v.m === 'W' ? v.c1 : v.c1;
    const fl = low ? fail((n) => e.f(n) >= cl * e.g(n) - 1e-9) : null;
    const sym = { O: 'O', W: 'Ω', T: 'Θ' }[v.m];
    const want = [up ? `f(n) ≤ ${v.c}·${e.gs}` : '', low ? `f(n) ≥ ${cl}·${e.gs}` : ''].filter(Boolean).join(' 且 ');
    if (fu === null && fl === null) return `✅ <b>成立</b>：對所有 n ≥ ${v.n0}，${want}。因此 ${e.fs} = <b>${sym}(${e.gs})</b>。（程式檢查到 n = 100000）`;
    const bad = fu ?? fl;
    return `❌ 這組常數<b>不行</b>：n = ${bad} 時 f(n) = ${fmt(e.f(bad))}，不滿足 ${want}。${e.id === '4' && up && fu ? '不管 c 多大，只要 n > c 就超過了 → n² <b>不是</b> O(n)。' : '試著調大/調小常數，或把 n₀ 往右移。'}`;
  },
  view(s, v) {
    const e = EX[+v.ex];
    const X = 70, Y = 20, W = 520, H = 260, N = Math.max(30, Math.ceil(v.n0 * 1.6));
    const up = v.m !== 'W', low = v.m !== 'O';
    const top = e.f(N) * 1.4;
    const px = (n) => X + ((n - 1) / (N - 1)) * W;
    const py = (y) => Y + H - (Math.min(y, top) / top) * H;
    const curve = (id, f, c, dash) => {
      const pts = [];
      for (let k = 0; k <= 100; k++) { const n = 1 + ((N - 1) * k) / 100; if (f(n) > top) break; pts.push([px(n), py(f(n))]); }
      return line(id, pts, { c, dash });
    };
    const items = [region('after', px(v.n0), Y, X + W - px(v.n0), H, 'n ≥ n₀ 才需要成立'), line('ax', [[X, Y], [X, Y + H], [X + W, Y + H]]), line('n0', [[px(v.n0), Y], [px(v.n0), Y + H]], { dash: true }), label('n0l', px(v.n0), Y + H + 16, `n₀=${v.n0}`, { bold: true }), label('xl', X + W, Y + H + 32, `n（到 ${N}）`, { anchor: 'end', sub: true })];
    items.push(curve('f', e.f, 'a'), line('lf', [[610, 50], [636, 50]], { c: 'a' }), label('lft', 642, 54, 'f(n)', { anchor: 'start' }));
    if (up) items.push(curve('u', (n) => v.c * e.g(n), 'bad', true), line('lu', [[610, 78], [636, 78]], { c: 'bad', dash: true }), label('lut', 642, 82, `${v.c}·g(n)`, { anchor: 'start' }));
    if (low) items.push(curve('lo', (n) => v.c1 * e.g(n), 'ok', true), line('ll', [[610, 106], [636, 106]], { c: 'ok', dash: true }), label('llt', 642, 110, `${v.c1}·g(n)`, { anchor: 'start' }));
    return items;
  },
  run() {},
};

/* ── Prefix averages ── */
const prefix = {
  options: [{ key: 'm', label: '演算法', choices: [['1', 'prefixAverages1（每次重加）O(n²)'], ['2', 'prefixAverages2（沿用累加）O(n)']] }],
  ranges: [{ key: 'n', label: 'n', min: 3, max: 10, value: 6 }],
  actions: [{ id: 'run', label: '▶ 執行', primary: true }],
  demo: 'run',
  size: [760, 210],
  code: (v) => (v.m === '1'
    ? ['A = new array of n', 'for i = 0 to n-1', '  s = X[0]', '  for j = 1 to i', '    s = s + X[j]', '  A[i] = s / (i+1)', 'return A']
    : ['A = new array of n', 's = 0', 'for i = 0 to n-1', '  s = s + X[i]', '  A[i] = s / (i+1)', 'return A']),
  intro: 'A[i] = X[0..i] 的平均。兩種寫法答案一樣，做的加法次數差很多。',
  init(v) {
    const X = [10, 20, 6, 8, 16, 12, 33, 7, 5, 13].slice(0, v.n);
    return { X, A: Array(v.n).fill(null), s: null, i: null, j: null, adds: 0 };
  },
  view(s) {
    const o = { x: 90, w: 50 };
    const items = [label('lx', 40, 75, 'X', { bold: true }), label('la', 40, 155, 'A', { bold: true }), ...array('x', s.X, { ...o, y: 70 }), ...array('a', s.A, { ...o, y: 150, index: false })];
    if (s.j !== null) items.push(ptr('j', cellX(s.j, o), 46, 'j', { c: 'hl' }));
    if (s.i !== null) items.push(ptr('i', cellX(s.i, o), 108, 'i', { c: 'a', len: 10 }));
    items.push(label('sl', 680, 50, 's', { sub: true }), box('s', 680, 74, s.s ?? '?', { w: 70, c: 'ok' }));
    items.push(label('cl', 680, 126, '加法次數', { sub: true }), box('c', 680, 150, s.adds, { w: 70, c: 'pur' }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const n = v.n;
    const r = (x) => Math.round(x * 10) / 10;
    rec('配置結果陣列 A。', { line: 0 });
    if (v.m === '1') {
      for (let i = 0; i < n; i++) {
        s.i = i; s.j = 0; s.s = s.X[0];
        rec(`i = ${i}：s <b>重新</b>從 X[0] 開始。`, { line: 2, c: { xc0: 'hl' }, vars: { i } });
        for (let j = 1; j <= i; j++) {
          s.j = j; s.s += s.X[j]; s.adds++;
          rec(`s = s + X[${j}] = ${s.s}`, { line: 4, c: { ['xc' + j]: 'hl' }, vars: { i, j }, hold: 650 });
        }
        s.j = null; s.A[i] = r(s.s / (i + 1));
        rec(`A[${i}] = ${s.s} / ${i + 1} = ${s.A[i]}`, { line: 5, c: { ['ac' + i]: 'ok' }, vars: { i } });
      }
      s.i = null;
      rec(`內層迴圈總共跑 0+1+…+${n - 1} = <b>${s.adds}</b> 次 = n(n−1)/2 → <b>O(n²)</b>。前面加過的東西一直重加。`, { line: 6 });
    } else {
      s.s = 0;
      rec('s 只初始化<b>一次</b>。', { line: 1 });
      for (let i = 0; i < n; i++) {
        s.i = i; s.j = i; s.s += s.X[i]; s.adds++;
        rec(`s 已經是 X[0..${i - 1 < 0 ? '—' : i - 1}] 的和，只要再加 X[${i}] → ${s.s}`, { line: 3, c: { ['xc' + i]: 'hl' }, vars: { i } });
        s.j = null; s.A[i] = r(s.s / (i + 1));
        rec(`A[${i}] = ${s.s} / ${i + 1} = ${s.A[i]}`, { line: 4, c: { ['ac' + i]: 'ok' }, vars: { i } });
      }
      s.i = null;
      rec(`只做了 <b>${s.adds}</b> 次加法 = n → <b>O(n)</b>。`, { line: 5 });
    }
  },
};

/* ── 數學歸納法 ── */
const induction = {
  ranges: [{ key: 'n', label: '推到 n =', min: 2, max: 8, value: 6 }],
  actions: [{ id: 'run', label: '▶ 推倒骨牌', primary: true }],
  size: [760, 190],
  intro: '要證明 n! ≥ 2ⁿ⁻¹（n = 1, 2, …）。歸納法像骨牌：第一張會倒，而且「任一張倒了下一張必倒」，全部就會倒。',
  init: () => ({ k: 0 }),
  view(s, v) {
    const items = [];
    let f = 1;
    for (let i = 1; i <= v.n; i++) {
      f *= i;
      const on = i <= s.k;
      items.push(box('d' + i, 50 + (i - 1) * 90, 90, `n = ${i}`, { w: 74, h: 80, c: on ? 'ok' : 'ghost', top: on ? `${f} ≥ ${2 ** (i - 1)}` : '?' }));
      if (i < v.n) items.push(edge('e' + i, 'd' + i, 'd' + (i + 1), { arrow: true, c: i < s.k ? 'ok' : 'dim' }));
    }
    return items;
  },
  run(a, v, s, rec) {
    s.k = 0;
    rec('還沒證明任何一個。');
    s.k = 1;
    rec('<b>Basis</b>：n = 1 時 1! = 1 ≥ 2⁰ = 1 ✔ 第一張倒了。');
    rec('<b>Inductive assumption</b>：假設 n 成立，即 n! ≥ 2ⁿ⁻¹。<br><b>Inductive step</b>：(n+1)! = (n+1)·n! ≥ (n+1)·2ⁿ⁻¹ ≥ 2·2ⁿ⁻¹ = 2ⁿ（因為 n+1 ≥ 2）。', { c: { d1: 'hl' } });
    for (let i = 2; i <= v.n; i++) {
      s.k = i;
      rec(`n = ${i - 1} 成立 → 套用歸納步驟：${i}! = ${i}·${i - 1}! ≥ 2·2^${i - 2} = 2^${i - 1} ✔`, { c: { ['d' + i]: 'hl' } });
    }
    rec('同一個歸納步驟可以一直套下去，所以<b>所有</b> n ≥ 1 都成立。');
  },
};

/* ── Loop invariant ── */
const invariant = {
  inputs: [{ key: 'list', label: '資料', value: '5, 2, 9, 4, 11, 7', width: 200 }],
  actions: [{ id: 'run', label: '▶ 檢查不變量', primary: true }],
  demo: 'run',
  size: [760, 170],
  code: ['currentMax = A[0]', 'for i = 1 to n-1', '  if A[i] > currentMax', '    currentMax = A[i]', 'return currentMax'],
  intro: '不變量 Lᵢ：「currentMax 是 A 前 i+1 個元素的最大值」。',
  init(v) {
    const a = parseList(v.list, 9);
    return { a: a.length ? a : [1], upto: -1, max: null };
  },
  view(s) {
    const o = { x: 60, w: 52 };
    const items = [];
    if (s.upto >= 0) items.push(region('seen', o.x - 5, 46, (s.upto + 1) * 56 + 6, 68, ''));
    items.push(...array('a', s.a, { ...o, y: 80 }));
    if (s.upto >= 0) items.push(label('seenl', o.x, 36, `前 ${s.upto + 1} 個元素（不變量涵蓋的範圍）`, { anchor: 'start', sub: true }));
    items.push(label('ml', 660, 52, 'currentMax', { sub: true }), box('m', 660, 80, s.max ?? '?', { w: 70, c: 'ok' }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    rec('迴圈開始前。');
    s.max = s.a[0]; s.upto = 0;
    rec(`① <b>Initialization</b>：只看 1 個元素，currentMax = ${s.max} 當然是最大值，L₀ 為真。`, { line: 0, c: { ac0: 'ok' } });
    for (let i = 1; i < s.a.length; i++) {
      rec(`② <b>Maintenance</b>：假設 L${i - 1} 為真，現在納入 A[${i}] = ${s.a[i]}。`, { line: 2, c: { ['ac' + i]: 'hl', m: 'ok' } });
      const big = s.a[i] > s.max;
      if (big) s.max = s.a[i];
      s.upto = i;
      rec(`${big ? `A[${i}] 比較大，更新 currentMax = ${s.max}` : 'currentMax 仍是最大'} → L${i} 為真。`, { line: big ? 3 : 2, c: { m: big ? 'hl' : 'ok' } });
    }
    rec(`③ <b>Termination</b>：迴圈結束時不變量涵蓋全部 ${s.a.length} 個元素，所以回傳的 ${s.max} 一定是最大值。演算法正確。`, { line: 4, c: { m: 'ok' } });
  },
};

export default {
  'ch2-set': setAdt,
  'ch2-stock': stock,
  'ch2-growth': growth,
  'ch2-count': count,
  'ch2-bigoh': bigoh,
  'ch2-prefix': prefix,
  'ch2-induction': induction,
  'ch2-invariant': invariant,
};
