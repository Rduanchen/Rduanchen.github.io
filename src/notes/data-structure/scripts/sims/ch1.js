import { box, label, ptr, region, array, cellX, parseList, num } from '../kit.js';
import { recursion } from '../trace.js';
import { esc } from '../engine.js';

const AX = { x: 90, w: 52 };
const listArg = (v, def) => {
  const a = parseList(v.list, 10);
  return a.length ? a : def;
};

/* ── 三數最大值 / n 個數的最小值 ── */
const scan = {
  options: [{ key: 'mode', label: '問題', choices: [['max3', '三數最大值 Max(a,b,c)'], ['min', 'n 個數的最小值 min(A,n)']] }],
  inputs: [{ key: 'list', label: '資料', value: '', width: 220 }],
  actions: [{ id: 'run', label: '▶ 執行', primary: true }],
  demo: 'run',
  size: [760, 190],
  code: (v) => (v.mode === 'max3'
    ? ['x = a', 'if (b > x) x = b', 'if (c > x) x = c', 'return x']
    : ['x = A[0]', 'for i = 1 to n - 1', '  if (A[i] < x)', '    x = A[i]', 'return x']),
  intro: '資料欄留白會用講義的例子；也可以自己輸入數字（用逗號分隔）再按執行。',
  init(v) {
    const a = v.mode === 'max3' ? listArg(v, [45, 30, 55]).slice(0, 3) : listArg(v, [16, 24, 33, 8, 2, 45, 30, 55]);
    while (v.mode === 'max3' && a.length < 3) a.push(0);
    return { a, x: null, i: null };
  },
  view(s, v) {
    const items = array('a', s.a, { ...AX, y: 90, index: v.mode === 'max3' ? false : 0 });
    if (v.mode === 'max3') ['a', 'b', 'c'].forEach((n, i) => items.push(label('n' + i, cellX(i, AX), 138, n, { bold: true })));
    if (s.i !== null) items.push(ptr('i', cellX(s.i, AX), 66, v.mode === 'max3' ? '比較' : 'i', { c: 'a' }));
    if (s.x !== null) {
      items.push(label('xl', 640, 64, '目前答案 x', { sub: true }), box('x', 640, 92, s.x, { w: 70, h: 40, c: 'ok' }));
    }
    return items;
  },
  run(a, v, s, rec) {
    const f = this.init(v);
    Object.assign(s, f);
    const max = v.mode === 'max3';
    rec(max ? '輸入三個數 a、b、c，要找最大的。' : `輸入陣列 A，n = ${s.a.length}，要找最小的。`);
    s.x = s.a[0];
    s.i = 0;
    rec(`先假設第一個數 <b>${s.x}</b> 就是答案。`, { line: 0, c: { ac0: 'hl' } });
    for (let i = 1; i < s.a.length; i++) {
      s.i = i;
      const better = max ? s.a[i] > s.x : s.a[i] < s.x;
      rec(`${s.a[i]} ${max ? '>' : '<'} ${s.x} 嗎？ <b>${better ? '是' : '否'}</b>`, { line: max ? i : 2, c: { ['ac' + i]: 'hl' }, vars: { i, x: s.x } });
      if (better) {
        s.x = s.a[i];
        rec(`更新答案：x = <b>${s.x}</b>。`, { line: max ? i : 3, c: { x: 'hl', ['av' + i]: 'ok' }, vars: { i, x: s.x } });
      }
    }
    s.i = null;
    rec(`回傳 <b>${s.x}</b>。每個元素只看一次，比較 ${s.a.length - 1} 次。`, { line: max ? 3 : 4 });
  },
};

/* ── 選擇排序 ── */
const selsort = {
  inputs: [{ key: 'list', label: '資料', value: '34, 26, 4, 67, 15, 44, 53', width: 260 }],
  actions: [{ id: 'run', label: '▶ 排序', primary: true }],
  demo: 'run',
  size: [760, 180],
  code: ['for i = 0 to n - 1', '  j = i', '  for k = i + 1 to n - 1', '    if (A[k] < A[j])', '      j = k', '  swap A[i], A[j]', 'return'],
  intro: '想法：在<b>還沒排序</b>的部分挑最小的，放到已排序部分的下一格。',
  init(v) {
    const a = listArg(v, [34, 26, 4, 67, 15, 44, 53]);
    return { a, keys: a.map((_, i) => 'v' + i), i: null, j: null, k: null };
  },
  view(s) {
    const o = { x: 60, w: 58 };
    const items = array('a', s.a, { ...o, y: 90, keys: s.keys });
    if (s.i !== null) items.push(ptr('pi', cellX(s.i, o) - 8, 66, 'i', { c: 'a' }));
    if (s.j !== null) items.push(ptr('pj', cellX(s.j, o) + 8, 66, 'j 最小', { c: 'ok', len: 34 }));
    if (s.k !== null) items.push(ptr('pk', cellX(s.k, o), 134, 'k', { dir: 'up', c: 'hl' }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const n = s.a.length;
    let cmp = 0;
    const done = () => Object.fromEntries(Array.from({ length: s.i ?? n }, (_, t) => [s.keys[t], 'ok']));
    rec('整個陣列都還沒排序。');
    for (let i = 0; i < n - 1; i++) {
      s.i = i; s.j = i; s.k = null;
      rec(`第 ${i + 1} 輪：A[0..${i - 1 < 0 ? '—' : i - 1}] 已排好。先假設最小值在 j = ${i}。`, { line: 1, c: { ...done(), [s.keys[i]]: 'hl' }, vars: { i, j: i, 比較次數: cmp } });
      for (let k = i + 1; k < n; k++) {
        s.k = k;
        cmp++;
        const smaller = s.a[k] < s.a[s.j];
        rec(`A[k]=${s.a[k]} < A[j]=${s.a[s.j]}？ <b>${smaller ? '是，j 移到 k' : '否'}</b>`, { line: 3, c: { ...done(), [s.keys[k]]: 'hl', [s.keys[s.j]]: 'a' }, vars: { i, j: s.j, k, 比較次數: cmp }, hold: 900 });
        if (smaller) s.j = k;
      }
      s.k = null;
      const j = s.j;
      [s.a[i], s.a[j]] = [s.a[j], s.a[i]];
      [s.keys[i], s.keys[j]] = [s.keys[j], s.keys[i]];
      s.j = i;
      rec(i === j ? `最小的本來就在位置 ${i}，原地交換。` : `交換 A[${i}] 和 A[${j}]：最小值 <b>${s.a[i]}</b> 就定位。`, { line: 5, c: { ...done(), [s.keys[i]]: 'ok', [s.keys[j]]: 'hl' }, vars: { i, 比較次數: cmp } });
    }
    s.i = s.j = null;
    rec(`完成。比較了 <b>${cmp}</b> 次 = n(n−1)/2，跟資料原本的順序無關，所以是 O(n²)。`, { line: 6, c: Object.fromEntries(s.keys.map((k) => [k, 'ok'])) });
  },
};

/* ── 階乘：迭代 vs 遞迴 ── */
const factTree = (n) => {
  const f = (k) => ({
    name: `fact(${k})`, ret: k <= 1 ? 1 : null, line: 0, backLine: k <= 1 ? 1 : 2,
    call: k <= 1 ? `呼叫 fact(${k})：n ≤ 1 是 <b>base case</b>，不再往下呼叫。` : `呼叫 fact(${k})：要先知道 fact(${k - 1}) 才能算 ${k} × fact(${k - 1})。`,
    kids: k <= 1 ? [] : [f(k - 1)],
  });
  const root = f(n);
  const fill = (node, k) => {
    node.kids.forEach((c) => fill(c, k - 1));
    node.ret = k <= 1 ? 1 : k * node.kids[0].ret;
    node.back = k <= 1 ? 'base case 直接回傳 <b>1</b>。' : `拿到下層的 ${node.kids[0].ret}，算 ${k} × ${node.kids[0].ret} = <b>${node.ret}</b> 回傳上層。`;
  };
  fill(root, n);
  return root;
};
const factRec = recursion({
  ranges: [{ key: 'n', label: 'n', min: 0, max: 7, value: 4 }],
  code: ['Recursive_Factorial(n)', '  if (n ≤ 1) return 1        // base case', '  else return n × Recursive_Factorial(n-1)'],
  make: (v) => factTree(v.n),
  summary: (v, calls, d) => `完成：${v.n}! 用了 <b>${calls}</b> 次呼叫，堆疊最深 ${d} 層 → 時間 O(n)、<b>空間也是 O(n)</b>（迭代版只要 O(1) 空間）。`,
});

const factIter = {
  ranges: [{ key: 'n', label: 'n', min: 0, max: 7, value: 4 }],
  actions: [{ id: 'run', label: '▶ 執行迴圈', primary: true }],
  demo: 'run',
  size: [760, 150],
  code: ['Iterative_Factorial(n)', '  temp = 1', '  for i = 1 to n', '    temp = temp × i', '  return temp'],
  intro: '同一個函數用迴圈寫：只要一個變數 <code>temp</code>。',
  init: () => ({ temp: null, i: 0 }),
  view(s, v) {
    const items = [];
    for (let k = 1; k <= v.n; k++) items.push(box('i' + k, 40 + k * 56, 50, k, { c: k === s.i ? 'hl' : k < s.i ? 'ok' : undefined }));
    items.push(label('tl', 380, 100, 'temp', { sub: true }), box('t', 380, 120, s.temp ?? '?', { w: 100, c: 'a' }));
    return items;
  },
  run(a, v, s, rec) {
    s.temp = 1; s.i = 0;
    rec('temp 從 1 開始。', { line: 1 });
    for (let i = 1; i <= v.n; i++) {
      const before = s.temp;
      s.i = i; s.temp *= i;
      rec(`temp = ${before} × ${i} = <b>${s.temp}</b>`, { line: 3, vars: { i } });
    }
    rec(`回傳 <b>${s.temp}</b>。迴圈沒有累積呼叫堆疊。`, { line: 4 });
  },
};

/* ── 線性遞迴：陣列前 n 項和 ── */
const A_SUM = [4, 13, 21, 3, 6, 14];
const linearSum = recursion({
  ranges: [{ key: 'n', label: 'n（前幾項）', min: 1, max: 6, value: 5 }],
  code: ['LinearSum(A, n)', '  if (n == 1)', '    return A[0]', '  else', '    return LinearSum(A, n-1) + A[n-1]'],
  intro: `A = [${A_SUM.join(', ')}]，求前 n 項的和（索引從 0 開始）。`,
  make(v) {
    const f = (n) => {
      if (n === 1) return { name: 'Sum(A,1)', ret: A_SUM[0], line: 1, backLine: 2, call: 'n = 1 是 base case。', back: `回傳 A[0] = <b>${A_SUM[0]}</b>。` };
      const kid = f(n - 1);
      const ret = kid.ret + A_SUM[n - 1];
      return { name: `Sum(A,${n})`, kids: [kid], ret, line: 1, backLine: 4, call: `Sum(A,${n}) = Sum(A,${n - 1}) + A[${n - 1}]，先算前面那段。`, back: `${kid.ret} + A[${n - 1}] (${A_SUM[n - 1]}) = <b>${ret}</b>` };
    };
    return f(v.n);
  },
});

/* ── 反轉陣列：遞迴 vs 迭代 ── */
const reverse = {
  options: [{ key: 'm', label: '寫法', choices: [['rec', '遞迴 ReverseArray(A,i,j)'], ['it', '迭代（尾端遞迴改寫）']] }],
  inputs: [{ key: 'list', label: '字元', value: 'w x y z h', width: 160 }],
  actions: [{ id: 'run', label: '▶ 反轉', primary: true }],
  demo: 'run',
  size: [760, 190],
  code: (v) => (v.m === 'rec'
    ? ['ReverseArray(A, i, j)', '  if (i < j)', '    swap A[i] and A[j]', '    ReverseArray(A, i+1, j-1)', '  return']
    : ['IterativeReverseArray(A, i, j)', '  while (i < j)', '    swap A[i] and A[j]', '    i = i+1;  j = j-1', '  return']),
  intro: '兩個指標從兩端往中間夾，每次交換一對。',
  init(v) {
    const a = String(v.list).split(/[,\s]+/).filter(Boolean).slice(0, 9);
    if (!a.length) a.push('w', 'x', 'y', 'z', 'h');
    return { a, keys: a.map((_, i) => 'v' + i), i: null, j: null };
  },
  view(s) {
    const o = { x: 120, w: 56 };
    const items = array('a', s.a, { ...o, y: 90, keys: s.keys });
    if (s.i !== null) items.push(ptr('pi', cellX(s.i, o), 66, 'i', { c: 'a' }));
    if (s.j !== null) items.push(ptr('pj', cellX(s.j, o), 134, 'j', { dir: 'up', c: 'hl' }));
    return items;
  },
  run(a, v, s, rec) {
    Object.assign(s, this.init(v));
    const isRec = v.m === 'rec';
    let i = 0, j = s.a.length - 1, depth = 1;
    s.i = i; s.j = j;
    rec(`一開始 i = 0、j = ${j}。`, { line: 0 });
    while (i < j) {
      rec(`i (${i}) < j (${j})，交換。`, { line: [1, 2], c: { [s.keys[i]]: 'hl', [s.keys[j]]: 'hl' }, vars: isRec ? { 堆疊深度: depth } : { 堆疊深度: 1 } });
      [s.a[i], s.a[j]] = [s.a[j], s.a[i]];
      [s.keys[i], s.keys[j]] = [s.keys[j], s.keys[i]];
      rec('交換完成。', { line: 2, c: { [s.keys[i]]: 'ok', [s.keys[j]]: 'ok' } });
      i++; j--; depth++;
      s.i = Math.min(i, s.a.length - 1); s.j = Math.max(j, 0);
      rec(isRec ? `遞迴呼叫 ReverseArray(A, ${i}, ${j})：範圍縮小，一定會走到 base case。` : `i = ${i}、j = ${j}，回到 while 條件。`, { line: 3, vars: { 堆疊深度: isRec ? depth : 1 } });
    }
    rec(`i ≥ j，結束。${isRec ? `遞迴版堆疊用到 ${depth} 層；因為遞迴呼叫是<b>最後一步 (tail recursion)</b>，可以直接改成迴圈。` : '迭代版只用固定的空間。'}`, { line: isRec ? 4 : 4, c: Object.fromEntries(s.keys.map((k) => [k, 'ok'])) });
  },
};

/* ── 次方：逐一相乘 vs 反覆平方 ── */
const power = recursion({
  options: [{ key: 'm', label: '算法', choices: [['sq', '反覆平方 O(log n)'], ['naive', '依定義 O(n)']] }],
  ranges: [{ key: 'n', label: '指數 n（x = 2）', min: 0, max: 16, value: 7 }],
  code: (v) => (v.m === 'sq'
    ? ['Power(x, n)', '  if (n == 0) return 1', '  if n is odd', '    y = Power(x, (n-1)/2)', '    return x · y · y', '  else', '    y = Power(x, n/2)', '    return y · y']
    : ['p(x, n)', '  if (n == 0) return 1', '  else return x · p(x, n-1)']),
  make(v) {
    const sq = v.m === 'sq';
    const f = (n) => {
      if (n === 0) return { name: 'P(2,0)', ret: 1, line: 1, call: 'n = 0 是 base case。' };
      const half = sq ? Math.floor(n / 2) : n - 1;
      const kid = f(half);
      const y = kid.ret;
      const ret = sq ? (n % 2 ? 2 * y * y : y * y) : 2 * y;
      return {
        name: `P(2,${n})`, kids: [kid], ret, line: sq ? (n % 2 ? [2, 3] : [5, 6]) : 2, backLine: sq ? (n % 2 ? 4 : 7) : 2,
        call: sq ? `n = ${n} 是${n % 2 ? '奇' : '偶'}數：只要遞迴<b>一次</b>算 y = P(2,${half})。` : `P(2,${n}) = 2 × P(2,${n - 1})`,
        back: sq ? (n % 2 ? `2 · ${y} · ${y} = <b>${ret}</b>` : `${y} · ${y} = <b>${ret}</b>`) : `2 × ${y} = <b>${ret}</b>`,
      };
    };
    return f(v.n);
  },
  summary: (v, calls) => `2^${v.n} 共 <b>${calls}</b> 次呼叫。${v.m === 'sq' ? '每次 n 砍半 → O(log n)。重點：把 y <b>存起來用兩次</b>，不要呼叫兩次函數。' : '每次只減 1 → O(n)。切到「反覆平方」比一比。'}`,
});

/* ── 二元遞迴求和 ── */
const binSum = recursion({
  ranges: [{ key: 'n', label: 'n（元素個數）', min: 1, max: 8, value: 8 }],
  code: ['BinarySum(A, i, n)', '  if (n == 1) return A[i]', '  else return BinarySum(A, i, ⌈n/2⌉)', '            + BinarySum(A, i+⌈n/2⌉, ⌊n/2⌋)'],
  intro: 'A = [4, 13, 21, 3, 6, 14, 2, 9]。非 base case 時呼叫<b>兩次</b>自己。',
  make(v) {
    const A = [4, 13, 21, 3, 6, 14, 2, 9];
    const f = (i, n) => {
      if (n === 1) return { name: `(${i},1)`, ret: A[i], line: 1, call: `BinarySum(A,${i},1)：只剩一個元素。`, back: `回傳 A[${i}] = <b>${A[i]}</b>` };
      const h = Math.ceil(n / 2);
      const l = f(i, h), r = f(i + h, n - h);
      return { name: `(${i},${n})`, kids: [l, r], ret: l.ret + r.ret, line: [2, 3], call: `BinarySum(A,${i},${n})：切成前 ${h} 個和後 ${n - h} 個（注意 ceiling / floor）。`, back: `左 ${l.ret} + 右 ${r.ret} = <b>${l.ret + r.ret}</b>` };
    };
    return f(0, v.n);
  },
  summary: (v, calls, d) => `共 ${calls} 次呼叫（= 2n − 1），但堆疊最深只有 <b>${d}</b> 層 ≈ log n + 1，比線性遞迴的 n 層淺。`,
});

/* ── Fibonacci ── */
const fibVal = (k) => { let a = 0, b = 1; while (k--) [a, b] = [b, a + b]; return a; };
const fib = recursion({
  options: [{ key: 'm', label: '算法', choices: [['bin', 'BinaryFib（二元遞迴）'], ['lin', 'LinearFibonacci（線性遞迴）']] }],
  ranges: [{ key: 'k', label: 'k', min: 1, max: 6, value: 5 }],
  code: (v) => (v.m === 'bin'
    ? ['BinaryFib(k)', '  if (k ≤ 1) return k', '  else return BinaryFib(k-1) + BinaryFib(k-2)']
    : ['LinearFibonacci(k)        // 回傳 (F_k, F_k-1)', '  if (k ≤ 1) return (k, 0)', '  else', '    (i, j) = LinearFibonacci(k-1)', '    return (i+j, i)']),
  make(v) {
    const seen = new Set();
    const bin = (k) => {
      const again = seen.has(k);
      seen.add(k);
      return {
        name: `F(${k})`, ret: fibVal(k), line: k <= 1 ? 1 : 2,
        call: again && k > 1 ? `<b>又來了！</b>F(${k}) 之前已經算過，這裡整棵子樹重算一次。` : `呼叫 F(${k})`,
        kids: k <= 1 ? [] : [bin(k - 1), bin(k - 2)],
      };
    };
    const lin = (k) => {
      if (k <= 1) return { name: `LF(${k})`, ret: `(${k},0)`, pair: [k, 0], line: 1, call: 'base case。' };
      const kid = lin(k - 1);
      const [i, j] = kid.pair;
      return { name: `LF(${k})`, kids: [kid], pair: [i + j, i], ret: `(${i + j},${i})`, line: 3, backLine: 4, call: `LF(${k}) 只需要呼叫 LF(${k - 1}) 一次`, back: `拿到 (${i},${j}) → 回傳 (${i}+${j}, ${i}) = <b>(${i + j},${i})</b>` };
    };
    return v.m === 'bin' ? bin(v.k) : lin(v.k);
  },
  summary: (v, calls) => (v.m === 'bin'
    ? `F(${v.k}) = ${fibVal(v.k)}，用了 <b>${calls}</b> 次呼叫。呼叫次數隨 k <b>指數成長</b>，因為大量重複計算。`
    : `F(${v.k}) = ${fibVal(v.k)}，只用 <b>${calls}</b> 次呼叫 → O(k)。同時回傳前兩項，就不必重算。`),
});

/* ── 多重遞迴：加法謎題 ── */
const puzzle = recursion({
  ranges: [{ key: 'd', label: '可用數字 1..d', min: 3, max: 4, value: 3 }],
  code: ['PuzzleSolve(k, S, U)', '  for each e in U', '    把 e 加到 S 尾端，從 U 移除', '    if (k == 1)', '      測試 S 是否解出謎題', '    else PuzzleSolve(k-1, S, U)', '    把 e 從 S 移除，放回 U'],
  intro: '謎題 <b>a + b = c</b>（字母代表不同數字）。每一層決定一個字母，每個呼叫會<b>分出很多個</b>遞迴呼叫。',
  make(v) {
    const U = Array.from({ length: v.d }, (_, i) => i + 1);
    const names = ['a', 'b', 'c'];
    const f = (S) => {
      const rest = U.filter((e) => !S.includes(e));
      if (S.length === 3) {
        const ok = S[0] + S[1] === S[2];
        return { name: S.join(''), ret: ok ? '✔ 解' : '✘', line: [3, 4], call: `S = (${S.join(', ')})：測試 ${S[0]} + ${S[1]} = ${S[2]}？`, back: ok ? `<b>成立！</b>a=${S[0]}, b=${S[1]}, c=${S[2]}` : '不成立，回上層換下一個數字。' };
      }
      return {
        name: S.length ? `${S.join('')}${'_'.repeat(3 - S.length)}` : '___', line: 1, backLine: 6,
        call: S.length ? `${names[S.length - 1]} = ${S.at(-1)}，接著決定 ${names[S.length]}（剩下 ${rest.join(', ')}）。` : '三個字母都還沒決定。',
        back: '這一層的選擇都試完了。', ret: '',
        kids: rest.map((e) => f([...S, e])),
      };
    };
    return f([]);
  },
  summary: (v, calls) => `窮舉完畢，共 ${calls} 次呼叫。葉節點數 = ${v.d}×${v.d - 1}×${v.d - 2}，成長非常快；像講義的 pot + pan = bib 有 7 個字母，要試 604,800 種。`,
});

export default {
  'ch1-scan': scan,
  'ch1-selsort': selsort,
  'ch1-fact-rec': factRec,
  'ch1-fact-iter': factIter,
  'ch1-linearsum': linearSum,
  'ch1-reverse': reverse,
  'ch1-power': power,
  'ch1-binsum': binSum,
  'ch1-fib': fib,
  'ch1-puzzle': puzzle,
};
