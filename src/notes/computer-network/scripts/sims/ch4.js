import { C, T, R, L, table, rng } from '../engine.js';
import { arrow, tag } from './kit.js';

const H = (id, x, y, extra = {}) => ({ id, type: 'host', x, y, ...extra });
const Rt = (id, x, y, extra = {}) => ({ id, type: 'router', x, y, ...extra });
const links = (pairs, extra = {}) => pairs.map(([a, b]) => ({ a, b, ...extra }));
const chain = (ids) => ids.slice(1).map((b, k) => ({ a: ids[k], b }));
const bin = (n, w = 8) => n.toString(2).padStart(w, '0');
const isIp = (s) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((o) => +o < 256);
const ip2n = (s) => s.split('.').reduce((a, o) => a * 256 + +o, 0);
const n2ip = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');

/* 1 資料平面 (控制平面在後面章節介紹) */
const planes = {
  h: 260,
  build() {
    const nodes = [H('來源', 50, 160), Rt('R1', 200, 160), Rt('R2', 380, 80), Rt('R3', 380, 220), Rt('R4', 560, 160), H('目的', 710, 160)];
    const ls = links([['來源', 'R1'], ['R1', 'R2'], ['R1', 'R3'], ['R2', 'R4'], ['R3', 'R4'], ['R4', '目的'], ['R2', 'R3']]);
    const fib = table('R1 的轉送表 (forwarding table)', ['標頭值 (header value)', '輸出埠 (output port)'], [['0100', '埠 3'], ['0110', '埠 1'], ['0111', '埠 2 → R2'], ['1001', '埠 1']], [2]);
    const fwd = [
      ['來源', 'R1', '封包到達 R1 的輸入埠 (input port)，標頭值 = 0111。'],
      ['R1', 'R2', '<b>資料平面 (Data Plane)</b>：R1 查本地轉送表 → 埠 2，這個動作就是<b>轉送 (Forwarding)</b>。'],
      ['R2', 'R4', 'R2 用自己的轉送表做同樣的事。'],
      ['R4', '目的', '一站一站轉送；整條路徑由控制平面 (Control Plane) 的路由 (Routing) 決定，後面章節介紹。'],
    ].map(([a, b, note], k) => ({ note, move: [{ path: [a, b], label: '0111' }], hl: [`${a}-${b}`], tables: k < 2 ? [fib] : [] }));
    return { nodes, links: ls, steps: fwd };
  },
};

/* 2 Best effort */
const service = {
  h: 200,
  controls: [{ key: 'seed', label: '🎲 換一組網路狀況', type: 'button' }],
  build({ seed }) {
    const r = rng(seed * 977 + 13);
    const nodes = [H('送端', 60, 100), Rt('A', 250, 100), Rt('B', 500, 100), H('收端', 690, 100)];
    const fate = [1, 2, 3, 4, 5].map((n) => ({ n, lost: r() < 0.22, t: 0.35 + r() * 0.65 }));
    if (!fate.some((f) => f.lost)) fate[2].lost = true;
    const got = fate.map((f, k) => ({ ...f, at: Math.min(1, k * 0.07 + f.t) })).filter((f) => !f.lost).sort((a, b) => a.at - b.at).map((f) => f.n);
    return { nodes, links: chain(['送端', 'A', 'B', '收端']), steps: [
      { note: '送端依序送出 1~5 號 datagram。' },
      { note: 'Internet 的 <b>best effort</b> 服務：<b>不保證</b>送達、順序、延遲、頻寬。', dur: 4500, move: fate.map((f, k) => (f.lost
        ? { path: ['送端', 'A', 'B'], label: f.n, color: C.red, delay: k * 0.07, end: k * 0.07 + 0.4, drop: true, dy: (k - 2) * 22 }
        : { path: ['送端', 'A', 'B', '收端'], label: f.n, delay: k * 0.07, end: Math.min(1, k * 0.07 + f.t), dy: (k - 2) * 22 })) },
      { note: `收端實際收到的順序：<b>${got.join(', ') || '（全部遺失）'}</b>；遺失：<b>${fate.filter((f) => f.lost).map((f) => f.n).join(', ')}</b>。網路層不補救，要靠上層（如 TCP）重傳與重新排序。` },
    ] };
  },
};

/* 3 路由器架構 */
const router = {
  h: 320,
  build() {
    const nodes = [{ id: 'CPU', type: 'box', x: 380, y: 45, w: 240, label: '路由處理器 (routing processor)' }, { id: 'F', type: 'box', x: 380, y: 200, w: 120, h: 150, label: '交換結構', sub: 'switching fabric' }];
    const ls = [{ a: 'CPU', b: 'F', dash: true }];
    const add = (id, label, sub, x, y) => nodes.push({ id, type: 'box', x, y, w: 74, label, sub });
    for (const [k, y] of [[1, 150], [2, 250]]) {
      add(`t${k}`, '線路終端', 'line term.', 55, y); add(`l${k}`, '鏈結協定', 'link layer', 145, y); add(`q${k}`, '查表/佇列', 'lookup, queue', 235, y);
      add(`o${k}`, '緩衝/排程', 'buffer, sched.', 525, y); add(`m${k}`, '鏈結協定', 'link layer', 615, y); add(`e${k}`, '線路終端', 'line term.', 705, y);
      ls.push(...chain([`t${k}`, `l${k}`, `q${k}`, 'F', `o${k}`, `m${k}`, `e${k}`]));
    }
    const extra = L(10, 95, 750, 95, { dash: true }) + T(12, 85, '↑ 控制平面 Control Plane（軟體, ms）', { anchor: 'start' }) + T(12, 112, '↓ 資料平面 Data Plane（硬體, ns）', { anchor: 'start' }) + T(145, 300, '輸入埠 input ports', { bold: true }) + T(615, 300, '輸出埠 output ports', { bold: true });
    const s = (note, path, hl) => ({ note, extra, hl, move: path ? [{ path, label: '封包' }] : [] });
    return { nodes, links: ls, steps: [
      s('路由器四大元件：<b>輸入埠 (input port)、交換結構 (switching fabric)、輸出埠 (output port)、路由處理器 (routing processor)</b>。'),
      s('① 輸入埠的「線路終端」是實體層，負責接收 bit。', ['t1', 'l1'], ['t1']),
      s('② 鏈結層協定處理（如 Ethernet 拆框，見 Ch6）。', ['l1', 'q1'], ['l1']),
      s('③ <b>分散式查表</b>：輸入埠用自己記憶體裡的轉送表決定輸出埠 (match + action)，目標是達到線速。交換結構忙時在這裡排隊。', ['q1', 'F'], ['q1']),
      s('④ 交換結構把封包從輸入埠轉送到正確的輸出埠。', ['F', 'o2'], ['F']),
      s('⑤ 輸出埠：來得比送得快就要緩衝，並由排程 (scheduling) 決定下一個傳送的封包。', ['o2', 'm2', 'e2'], ['o2']),
      { note: '路由處理器屬於控制平面：跑路由協定、維護表格、網管，並把轉送表下載到各輸入埠。', extra, hl: ['CPU'], move: [{ path: ['CPU', 'F', 'q1'], label: '轉送表', color: C.green }, { path: ['CPU', 'F', 'q2'], label: '轉送表', color: C.green }] },
    ] };
  },
};

/* 4 最長前綴匹配 */
const PREFIXES = [['110010000001011100010', 0], ['110010000001011100011000', 1], ['110010000001011100011', 2]];
const lpm = {
  h: 270,
  controls: [
    { key: 'a', label: '範例位址', type: 'select', options: [['11001000000101110001011010100001', '…00010110 10100001'], ['11001000000101110001100010101010', '…00011000 10101010'], ['11001000000101110001110000000001', '…00011100 00000001'], ['11000000101010000000000100000001', '192.168.1.1']] },
    { key: 'custom', label: '或自行輸入 IP', type: 'text', value: '' },
  ],
  build({ a, custom }) {
    const c = custom.trim();
    const bits = isIp(c) ? bin(ip2n(c), 32) : a;
    const fmt = (s) => s.padEnd(32, '*').match(/.{8}/g).join(' ');
    const rows = [...PREFIXES.map(([p, port]) => [`<code>${fmt(p)}</code>`, `${p.length} bits`, port]), ['otherwise', '0 bit', 3]];
    const match = PREFIXES.map(([p], k) => (bits.startsWith(p) ? k : -1)).filter((k) => k >= 0);
    const best = match.length ? match.reduce((x, y) => (PREFIXES[y][0].length > PREFIXES[x][0].length ? y : x)) : 3;
    const port = best === 3 ? 3 : PREFIXES[best][1];
    const nodes = [H('in', 60, 135, { label: '輸入' }), Rt('R', 330, 135), ...[0, 1, 2, 3].map((k) => H(`p${k}`, 660, 35 + k * 62, { label: `介面 ${k}` }))];
    const ls = [{ a: 'in', b: 'R' }, ...[0, 1, 2, 3].map((k) => ({ a: 'R', b: `p${k}`, label: k }))];
    const tbl = (hl) => table('轉送表 (forwarding table)', ['目的位址前綴 (prefix)', '長度', '介面 (interface)'], rows, hl);
    const note = `目的位址 <code>${fmt(bits)}</code>`;
    const steps = [{ note: `${note} 到達路由器。`, move: [{ path: ['in', 'R'], label: n2ip(parseInt(bits, 2)) }], tables: [tbl([])] }];
    PREFIXES.forEach(([p], k) => {
      let same = 0;
      while (same < p.length && p[same] === bits[same]) same++;
      steps.push({ note: `${note}<br>比對第 ${k + 1} 列：${match.includes(k) ? `前 ${p.length} bits <b>全部相符 ✔</b>` : `第 ${same + 1} 個 bit 不同 ✘`}`, tables: [tbl([k])], hl: ['R'] });
    });
    steps.push({ note: match.length > 1 ? `有 <b>${match.length} 列</b>都相符！取<b>最長</b>的前綴 (${PREFIXES[best][0].length} bits) → 介面 <b>${port}</b>。` : match.length ? `只有一列相符 → 介面 <b>${port}</b>。` : '沒有任何前綴相符 → 走 otherwise → 介面 <b>3</b>。', tables: [tbl([best])], hl: [`R-p${port}`], move: [{ path: ['R', `p${port}`], label: '封包', color: C.green }] });
    return { nodes, links: ls, steps };
  },
};

/* 5 交換結構 */
const fabric = {
  h: 320,
  controls: [{ key: 'type', label: '交換方式', type: 'select', options: [['mem', '經記憶體 memory'], ['bus', '經匯流排 bus'], ['net', '經互連網路 crossbar']] }],
  build({ type }) {
    const ys = [70, 160, 250];
    const nodes = [], ls = [];
    ys.forEach((y, k) => nodes.push({ id: `i${k}`, type: 'box', x: 80, y, label: `輸入 input ${k + 1}` }, { id: `o${k}`, type: 'box', x: 680, y, label: `輸出 output ${k + 1}` }));
    let steps;
    if (type === 'mem') {
      nodes.push({ id: 'M', type: 'box', x: 380, y: 160, w: 120, h: 70, label: '記憶體 memory' });
      ys.forEach((_, k) => ls.push({ a: `i${k}`, b: 'M' }, { a: 'M', b: `o${k}` }));
      steps = [
        { note: '<b>第一代路由器</b>：像傳統電腦，CPU 直接控制交換。A、B 同時到達。' },
        { note: 'A 先經系統匯流排<b>複製進記憶體</b>（第 1 次過匯流排）；B 必須等。', move: [{ path: ['i0', 'M'], label: 'A' }] },
        { note: 'CPU 查表後把 A <b>從記憶體複製到輸出埠</b>（第 2 次過匯流排）。', move: [{ path: ['M', 'o1'], label: 'A' }] },
        { note: '接著才輪到 B。速度受限於<b>記憶體頻寬</b>（每個 datagram 要過匯流排 2 次）。', move: [{ path: ['i2', 'M', 'o0'], label: 'B', color: C.green }] },
      ];
    } else if (type === 'bus') {
      const extra = L(380, 40, 380, 285, { color: C.red, width: 7 }) + T(380, 305, '共享匯流排 shared bus', { bold: true });
      steps = [
        { note: '輸入埠記憶體 → <b>直接</b>經共享匯流排 → 輸出埠記憶體，不需 CPU 介入。', extra },
        { note: 'A 佔用匯流排（一次只能一個封包）。B 雖然要去別的輸出埠也得等：<b>bus contention</b>。', extra, move: [{ path: ['i0', [380, 70], [380, 160], 'o1'], label: 'A' }] },
        { note: '匯流排空了換 B。交換速率受<b>匯流排頻寬</b>限制（Cisco 5600 的 32 Gbps 給接取路由器夠用）。', extra, move: [{ path: ['i2', [380, 250], [380, 70], 'o0'], label: 'B', color: C.green }] },
      ];
    } else {
      const xs = [260, 380, 500];
      const grid = ys.map((y) => L(120, y, 500, y)).join('') + xs.map((x, k) => L(x, 45, x, 290) + L(x, 290, 640, ys[k]) + T(x, 36, `→輸出${k + 1}`)).join('');
      const cross = (i, o) => [`i${i}`, [xs[o], ys[i]], [xs[o], 290], `o${o}`];
      const dot = (i, o, col) => `<circle cx="${xs[o]}" cy="${ys[i]}" r="7" style="fill:${col}"/>`;
      steps = [
        { note: '<b>Crossbar</b>：2N 條匯流排交叉，交叉點閉合就接通一對輸入/輸出。', extra: grid },
        { note: 'A（輸入1→輸出2）與 B（輸入3→輸出1）走不同交叉點，<b>可以同時傳送</b>。', extra: grid + dot(0, 1, C.blue) + dot(2, 0, C.green), move: [{ path: cross(0, 1), label: 'A' }, { path: cross(2, 0), label: 'B', color: C.green }] },
        { note: '若 A、B 都要去輸出埠 2，一次仍只能過一個 (output contention)，另一個在輸入埠等。', extra: grid + dot(0, 1, C.blue), move: [{ path: cross(0, 1), label: 'A' }, { path: ['i2', [230, 250]], label: 'B 等待', color: C.red }] },
        { note: '進一步：把 datagram 切成固定長度的 cell，用<b>多級交換</b>、<b>多個交換平面</b>平行傳送再重組（Cisco CRS：8 個平面、數百 Tbps）。', extra: grid },
      ];
    }
    return { nodes, links: ls, steps };
  },
};

/* 6 HOL blocking */
const hol = {
  h: 290,
  build() {
    const X = [160, 118, 76], Y = [70, 160, 250];
    const COL = { 紅: C.red, 藍: C.blue, 綠: C.green };
    const base = T(380, 28, '交換結構 switching fabric', { bold: true }) + R(260, 40, 240, 240, '', { fill: 'none' })
      + Y.map((y, k) => R(52, y - 18, 130, 36, '', { fill: 'none' }) + T(28, y + 4, `入${k + 1}`) + R(620, y - 18, 64, 36, `出${k + 1}`)).join('')
      + T(710, 74, '紅', { color: C.red }) + T(710, 164, '藍', { color: C.blue }) + T(710, 254, '綠', { color: C.green });
    const pk = (q, pos, c, warn) => R(X[pos] - 16, Y[q] - 12, 32, 24, c, { fill: COL[c], color: '#fff', stroke: warn ? C.amber : COL[c], sw: warn ? 5 : 1 });
    const go = (q, o, c, pos = 0) => ({ path: [[X[pos], Y[q]], [260, Y[q]], [500, Y[o]], [620, Y[o]]], label: c, color: COL[c] });
    return { nodes: [], links: [], steps: [
      { note: '封包顏色代表要去哪個輸出埠。入1 佇首是紅、入2 佇首是藍、入3 佇首是紅，它後面是<b>綠</b>。', extra: base + pk(0, 0, '紅') + pk(1, 0, '藍') + pk(2, 0, '紅') + pk(2, 1, '綠') },
      { note: '兩個紅封包競爭<b>同一個輸出埠 (output port)</b>，一次只能過一個 (output contention) → 入3 的紅被擋住。', extra: base + pk(2, 0, '紅') + pk(2, 1, '綠'), move: [go(0, 0, '紅'), go(1, 1, '藍')] },
      { note: '<b>HOL blocking（排頭阻塞）</b>：綠封包要去的輸出 3 明明空著，卻因為排在它前面的紅封包還沒傳送而無法傳送。', extra: base + pk(2, 0, '紅') + pk(2, 1, '綠', true) },
      { note: '下一個時間單位紅先走…', extra: base + pk(2, 1, '綠'), move: [go(2, 0, '紅')] },
      { note: '綠封包這時才能傳送。輸入佇列太長還可能<b>緩衝區溢位而掉包</b>。', extra: base, move: [go(2, 2, '綠', 1)] },
    ] };
  },
};

/* 7 輸出埠佇列 */
const outq = {
  h: 230,
  controls: [
    { key: 'rate', label: '每單位時間到達封包數', type: 'range', min: 1, max: 4, value: 3 },
    { key: 'cap', label: '緩衝區大小', type: 'range', min: 2, max: 8, value: 4 },
    { key: 'policy', label: '丟棄策略', type: 'select', options: [['tail', 'Tail drop（丟新來的）'], ['prio', 'Priority（高優先取代低優先）']] },
  ],
  build({ rate, cap, policy }) {
    const q = [], steps = [];
    let id = 0, total = 0;
    for (let t = 1; t <= 6; t++) {
      const arr = Array.from({ length: +rate }, () => { id++; return { id, hi: id % 3 === 0 }; });
      const lost = [];
      for (const p of arr) {
        if (q.length < +cap) q.push(p);
        else if (policy === 'prio' && p.hi && q.some((x) => !x.hi)) { const j = q.map((x) => x.hi).lastIndexOf(false); lost.push(q.splice(j, 1)[0]); q.push(p); }
        else lost.push(p);
      }
      const out = q.shift();
      total += lost.length;
      const box = R(250, 80, cap * 46 + 10, 50, '', { fill: 'none' }) + q.map((p, k) => R(250 + cap * 46 - 38 - k * 46, 87, 38, 36, p.id, { fill: p.hi ? C.red : C.blue, color: '#fff' })).join('');
      steps.push({
        note: `t=${t}：來 <b>${rate}</b> 個，輸出鏈路只能送 <b>1</b> 個。佇列 ${q.length}/${cap}。${lost.length ? `<b>緩衝區滿，丟棄 ${lost.map((p) => p.id).join(', ')}</b>` : '沒有掉包。'}（累計丟 ${total}）`,
        extra: T(110, 70, '來自 switching fabric') + box + T(255 + cap * 23, 70, '輸出緩衝區 buffer') + T(690, 70, '輸出鏈路 link R') + T(380, 215, '紅 = 高優先　藍 = 一般'),
        move: [
          { path: [[40, 105], [240, 105]], label: arr.map((p) => p.id).join(' '), color: C.gray },
          { path: [[270 + cap * 46, 105], [730, 105]], label: out.id, color: out.hi ? C.red : C.blue },
          ...(lost.length ? [{ path: [[225, 130], [225, 185]], label: lost.map((p) => p.id).join(' '), color: C.red, drop: true }] : []),
        ],
      });
    }
    return { nodes: [], links: [], steps };
  },
};

/* 8 排程 */
const sched = {
  h: 322,
  controls: [{ key: 'p', label: '排程方式', type: 'select', options: [['fcfs', 'FCFS'], ['prio', 'Priority'], ['rr', 'Round Robin'], ['wfq', 'WFQ (3:1:1)']] }],
  build({ p }) {
    const multi = p === 'rr' || p === 'wfq';
    /* [編號, 到達時間, 類別]；每個封包傳送時間 = 1。FCFS / Priority 用投影片 4-35 的到達順序 */
    const A = multi
      ? [...[1, 2, 3, 4, 5, 6].map((n) => [n, 0, 'r']), [7, 0, 'g'], [8, 0, 'g'], [9, 0, 'b'], [10, 0, 'b']]
      : [[1, 0, 'r'], [2, 0.3, 'g'], [3, 0.6, 'r'], [4, 2.5, 'r'], [5, 5, 'g']];
    const col = { r: C.red, g: C.green, b: C.blue };
    const queues = p === 'fcfs' ? [['all', 'Queue (FIFO)']]
      : p === 'prio' ? [['r', 'High priority queue'], ['g', 'Low priority queue']]
        : ['r', 'g', 'b'].map((c, i) => [c, `Class ${i + 1} queue${p === 'wfq' ? `（w = ${[3, 1, 1][i]}）` : ''}`]);
    const qy = { 1: [105], 2: [60, 150], 3: [45, 105, 165] }[queues.length];
    const qi = (c) => (p === 'fcfs' ? 0 : queues.findIndex((q) => q[0] === c));
    /* 佇列右端是隊首 */
    const slot = (i, j) => [458 - j * 38, qy[i]];
    const link = [590, 105], cls = [178, 105];
    const tx = (t) => 100 + t * 62;

    const pkt = ([x, y], n, c) => R(x - 17, y - 14, 34, 28, n, { fill: col[c], color: '#fff' });
    const waiting = queues.map(() => []);
    const done = [];
    const steps = [];
    const snap = (note, { move = [], sending, on, hide = [] } = {}) => {
      let extra = '';
      if (p === 'fcfs') extra += arrow(40, 105, 246, 105) + T(90, 93, 'arrivals');
      else {
        extra += arrow(30, 105, 118, 105) + T(70, 93, 'arrivals');
        extra += `<polygon points="120,65 120,145 ${cls[0]},105" class="shape" style="stroke:var(--ink2)"/>` + T(146, 166, 'Classifier', { bold: true });
        extra += qy.map((y) => arrow(cls[0], 105, 246, y)).join('');
      }
      queues.forEach(([, name], i) => {
        extra += R(250, qy[i] - 19, 232, 38, '', { fill: 'none', stroke: on === i ? C.amber : 'var(--line)', sw: on === i ? 3 : 1.2 });
        extra += T(366, qy[i] - 24, name, { cls: 'sub' }) + arrow(482, qy[i], 558, 105);
        extra += waiting[i].map((x, j) => (hide.includes(x[0]) ? '' : pkt(slot(i, j), x[0], x[2]))).join('');
      });
      extra += `<circle cx="${link[0]}" cy="${link[1]}" r="30" class="shape" style="stroke:var(--ink2)"/>` + T(link[0], 152, 'Link', { bold: true });
      extra += arrow(622, 105, 730, 105) + T(678, 93, 'departures');
      if (sending) extra += pkt(link, sending[0], sending[2]);

      extra += T(45, 222, '到達');
      if (multi) extra += T(tx(0), 222, 't = 0 時 1～10 號全部到達', { anchor: 'start' });
      else extra += A.map(([n, at, c]) => T(tx(at) + 6, 222, n, { color: col[c], bold: true })).join('');
      extra += T(45, 260, '傳送') + done.map((x) => R(tx(x.start), 240, 60, 30, x.n, { fill: col[x.c], color: '#fff' })).join('') + L(100, 282, 724, 282);
      for (let t = 0; t <= 10; t++) extra += T(tx(t), 300, t, { cls: 'sub' });
      steps.push({ note, extra, move, dur: 1400, hold: 1100 });
    };

    const pend = [...A];
    const arrive = (until, during) => {
      const fresh = pend.filter((x) => x[1] <= until);
      if (!fresh.length) return;
      const move = fresh.map((x, k) => {
        pend.splice(pend.indexOf(x), 1);
        const i = qi(x[2]);
        waiting[i].push(x);
        const path = p === 'fcfs' ? [[40, 105], slot(i, waiting[i].length - 1)] : [[30, 105], cls, slot(i, waiting[i].length - 1)];
        return { path, label: x[0], color: col[x[2]], delay: multi ? k * 0.06 : k * 0.25, end: multi ? 0.46 + k * 0.06 : 0.75 + k * 0.25 };
      });
      const who = multi ? '1～10 號封包' : `${fresh.map((x) => x[0]).join('、')} 號封包`;
      const where = p === 'fcfs' ? '到達，依到達順序排進同一個佇列。'
        : p === 'prio' ? `到達，<b>Classifier</b> 依類別分流：${fresh.map((x) => `${x[0]} 號 → ${x[2] === 'r' ? 'High' : 'Low'} priority queue`).join('，')}。`
          : '到達，<b>Classifier</b> 依類別分到三個佇列。';
      snap(`${during ? `<b>${during[0]}</b> 號還在傳送時，` : ''}${who}${where}`, { move, sending: during, hide: fresh.map((x) => x[0]) });
    };

    const rule = {
      fcfs: '<b>FCFS</b>：依到達順序送出 (FIFO)。',
      prio: '<b>Priority</b>：High priority queue 有封包就先送，空了才送 Low；同一類內 FCFS。<b>不插斷</b>正在傳送的封包。',
      rr: '<b>Round Robin</b>：輪流掃描各類別佇列，每次各送一個完整封包。',
      wfq: '<b>WFQ</b>：每一輪類別 i 分到 w<sub>i</sub> / Σw<sub>j</sub> 的服務量（這裡 3/5、1/5、1/5），保證各類的<b>最低頻寬</b>。',
    }[p];
    /* WFQ 每一步都附上權重與策略的說明 */
    const weightNote = p === 'wfq' ? '<br>三個 class queue 的<b>權重不同</b> (3:1:1)，所以每一輪送 <b>3 個 Class 1</b>，才送 <b>1 個 Class 2</b>、<b>1 個 Class 3</b>。<br><b>策略</b>：可依需求設定不同的權重，越重要的類別給越大的權重，分到越多頻寬。' : '';
    snap(rule + weightNote);
    let now = 0, turn = 0, left = p === 'wfq' ? 3 : 1;
    while (pend.length || waiting.some((q) => q.length)) {
      arrive(now);
      if (!waiting.some((q) => q.length)) { now++; continue; }
      let i = 0;
      if (p === 'prio') i = waiting[0].length ? 0 : 1;
      if (multi) {
        while (!left || !waiting[turn].length) { turn = (turn + 1) % 3; left = p === 'wfq' ? [3, 1, 1][turn] : 1; }
        i = turn;
        left--;
      }
      const from = slot(i, 0);
      const x = waiting[i].shift();
      done.push({ n: x[0], c: x[2], start: now });
      const reason = p === 'fcfs' ? '它最早到達' : p === 'prio' ? (i === 0 ? 'High priority queue 有封包' : 'High priority queue 是空的，才輪到 Low') : `輪到 Class ${i + 1}`;
      snap(`t = ${now}～${now + 1}：${reason}，送出 <b>${x[0]}</b> 號。${weightNote}`, { move: [{ path: [from, link], label: x[0], color: col[x[2]] }], on: i });
      arrive(now + 0.99, x);
      now++;
    }
    steps.at(-1).note += `<br>最終傳送順序：<b>${done.map((x) => x.n).join(' → ')}</b>`;
    return { nodes: [], links: [], steps };
  },
};

/* 9 IPv4 標頭（可點擊） */
const FIELDS = [
  ['版本 ver', 0, 0, 4, 'IP 版本號（IPv4 = 4）。'],
  ['長度 head len', 0, 4, 4, '標頭長度。沒有 options 時為 20 bytes。'],
  ['服務類型 ToS', 0, 8, 8, '區分服務 diffserv (bit 0~5) 與 ECN 壅塞通知 (bit 6~7)。'],
  ['總長度 length', 0, 16, 16, '整個 datagram 的 bytes 數，上限 64K，實務多 ≤ 1500。'],
  ['識別碼 identifier', 1, 0, 16, '分段後重組時，辨認哪些分段屬於同一個 datagram。'],
  ['旗標 flgs', 1, 16, 3, '分段控制旗標。'],
  ['分段位移 fragment offset', 1, 19, 13, '此分段在原 datagram 中的位置。'],
  ['TTL (time to live)', 2, 0, 8, '還能經過幾台路由器，<b>每台路由器減 1</b>，到 0 就丟棄（避免永遠繞圈）。'],
  ['上層協定 upper layer', 2, 8, 8, '資料要交給誰，例如 TCP 或 UDP。'],
  ['標頭檢查碼 checksum', 2, 16, 16, '檢查 IP 標頭有沒有錯。TTL 每站改變，所以每台路由器都要重算。'],
  ['來源位址 source IP (32 bits)', 3, 0, 32, '送端的 32-bit 位址。'],
  ['目的位址 destination IP (32 bits)', 4, 0, 32, '路由器就是拿這欄查轉送表。'],
  ['選項 options（可有可無）', 5, 0, 32, '例如時間戳記、記錄路由。'],
  ['資料 payload（通常是 TCP/UDP segment）', 6, 0, 32, '開銷：20 bytes TCP + 20 bytes IP = <b>40 bytes</b>，再加應用層開銷。'],
];
const header = {
  h: 300,
  state: () => ({ f: 7 }),
  click(v, k) { v.f = +k; },
  build({ f }) {
    let extra = T(380, 16, '← 32 bits →（點任一欄位看說明）', { bold: true });
    extra += FIELDS.map(([n, row, s, w], k) => R(60 + s * 20, 28 + row * 38, w * 20, 36, n, { key: k, fill: k === f ? 'var(--exam)' : undefined, sw: k === f ? 3 : 1, stroke: k === f ? C.amber : undefined, size: w < 5 ? 10 : 12 })).join('');
    return { nodes: [], links: [], steps: [{ note: `<b>${FIELDS[f][0]}</b>：${FIELDS[f][4]}`, extra }] };
  },
};

/* 9.2 IPv6 標頭（可點擊，投影片 4-69） */
/* [名稱, y, 起始 bit, 寬度 bit, 高度, 說明] */
const FIELDS6 = [
  ['版本 ver', 28, 0, 4, 36, 'IP 版本號 (version)，IPv6 = 6。'],
  ['優先權 priority', 28, 4, 8, 36, '標示同一個 flow 內 datagram 的<b>優先權</b>。'],
  ['流標籤 flow label', 28, 12, 20, 36, '辨認屬於同一個 <b>flow</b> 的 datagram（「flow」的定義並沒有很明確）。'],
  ['資料長度 payload len', 66, 0, 16, 36, '標頭後面的資料 (payload) 有幾個 bytes。'],
  ['下一標頭 next hdr', 66, 16, 8, 36, '指出後面接的是哪一種標頭，例如 TCP、UDP；options 也改由它指向。'],
  ['跳數限制 hop limit', 66, 24, 8, 36, '作用同 IPv4 的 TTL：每台路由器減 1，到 0 就丟棄。'],
  ['來源位址 source address (128 bits)', 104, 0, 32, 74, '送端的 128-bit IPv6 位址。'],
  ['目的位址 destination address (128 bits)', 180, 0, 32, 74, '收端的 128-bit IPv6 位址。'],
  ['資料 payload', 256, 0, 32, 36, '上層交下來的資料，例如 TCP/UDP segment。'],
];
const header6 = {
  h: 300,
  state: () => ({ f: 2 }),
  click(v, k) { v.f = +k; },
  build({ f }) {
    let extra = T(380, 16, '← 32 bits →（點任一欄位看說明）', { bold: true });
    extra += FIELDS6.map(([n, y, s, w, h], k) => R(60 + s * 20, y, w * 20, h, n, { key: k, fill: k === f ? 'var(--exam)' : undefined, sw: k === f ? 3 : 1, stroke: k === f ? C.amber : undefined, size: w < 5 ? 10 : 12 })).join('');
    return { nodes: [], links: [], steps: [{ note: `<b>${FIELDS6[f][0]}</b>：${FIELDS6[f][5]}`, extra }] };
  },
};

/* 9.1 TTL 防止死循環 */
const ttl = {
  h: 290,
  controls: [{ key: 'mode', label: 'TTL 機制', type: 'select', options: [['on', '有 TTL'], ['off', '沒有 TTL']] }],
  build({ mode }) {
    const on = mode === 'on';
    const nodes = [H('S', 70, 220), Rt('R1', 250, 220, { sub: '下一跳：R2' }), Rt('R2', 390, 80, { sub: '下一跳：R3', subTop: true }), Rt('R3', 530, 220, { sub: '下一跳：R1' }), H('D', 680, 80)];
    const ls = links([['S', 'R1'], ['R1', 'R2'], ['R2', 'R3'], ['R3', 'R1'], ['R2', 'D']]);
    const down = ['R2-D'];
    const label = (t) => (on ? `TTL=${t}` : '封包');
    const steps = [
      { note: '往 D 的鏈路 (link) 斷線，三台路由器的轉送表暫時不一致，形成 <b>routing loop</b>：R1 → R2 → R3 → R1。', down },
      { note: on ? 'S 送出封包，TTL = 6（示範用的小數字）。' : 'S 送出封包；假設標頭沒有 TTL 欄位。', down, move: [{ path: ['S', 'R1'], label: label(6) }] },
    ];
    const ring = ['R1', 'R2', 'R3'];
    for (let k = 0; k < (on ? 5 : 9); k++) {
      const a = ring[k % 3], b = ring[(k + 1) % 3];
      steps.push({
        note: on ? `<b>${a}</b>：TTL ${6 - k} − 1 = <b>${5 - k}</b>，還大於 0 → 轉送給 ${b}。` : `<b>${a}</b> 查表 → 轉送給 ${b}。已經轉送 <b>${k + 1}</b> 次。`,
        down, hl: [a, `${a}-${b}`], move: [{ path: [a, b], label: label(5 - k) }],
      });
    }
    steps.push(on
      ? { note: '<b>R3</b>：TTL 1 − 1 = <b>0</b> → <b>丟棄封包</b>，迴圈到此結束。<br>每台路由器都把 TTL 減 1，所以封包最多只能被轉送有限次。', down, hl: ['R3'], extra: T(530, 182, '✕ TTL = 0，丟棄', { color: C.red, bold: true }) }
      : { note: '沒有任何條件能讓封包停下來 → <b>永遠繞圈</b>，持續浪費頻寬與路由器的處理能力，繞圈的封包還會越積越多。', down, extra: T(390, 170, '∞ 無限循環', { color: C.red, bold: true, size: 18 }) });
    return { nodes, links: ls, steps };
  },
};

/* 10 子網路 */
const subnet = {
  h: 316,
  build() {
    const nodes = [
      H('a', 130, 40, { label: '223.1.1.1' }), H('b', 70, 120, { label: '223.1.1.2' }), H('c', 130, 200, { label: '223.1.1.3' }),
      H('d', 630, 40, { label: '223.1.2.1' }), H('e', 690, 140, { label: '223.1.2.2' }), H('f', 318, 250, { label: '223.1.3.1' }), H('g', 442, 250, { label: '223.1.3.2' }),
      { id: 's1', type: 'dot', x: 250, y: 120, label: '' }, { id: 's2', type: 'dot', x: 520, y: 120, label: '' }, { id: 's3', type: 'dot', x: 380, y: 195, label: '' }, Rt('R', 380, 120),
    ];
    const ls = links([['a', 's1'], ['b', 's1'], ['c', 's1'], ['d', 's2'], ['e', 's2'], ['f', 's3'], ['g', 's3']]);
    /* at：拆開標籤的位置，避開介面位址與路由器名稱 */
    ls.push(...links([['s1', 'R'], ['s2', 'R']], { at: 0.3 }), ...links([['s3', 'R']], { at: 0.15 }));
    const ifl = T(322, 108, '.1.4', { bold: true }) + T(446, 108, '.2.9', { bold: true }) + T(415, 170, '.3.27', { bold: true });
    const area = (x, y, w, h, label, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" style="fill:${color}"/>${T(x + w / 2, y + h - 8, label, { bold: true })}`;
    const areas = area(20, 5, 250, 262, '子網路 subnet 223.1.1.0/24', '#2f6fed33') + area(432, 5, 310, 180, '子網路 subnet 223.1.2.0/24', '#1d9a6c33') + area(272, 172, 216, 141, '子網路 subnet 223.1.3.0/24', '#c98a0a33');
    const cut = ['s1-R', 's2-R', 's3-R'];
    return { nodes, links: ls, steps: [
      { note: 'IP 位址是給<b>介面 interface</b>（主機/路由器與鏈路的接點），不是給整台機器。這台路由器有 3 個介面。', extra: ifl, hl: ['R'] },
      { note: '<b>找子網路的方法</b>：把每個介面從主機/路由器「拆下來」，剩下一個個孤立的「島」…', extra: ifl, down: cut, downLabel: '✂ 拆開' },
      { note: '…每個島就是一個<b>子網路</b>：裡面的裝置<b>不經路由器</b>就能互相到達。這裡有 3 個。/24 表示高 24 bits 是子網路部分。', extra: areas + ifl, down: cut, downLabel: '✂' },
      { note: '同子網路內直接送到；不同子網路一定要經過路由器。', extra: ifl, move: [{ path: ['a', 's1', 'c'], label: '同子網路', color: C.green }, { path: ['b', 's1', 'R', 's2', 'e'], label: '跨子網路', color: C.red }] },
    ] };
  },
};

const cidr = {
  h: 190,
  controls: [{ key: 'ip', label: 'IP 位址', type: 'text', value: '200.23.16.10' }, { key: 'x', label: '/x', type: 'range', min: 1, max: 30, value: 23 }],
  build({ ip, x }) {
    const ok = isIp(ip), addr = ok ? ip : '200.23.16.10';
    const n = ip2n(addr), size = 2 ** (32 - x), net = Math.floor(n / size) * size;
    let extra = '';
    [...bin(n, 32)].forEach((ch, k) => { extra += R(20 + k * 22 + Math.floor(k / 8) * 6, 40, 21, 34, ch, { fill: k < x ? C.blue : C.green, color: '#fff', rx: 2 }); });
    addr.split('.').forEach((o, k) => { extra += T(108 + k * 182, 96, o, { bold: true }); });
    extra += T(200, 25, `■ 子網路部分 subnet part (${x} bits)`, { color: C.blue, bold: true }) + T(560, 25, `■ 主機部分 host part (${32 - x} bits)`, { color: C.green, bold: true });
    extra += T(380, 135, `網路位址：${n2ip(net)}/${x}`, { size: 16, bold: true }) + T(380, 165, `範圍 ${n2ip(net)} ～ ${n2ip(net + size - 1)}（共 ${size.toLocaleString()} 個位址）`);
    return { nodes: [], links: [], steps: [{ note: `${ok ? '' : '（IP 格式不對，先用範例）'}子網路遮罩 = <b>${n2ip(2 ** 32 - size)}</b>。位址與遮罩做 AND = 網路位址。可分給主機的通常是 ${(size - 2).toLocaleString()} 個（扣掉主機部分全 0 與全 1）。`, extra }] };
  },
};

/* 11 DHCP */
const dhcp = {
  h: 260,
  controls: [{ key: 'm', label: '情境', type: 'select', options: [['new', '第一次加入網路（4 步）'], ['re', '沿用上次的位址（2 步）']] }],
  build({ m }) {
    const nodes = [{ id: 'S', type: 'server', x: 90, y: 80, label: 'DHCP server', sub: '223.1.2.5' }, { id: 'sw', type: 'switch', x: 380, y: 80, label: '子網路' }, H('C', 670, 80, { label: '新來的筆電', sub: 'IP: 尚無' }), H('O', 380, 200, { label: '其他主機' })];
    const bc = (from, to, label, color) => [{ path: [from, 'sw', to], label, color }, { path: [from, 'sw', 'O'], label, color }];
    const d = { note: '① <b>DHCP Discover</b>（廣播）：「這裡有 DHCP 伺服器嗎？」client 還沒有 IP，所以來源是 0.0.0.0。', move: bc('C', 'S', 'Discover', C.blue) };
    const o = { note: '② <b>DHCP Offer</b>（廣播）：「我是伺服器，這個 IP 給你用。」', move: bc('S', 'C', 'Offer', C.green) };
    const q = { note: '③ <b>DHCP Request</b>（廣播）：「好，我要用這個位址。」廣播也讓其他 DHCP 伺服器知道自己沒被選上。', move: bc('C', 'S', 'Request', C.blue) };
    const a = { note: '④ <b>DHCP ACK</b>：「確認，給你了。」同時告知<b>第一跳路由器、DNS 伺服器名稱與 IP、網路遮罩</b>。', move: bc('S', 'C', 'ACK', C.green) };
    const done = { note: '完成！DHCP 訊息是 <b>DHCP → UDP → IP → Ethernet</b> 層層封裝。位址是租用的，可續租、可回收再利用 (plug-and-play)。', sub: { C: 'IP: 223.1.2.4' }, hl: ['C'] };
    return { nodes, links: links([['S', 'sw'], ['sw', 'C'], ['sw', 'O']]), steps: m === 're' ? [{ note: 'client 記得以前分到的位址，可跳過 Discover / Offer（RFC 2131）。' }, q, a, done] : [d, o, q, a, done] };
  },
};

/* 12 路由聚合 */
const aggregate = {
  h: 340,
  controls: [{ key: 'm', label: '情境', type: 'select', options: [['0', '路由聚合'], ['1', '組織 1 換 ISP（更特定路由）']] }],
  build({ m }) {
    const moved = m === '1';
    const orgs = [0, 1, 2, 7].map((k, j) => ({ id: `o${k}`, type: 'box', x: 95, y: 40 + j * 62, w: 180, label: `組織${k} 200.23.${16 + 2 * k}.0/23` }));
    if (moved) orgs[1].y = 310;
    const nodes = [...orgs, Rt('F', 380, 110, { label: 'Fly-By-Night-ISP' }), Rt('U', 380, 280, { label: 'ISPs-R-Us' }), { id: 'I', type: 'box', x: 680, y: 195, w: 110, h: 70, label: 'Internet' }];
    const ls = links([['o0', 'F'], ['o2', 'F'], ['o7', 'F'], ['o1', moved ? 'U' : 'F'], ['F', 'I'], ['U', 'I']]);
    const adv = (hl) => table('Internet 端看到的路由', ['前綴', '下一站'], [['200.23.16.0/20', 'Fly-By-Night-ISP'], ['199.31.0.0/16', 'ISPs-R-Us'], ...(moved ? [['200.23.18.0/23', 'ISPs-R-Us']] : [])], hl);
    /* 兩個 ISP 向 Internet 公告的內容（投影片 4-58、4-59 的對話框） */
    const say = tag(565, 62, 'Fly-By-Night-ISP：\n"Send me anything with addresses\nbeginning 200.23.16.0/20"', { color: C.purple, to: [455, 120] })
      + tag(585, 299, `ISPs-R-Us：\n"Send me anything with addresses\nbeginning 199.31.0.0/16${moved ? '\nor 200.23.18.0/23' : ''}"`, { color: C.purple, to: [440, 278] });
    return { nodes, links: ls, steps: [
      { note: moved ? 'ISPs-R-Us 除了 199.31.0.0/16，<b>多公告一條更特定的 200.23.18.0/23</b>。Fly-By-Night 的公告不必改。' : 'Fly-By-Night 只要公告一條「200.23.16.0/20 開頭的都給我」，不用列出 8 個 /23。這就是<b>路由聚合</b>。', move: [{ path: ['F', [590, 170]], label: '公告', color: C.purple }, { path: ['U', [590, 220]], label: '公告', color: C.purple }], extra: say, tables: [adv([])] },
      { note: moved ? '目的 200.23.18.5 同時符合 /20 和 /23 → <b>最長前綴匹配</b>選 /23 → 送往 ISPs-R-Us。' : '目的 200.23.18.5 符合 /20 → 先送到 ISP，ISP 內部再分給組織 1。', move: [{ path: ['I', moved ? 'U' : 'F', 'o1'], label: '→200.23.18.5' }], extra: say, tables: [adv([moved ? 2 : 0])] },
    ] };
  },
};

/* 13 NAT */
const nat = {
  h: 370,
  controls: [{ key: 'who', label: '哪台內部主機上網', type: 'select', options: [['1', '10.0.0.1'], ['2', '10.0.0.2'], ['3', '10.0.0.3']] }],
  build({ who }) {
    const h = `h${who}`;
    const nodes = [{ id: 'S', type: 'server', x: 70, y: 150, label: 'Web 伺服器', sub: '128.119.40.186:80' }, Rt('N', 370, 150, { label: 'NAT 路由器', sub: 'WAN 138.76.29.7\nLAN 10.0.0.4' }), H('h1', 660, 40, { label: '10.0.0.1' }), H('h2', 660, 140, { label: '10.0.0.2' }), H('h3', 660, 240, { label: '10.0.0.3' })];
    const lan = `10.0.0.${who}, 3345`, wan = `138.76.29.7, ${5000 + +who}`, srv = '128.119.40.186, 80';
    const t = (on) => table('NAT 轉換表 (translation table)', ['WAN 端', 'LAN 端'], on ? [[wan, lan]] : [['（空）', '']], on ? [0] : []);
    const pkt = (s, d) => table('封包標頭', ['欄位', '值'], [['來源 S', s], ['目的 D', d]]);
    /* 虛線：封包上的 (IP, port) 指的是圖上哪一台 */
    const hy = 40 + (+who - 1) * 100;
    const AT_DEV = { [lan]: [632, hy + 12], [wan]: [370, 215], [srv]: [70, 212] };
    const head = (sv, dv) => [['來源', sv, 260, C.blue], ['目的', dv, 500, C.purple]].map(([k, v, x, color]) =>
      arrow(x, 325, AT_DEV[v][0], AT_DEV[v][1], { color, dash: true }) + R(x - 108, 325, 216, 32, `${k} ${v}`, { fill: color, color: '#fff' })).join('');
    return { nodes, links: links([['S', 'N'], ['N', 'h1'], ['N', 'h2'], ['N', 'h3']]), steps: [
      { note: `① 主機 10.0.0.${who} 用<b>私有位址</b>送出封包。`, move: [{ path: [h, 'N'], label: lan }], extra: head(lan, srv), tables: [pkt(lan, srv), t(false)] },
      { note: '② NAT 把<b>來源 (IP, port)</b> 換成 (138.76.29.7, 新 port)，並<b>記在轉換表</b>。', hl: ['N'], tables: [pkt(`<s>${lan}</s> → <b>${wan}</b>`, srv), t(true)], extra: head(wan, srv) },
      { note: '對外看起來整個家用網路只有<b>一個 IP</b>。', move: [{ path: ['N', 'S'], label: wan, color: C.green }], extra: head(wan, srv), tables: [pkt(wan, srv), t(true)] },
      { note: '③ 伺服器回覆到它看到的位址 138.76.29.7。', move: [{ path: ['S', 'N'], label: '→' + wan, color: C.green }], extra: head(srv, wan), tables: [pkt(srv, wan), t(true)] },
      { note: '④ NAT 查表，把<b>目的 (IP, port)</b> 換回內部位址再轉給主機。', move: [{ path: ['N', h], label: '→' + lan }], tables: [pkt(srv, `<s>${wan}</s> → <b>${lan}</b>`), t(true)], extra: head(srv, lan) },
      { note: '外部主機<b>主動</b>連進來呢？表裡沒有對應 → 無法決定轉給哪台內部主機 → 丟棄。這就是 <b>NAT traversal</b> 問題（也順帶有一點安全性）。', move: [{ path: ['S', 'N'], label: '陌生連線', color: C.red, drop: true }], tables: [t(true)] },
    ] };
  },
};

/* 14 IPv6 tunneling */
const tunnel = {
  h: 270,
  build() {
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    const nodes = names.map((n, k) => Rt(n, 60 + k * 128, 70, { sub: k === 2 || k === 3 ? '只懂 IPv4' : k === 1 || k === 4 ? 'IPv6/v4' : 'IPv6', color: k === 2 || k === 3 ? C.red : C.blue }));
    const v6 = (x, y) => R(x, y, 200, 76, '', { fill: C.blue, opacity: 0.18 }) + T(x + 100, y + 18, 'IPv6 datagram', { bold: true }) + T(x + 100, y + 40, 'Flow: X　Src: A　Dest: F') + T(x + 100, y + 62, 'data');
    const v4 = R(210, 150, 325, 92, '', { fill: C.red, opacity: 0.18 }) + T(265, 180, 'IPv4 標頭', { bold: true }) + T(265, 200, 'Src: B') + T(265, 220, 'Dest: E') + v6(325, 158);
    const s = (a, b, note, enc) => ({ note, extra: enc ? v4 : v6(280, 158), move: [{ path: [a, b], label: enc ? 'v4[v6]' : 'v6', color: enc ? C.red : C.blue }] });
    return { nodes, links: chain(names), steps: [
      s('A', 'B', '① A→B：一般的 IPv6 datagram。', false),
      s('B', 'C', '② B 是隧道 (tunnel) 入口：把<b>整個 IPv6 datagram 當成 IPv4 的資料</b>（封包裡有封包），IPv4 來源 = B、目的 = E。', true),
      s('C', 'D', '③ 中間的 IPv4 路由器只看外層 IPv4 標頭，不知道裡面是 IPv6。', true),
      s('D', 'E', '④ 到達隧道出口 E。', true),
      s('E', 'F', '⑤ E 拆掉 IPv4 外殼，原本的 IPv6 datagram（Src A、Dest F）原封不動繼續走。', false),
    ] };
  },
};

/* 15 OpenFlow */
const HOSTS = { h1: '10.1.0.1', h2: '10.1.0.2', h3: '10.2.0.3', h4: '10.2.0.4', h5: '10.3.0.5', h6: '10.3.0.6' };
const openflow = {
  h: 360,
  controls: [
    { key: 'src', label: '來源', type: 'select', options: [['h5', 'h5 10.3.0.5'], ['h6', 'h6 10.3.0.6'], ['h1', 'h1 10.1.0.1']] },
    { key: 'dst', label: '目的', type: 'select', options: [['h4', 'h4 10.2.0.4'], ['h3', 'h3 10.2.0.3'], ['h2', 'h2 10.1.0.2']] },
    { key: 'fw', label: '防火牆規則', type: 'select', options: [['0', '關'], ['1', 's1 丟棄來源 10.3.0.5']] },
  ],
  build({ src, dst, fw }) {
    const nodes = [Rt('s3', 270, 80), Rt('s1', 270, 230), Rt('s2', 500, 230), { id: 'ctl', type: 'server', x: 500, y: 60, label: '控制器' },
      H('h5', 80, 45, { label: 'h5' }), H('h6', 100, 135, { label: 'h6' }), H('h1', 80, 230, { label: 'h1' }), H('h2', 190, 310, { label: 'h2' }), H('h3', 450, 310, { label: 'h3' }), H('h4', 690, 230, { label: 'h4' })];
    const ls = links([['s3', 's1'], ['s1', 's2'], ['s3', 's2'], ['h5', 's3'], ['h6', 's3'], ['h1', 's1'], ['h2', 's1'], ['h3', 's2'], ['h4', 's2']]);
    ls.push(...links([['ctl', 's1'], ['ctl', 's2'], ['ctl', 's3']], { dash: true }));
    const flows = {
      s3: [['IP Src=10.3.*.*, IP Dst=10.2.*.*', 'forward → s1']],
      s1: [...(fw === '1' ? [['IP Src=10.3.0.5（優先權高）', 'drop']] : []), ['來自 s3, Src=10.3.*.*, Dst=10.2.*.*', 'forward → s2']],
      s2: [['來自 s1, Dst=10.2.0.3', 'forward → h3'], ['來自 s1, Dst=10.2.0.4', 'forward → h4']],
    };
    const tb = (s, hl) => table(`${s} 流量表 (flow table)`, ['match', 'action'], flows[s], hl);
    const entry = src === 'h1' ? 's1' : 's3';
    const steps = [
      { note: '控制器把流量表裝進各交換器 (<b>match + action</b>)，組合出全網行為：「h5/h6 送往 h3/h4 的流量走 s3 → s1 → s2」（刻意不走 s3–s2 直連）。', move: ['s1', 's2', 's3'].map((s) => ({ path: ['ctl', s], label: '規則', color: C.purple })), tables: [tb('s3'), tb('s1'), tb('s2')] },
      { note: `${src} (${HOSTS[src]}) 送封包給 ${dst} (${HOSTS[dst]})。`, move: [{ path: [src, entry], label: `→${dst}` }] },
    ];
    if (src === 'h1' || !(dst === 'h3' || dst === 'h4')) {
      steps.push({ note: '這個封包<b>沒有任何規則相符</b> → 依設定封裝後交給控制器決定。', move: [{ path: [entry, 'ctl'], label: 'packet-in', color: C.amber }] });
    } else {
      steps.push({ note: 's3 比對到規則 → 轉送到 s1。', move: [{ path: ['s3', 's1'], label: `→${dst}` }], tables: [tb('s3', [0])], hl: ['s3'] });
      if (fw === '1' && src === 'h5') steps.push({ note: 's1 比對到<b>高優先權的 drop 規則</b>：同一個硬體，換規則就變成<b>防火牆</b>。', move: [{ path: ['s1', 's2'], label: '✕', color: C.red, end: 0.3, drop: true }], tables: [tb('s1', [0])], hl: ['s1'] });
      else steps.push(
        { note: 's1 依「進入埠 + 來源 + 目的」轉送給 s2（只看目的位址的傳統轉送做不到這件事）。', move: [{ path: ['s1', 's2'], label: `→${dst}` }], tables: [tb('s1', [fw === '1' ? 1 : 0])], hl: ['s1'] },
        { note: `s2 交給 ${dst}。`, move: [{ path: ['s2', dst], label: `→${dst}`, color: C.green }], tables: [tb('s2', [dst === 'h3' ? 0 : 1])], hl: ['s2'] },
      );
    }
    return { nodes, links: ls, steps };
  },
};

/* 16 端對端 */
const e2e = {
  h: 190,
  controls: [{ key: 'm', label: '可靠傳輸做在哪裡', type: 'select', options: [['edge', '網路邊緣（端對端，Internet 的選擇）'], ['net', '網路內部（逐跳）']] }],
  build({ m }) {
    const ids = ['送端', 'R1', 'R2', 'R3', '收端'];
    const nodes = ids.map((id, k) => (k % 4 ? Rt(id, 60 + k * 160, 80, { sub: m === 'net' ? '要緩衝/重傳' : '只轉送' }) : H(id, 60 + k * 160, 80, { sub: 'TCP' })));
    const lost = { note: 'R2→R3 之間封包遺失。', move: [{ path: ['送端', 'R1', 'R2'], label: '資料', end: 0.6 }, { path: ['R2', 'R3'], label: '資料', delay: 0.6, color: C.red, drop: true }] };
    const steps = m === 'edge'
      ? [lost, { note: '中間路由器不管。<b>只有兩端</b>發現沒收到 ACK，由送端重傳整段。網路核心簡單，智慧放在邊緣。', move: [{ path: ids, label: '重傳', color: C.amber }], hl: ['送端', '收端'] }, { note: '收端回 ACK。IP 只要負責「連通」，這就是沙漏的細腰 (thin waist)。', move: [{ path: [...ids].reverse(), label: 'ACK', color: C.green }] }]
      : [lost, { note: '由 R2 自己偵測並重傳給 R3：恢復快，但每台路由器都得緩衝和記狀態，網路變複雜；而且端點仍需做端對端檢查（中間設備也可能壞）。', move: [{ path: ['R2', 'R3'], label: '重傳', color: C.amber }], hl: ['R2'] }, { note: '每一跳各自確認，再往下送。', move: [{ path: ['R3', 'R2'], label: 'ACK', color: C.green }, { path: ['R3', '收端'], label: '資料' }] }];
    return { nodes, links: chain(ids), steps };
  },
};

export default { 'ch4-planes': planes, 'ch4-service': service, 'ch4-router': router, 'ch4-lpm': lpm, 'ch4-fabric': fabric, 'ch4-hol': hol, 'ch4-outq': outq, 'ch4-sched': sched, 'ch4-header': header, 'ch4-ttl': ttl, 'ch4-header6': header6, 'ch4-subnet': subnet, 'ch4-cidr': cidr, 'ch4-dhcp': dhcp, 'ch4-aggregate': aggregate, 'ch4-nat': nat, 'ch4-tunnel': tunnel, 'ch4-openflow': openflow, 'ch4-e2e': e2e };
