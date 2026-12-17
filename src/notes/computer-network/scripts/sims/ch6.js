import { C, T, R, L, table, rng } from '../engine.js';
import { tag, arrow } from './kit.js';

const H = (id, x, y, extra = {}) => ({ id, type: 'host', x, y, ...extra });
const Rt = (id, x, y, extra = {}) => ({ id, type: 'router', x, y, ...extra });
const Sw = (id, x, y, extra = {}) => ({ id, type: 'switch', x, y, ...extra });
const Sv = (id, x, y, extra = {}) => ({ id, type: 'server', x, y, ...extra });
const links = (pairs, extra = {}) => pairs.map(([a, b]) => ({ a, b, ...extra }));
const chain = (ids) => ids.slice(1).map((b, k) => ({ a: ids[k], b }));
/* 一排欄位方塊：parts = [[文字, 寬, 顏色]] */
const fields = (x, y, parts, h = 30) => parts.reduce((acc, [label, w, color]) => ({ x: acc.x + w, s: acc.s + R(acc.x, y, w, h, label, { fill: color, color: color ? '#fff' : undefined, rx: 2, size: 11 }) }), { x, s: '' }).s;

/* 1 逐鏈路封裝 */
const hops = {
  h: 240,
  build() {
    const nodes = [H('筆電', 60, 70), Sw('AP', 220, 70, { label: 'WiFi AP' }), Rt('R1', 400, 70), Rt('R2', 560, 70), H('伺服器', 700, 70)];
    const frame = (proto, color) => T(380, 150, `目前鏈路上的 frame（${proto}）`, { bold: true }) + fields(140, 165, [[`${proto} 標頭`, 130, color], ['IP 標頭', 90, C.gray], ['TCP + 資料', 200, C.gray], ['尾端', 60, color]]) + T(380, 220, 'datagram（灰色部分）一路不變；frame 標頭/尾端每一跳換新', { cls: 'sub' });
    const s = (path, proto, color, note) => ({ note, extra: frame(proto, color), move: [{ path, label: 'frame', color }] });
    return { nodes, links: chain(nodes.map((n) => n.id)), steps: [
      s(['筆電', 'AP'], 'WiFi 802.11', C.purple, '第 1 段是無線鏈路：datagram 裝在 <b>802.11 frame</b> 裡（旅行比喻：計程車到機場）。'),
      s(['AP', 'R1'], 'Ethernet', C.blue, 'AP 之後是有線：拆掉 802.11 外殼，換裝 <b>Ethernet frame</b>（換搭飛機）。'),
      s(['R1', 'R2'], 'PPP / 光纖', C.teal, '路由器間鏈路用別的鏈結協定。各協定提供的服務不同（例如有沒有可靠傳輸）。'),
      s(['R2', '伺服器'], 'Ethernet', C.blue, '最後一段。<b>鏈結層的責任：把 datagram 從一個節點送到實體相鄰的下一個節點</b>。'),
    ] };
  },
};

/* 各層的傳輸範圍 */
const layers = {
  h: 250,
  build() {
    const xs = [80, 290, 470, 680];
    const nodes = [H('來源主機', xs[0], 50), Rt('R1', xs[1], 50), Rt('R2', xs[2], 50), H('目的主機', xs[3], 50)];
    const span = (x1, x2, y, color) => arrow((x1 + x2) / 2, y, x1 + 3, y, { color, width: 2.4 }) + arrow((x1 + x2) / 2, y, x2 - 3, y, { color, width: 2.4 });
    const extra = xs.map((x) => L(x, 90, x, 232, { dash: true })).join('')
      + xs.slice(1).map((x, k) => span(xs[k], x, 130, C.amber) + T((xs[k] + x) / 2, 120, `link ${k + 1}`, { color: C.amber, bold: true })).join('')
      + T(380, 150, 'Link Layer：相鄰兩個節點', { bold: true })
      + span(xs[0], xs[3], 180, C.blue) + T(380, 173, 'Network Layer：Host ↔ Host', { bold: true, color: C.blue })
      + span(xs[0], xs[3], 225, C.green) + T(380, 218, 'Transport Layer：Process ↔ Process', { bold: true, color: C.green });
    return { nodes, links: chain(nodes.map((n) => n.id)), steps: [{ note: '同一趟傳輸中，<b>Link Layer 一次只負責一段</b>（這裡有 3 段）；Network 與 Transport 看的是頭尾兩端。', extra }] };
  },
};

/* Datagram → frame */
const framing = {
  h: 170,
  build() {
    const extra = T(380, 20, '網路層交下來的 datagram', { bold: true }) + fields(230, 30, [['IP datagram', 300, C.gray]])
      + arrow(380, 66, 380, 96, { color: C.amber, width: 2.4 }) + T(470, 86, '加上 header 與 trailer')
      + fields(130, 104, [['header', 100, C.blue], ['IP datagram', 300, C.gray], ['trailer', 100, C.blue]])
      + L(130, 140, 130, 148) + L(130, 148, 630, 148) + L(630, 148, 630, 140) + T(380, 164, 'frame', { bold: true });
    return { nodes: [], links: [], steps: [{ note: '<b>Datagram + header + trailer ⇒ frame</b>。header 放 MAC 位址等資訊，trailer 放錯誤偵測位元（如 CRC）。', extra }] };
  },
};

/* Ethernet 匯流排拓樸 */
const bus = {
  h: 200,
  build() {
    const xs = [110, 290, 470, 650];
    const nodes = ['A', 'B', 'C', 'D'].map((n, k) => H(n, xs[k], 40));
    const extra = L(40, 150, 720, 150, { width: 5, color: 'var(--ink2)' }) + xs.map((x) => L(x, 80, x, 150)).join('')
      + R(30, 142, 10, 16, '', { fill: C.gray }) + R(720, 142, 10, 16, '', { fill: C.gray }) + T(380, 180, '共用的一條線 (bus)', { cls: 'sub' });
    const run = (from, to) => [[xs[from], 80], [xs[from], 150], [xs[to], 150], [xs[to], 80]];
    return { nodes, links: [], steps: [
      { note: 'A 送出的訊號沿著匯流排傳開，<b>所有節點都收得到</b>。', extra, move: [1, 2, 3].map((k) => ({ path: run(0, k), label: 'A' })) },
      { note: 'A 和 D 同時傳送 → 訊號在線上相撞 (<b>collision</b>)。', extra: extra + tag(380, 115, '✕ collision', { color: C.red }), move: [{ path: [[xs[0], 80], [xs[0], 150], [355, 150]], label: 'A' }, { path: [[xs[3], 80], [xs[3], 150], [405, 150]], label: 'D', color: C.red }] },
    ] };
  },
};

/* Ethernet 交換式拓樸 */
const star = {
  h: 290,
  build() {
    const nodes = [H('A', 140, 50), H('B', 620, 50), H('C', 140, 210), H('D', 620, 210), Sw('S', 380, 130, { label: '交換器' })];
    return { nodes, links: links([['S', 'A'], ['S', 'B'], ['S', 'C'], ['S', 'D']]), steps: [
      { note: '每台主機有一條<b>專用鏈路</b>接到交換器。' },
      { note: 'A→B 與 C→D <b>同時傳送</b>，互不干擾，沒有 collision。', move: [{ path: ['A', 'S', 'B'], label: 'A→B' }, { path: ['C', 'S', 'D'], label: 'C→D', color: C.green }] },
    ] };
  },
};

/* 2 同位元（可點擊翻轉） */
const DATA2D = ['10101', '11110', '01110'].map((s) => s.split('').map(Number));
const withParity = () => {
  const rows = DATA2D.map((r) => [...r, r.reduce((a, b) => a ^ b)]);
  rows.push(rows[0].map((_, c) => rows.reduce((a, r) => a ^ r[c], 0)));
  return rows;
};
const parity = {
  h: 260,
  state: () => ({ flips: new Set() }),
  click(v, k) { v.flips.has(k) ? v.flips.delete(k) : v.flips.add(k); return 'keep'; },
  controls: [{ key: 'reset', label: '↺ 清除錯誤', type: 'button' }],
  build(v) {
    if (v.reset !== v.seen) { v.flips.clear(); v.seen = v.reset; }
    const g = withParity().map((r, i) => r.map((b, j) => (v.flips.has(`${i}-${j}`) ? 1 - b : b)));
    const badR = g.map((r, i) => (r.reduce((a, b) => a ^ b) ? i : -1)).filter((i) => i >= 0);
    const badC = g[0].map((_, j) => (g.reduce((a, r) => a ^ r[j], 0) ? j : -1)).filter((j) => j >= 0);
    let extra = T(330, 20, '點任一 bit 模擬傳輸錯誤', { bold: true });
    g.forEach((r, i) => r.forEach((b, j) => {
      const x = 180 + j * 46 + (j === 5 ? 12 : 0), y = 35 + i * 46 + (i === 3 ? 12 : 0);
      const flipped = v.flips.has(`${i}-${j}`);
      extra += R(x, y, 40, 40, b, { key: `${i}-${j}`, size: 16, fill: flipped ? C.red : i === 3 || j === 5 ? 'var(--exam)' : undefined, color: flipped ? '#fff' : undefined, stroke: badR.includes(i) || badC.includes(j) ? C.amber : undefined, sw: badR.includes(i) && badC.includes(j) ? 5 : badR.includes(i) || badC.includes(j) ? 2.5 : 1 });
    }));
    badR.forEach((i) => { extra += T(560, 60 + i * 46 + (i === 3 ? 12 : 0), '← 列同位錯', { color: C.red }); });
    badC.forEach((j) => { extra += T(200 + j * 46 + (j === 5 ? 12 : 0), 250, '↑錯', { color: C.red }); });
    const n = v.flips.size;
    const found = badR.length || badC.length;
    const note = !n ? '偶同位：每一列、每一欄的 1 的個數都是偶數。黃色是同位元（最右欄、最下列）。'
      : n === 1 && badR.length === 1 && badC.length === 1 ? `偵測到！第 ${badR[0] + 1} 列與第 ${badC[0] + 1} 欄的交叉點就是錯的 bit → <b>不用重傳就能更正</b>。`
        : found ? `偵測到錯誤（翻了 ${n} 個 bit），但無法唯一定位，只能偵測、不能正確更正。` : `翻了 ${n} 個 bit，但所有同位都還是偶數 → <b>偵測不到</b>！`;
    return { nodes: [], links: [], steps: [{ note, extra }] };
  },
};

/* 3 Internet checksum */
const checksum = {
  h: 200,
  controls: [{ key: 'a', label: '字組 1 (hex)', type: 'text', value: 'E666' }, { key: 'b', label: '字組 2 (hex)', type: 'text', value: 'D555' }],
  build({ a, b }) {
    const p = (s, d) => (/^[0-9a-f]{1,4}$/i.test(s.trim()) ? parseInt(s, 16) : d);
    const x = p(a, 0xe666), y = p(b, 0xd555), raw = x + y, wrap = (raw & 0xffff) + (raw >> 16), sum = ~wrap & 0xffff;
    const b16 = (n) => n.toString(2).padStart(16, '0').replace(/(....)/g, '$1 ').trim();
    const line = (yy, label, n, color) => T(170, yy, label, { anchor: 'end' }) + `<text x="190" y="${yy}" class="t" style="font-family:monospace;font-size:15px;${color ? `fill:${color};font-weight:700` : ''}">${b16(n)}</text>`;
    const lines = [line(30, '字組 1', x), line(55, '字組 2', y), line(95, raw > 0xffff ? '相加（進位 1）' : '相加', raw & 0xffff), line(125, '進位繞回加到最低位', wrap), line(165, '取 1 補數 = checksum', sum, C.blue), line(190, '接收端：總和 + checksum', (wrap + sum) & 0xffff, C.green)];
    const notes = ['把資料切成 <b>16-bit 整數</b>。', '做 <b>1 補數加法</b>。', raw > 0xffff ? '最高位進位要<b>繞回</b>加到最低位。' : '這次沒有進位。', '把結果<b>逐位反相</b>就是 checksum，放進標頭。', '接收端把資料和 checksum 全加起來，應得全 1；否則偵測到錯誤。全 1 <b>也不保證</b>沒錯。'];
    const shows = [2, 3, 4, 5, 6];
    return { nodes: [], links: [], steps: shows.map((n, k) => ({ note: notes[k], extra: lines.slice(0, n).join('') })) };
  },
};

/* 4 CRC 長除法 */
const crc = {
  h: 400,
  controls: [{ key: 'd', label: '資料 D', type: 'text', value: '101110' }, { key: 'g', label: '產生器 G', type: 'text', value: '1001' }],
  build({ d, g }) {
    const ok = /^[01]{2,14}$/.test(d) && /^1[01]{1,5}$/.test(g);
    const D = ok ? d : '101110', G = ok ? g : '1001', r = G.length - 1;
    const bits = (D + '0'.repeat(r)).split('').map(Number);
    const q = [], work = [...bits], rows = [];
    for (let i = 0; i < D.length; i++) {
      const bit = work[i];
      q.push(bit);
      const before = work.slice(i, i + G.length).join(''), sub = bit ? G : '0'.repeat(G.length);
      for (let j = 0; j < G.length; j++) work[i + j] ^= +sub[j];
      rows.push({ i, before, sub, after: work.slice(i + 1, i + G.length).join(''), bit });
    }
    const rem = work.slice(D.length).join('');
    const mono = (x, y, s, color) => [...s].map((c, k) => T(x + k * 16, y, c, { size: 15, color })).join('');
    const rh = Math.min(30, 300 / rows.length);
    const head = mono(200, 45, bits.join('')) + T(180, 45, ')', { size: 18 }) + mono(100, 45, G, C.blue) + L(186, 30, 200 + bits.length * 16, 30) + T(640, 30, `r = ${r}，資料後面補 ${r} 個 0`);
    const step = (n) => head + mono(200, 22, q.slice(0, n).join(''), C.purple) + rows.slice(0, n).map((w, k) => mono(200 + w.i * 16, 65 + k * rh, w.sub, C.gray) + T(620, 65 + k * rh, `${w.before} XOR ${w.sub} → ${w.after}`, { cls: 'sub' })).join('');
    const steps = [{ note: `${ok ? '' : '（格式不對，改用範例；G 須以 1 開頭）'}目標：找 r 位元的 R，使 &lt;D,R&gt; 能被 G 整除（mod 2 運算，不進位不借位 = XOR）。`, extra: step(0) }];
    rows.forEach((w, k) => steps.push({ note: `第 ${k + 1} 步：最左位元是 <b>${w.bit}</b> → 商填 ${w.bit}，減去（XOR）${w.sub}，再帶下一位。`, extra: step(k + 1), dur: 600, hold: 900 }));
    steps.push({ note: `餘數 <b>R = ${rem}</b>。實際傳送 &lt;D,R&gt; = <b>${D}${rem}</b>。接收端拿它除以 G：餘數不是 0 就代表有錯。`, extra: step(rows.length) + mono(200 + D.length * 16, 65 + rows.length * rh + 6, rem, C.red) + T(200 + D.length * 16 - 50, 65 + rows.length * rh + 6, 'R =', { color: C.red, bold: true }) });
    return { nodes: [], links: [], steps };
  },
};

/* 5 TDMA / FDMA */
const partition = {
  h: 300,
  controls: [{ key: 'm', label: '協定', type: 'select', options: [['t', 'TDMA 分時'], ['f', 'FDMA 分頻']] }],
  build({ m }) {
    const active = [1, 3, 4], col = [C.blue, C.gray, C.red, C.teal, C.gray, C.gray];
    const t = m === 't';
    const base = () => (t
      ? T(380, 20, '一個 frame = 6 個時槽', { bold: true }) + Array.from({ length: 12 }, (_, k) => { const s = (k % 6) + 1; return R(20 + k * 60, 60, 58, 50, active.includes(s) ? s : '閒置', { fill: active.includes(s) ? col[s - 1] : undefined, color: active.includes(s) ? '#fff' : undefined }) + T(49 + k * 60, 128, `槽${s}`, { cls: 'sub' }); }).join('') + L(380, 45, 380, 145, { dash: true })
      : Array.from({ length: 6 }, (_, k) => { const s = k + 1, on = active.includes(s); return T(70, 40 + k * 42, `頻帶 ${s}`) + R(120, 22 + k * 42, 600, 30, on ? `站 ${s} 持續傳送` : '閒置（浪費）', { fill: on ? col[k] : undefined, color: on ? '#fff' : undefined }); }).join(''));
    return { nodes: [], links: [], steps: [
      { note: `6 站的 LAN，只有 1、3、4 有封包。${t ? '<b>TDMA</b>：輪流使用整個頻寬，每站每輪固定一個時槽。' : '<b>FDMA</b>：頻譜切成 6 段，每站固定一段。'}`, extra: base() },
      { note: `沒資料的 2、5、6 ${t ? '時槽' : '頻帶'}<b>空著也不能給別人用</b>。高負載時公平有效率；低負載時浪費（只有 1 站在傳也只拿到 1/N 頻寬）。`, extra: base(), move: active.map((s, k) => ({ path: t ? [[49 + (s - 1) * 60, 200], [49 + (s - 1) * 60, 85]] : [[10, 37 + (s - 1) * 42], [740, 37 + (s - 1) * 42]], label: s, color: col[s - 1], delay: k * 0.2 })) },
    ] };
  },
};

/* 6 Slotted ALOHA */
const aloha = {
  h: 340,
  controls: [
    { key: 'N', label: '節點數 N', type: 'range', min: 2, max: 8, value: 3 },
    { key: 'p', label: '重傳/傳送機率 p', type: 'range', min: 0.05, max: 1, step: 0.05, value: 0.35 },
    { key: 'seed', label: '🎲 重跑', type: 'button' },
  ],
  build({ N, p, seed }) {
    N = +N; p = +p;
    const r = rng(seed * 7919 + 17), slots = 16;
    const sent = Array.from({ length: slots }, () => Array.from({ length: N }, (_, i) => i).filter(() => r() < p));
    const kind = (s) => (s.length === 1 ? 'S' : s.length ? 'C' : 'E');
    const eff = N * p * (1 - p) ** (N - 1);
    const rh = Math.min(30, 160 / N);
    const curve = () => {
      const X = (v) => 80 + v * 620, Y = (v) => 325 - v * 150;
      let pts = '';
      for (let k = 0; k <= 100; k++) { const x = k / 100; pts += `${X(x)},${Y(N * x * (1 - x) ** (N - 1))} `; }
      return L(80, 325, 700, 325) + L(80, 240, 80, 325) + `<polyline points="${pts}" style="fill:none;stroke:${C.blue};stroke-width:2"/><circle cx="${X(p)}" cy="${Y(eff)}" r="6" style="fill:${C.red}"/>` + T(390, 338, '傳送機率 p（0 → 1）', { cls: 'sub' }) + T(520, 260, `效率 Np(1−p)^(N−1) = ${(eff * 100).toFixed(1)}%`, { bold: true });
    };
    const draw = (upto) => {
      let s = curve();
      for (let i = 0; i < N; i++) s += T(40, 30 + i * rh, `節點 ${i + 1}`);
      for (let k = 0; k < slots; k++) {
        s += T(98 + k * 40, 16 + N * rh + 16, k < upto ? kind(sent[k]) : '·', { bold: true, color: k < upto ? { S: C.green, C: C.red, E: C.gray }[kind(sent[k])] : undefined });
        s += L(80 + k * 40, 16, 80 + k * 40, 16 + N * rh, { dash: true });
        if (k < upto) sent[k].forEach((i) => { s += R(83 + k * 40, 18 + i * rh, 34, rh - 4, i + 1, { fill: kind(sent[k]) === 'S' ? C.green : C.red, color: '#fff', size: 11 }); });
      }
      return s;
    };
    const steps = Array.from({ length: slots + 1 }, (_, k) => {
      const done = sent.slice(0, k), ok = done.filter((s) => s.length === 1).length;
      const cur = k ? sent[k - 1] : null;
      return { extra: draw(k), dur: 300, hold: 500, note: !k ? '時間切成等長時槽；有資料的節點在時槽開頭，以機率 p 傳送。（這裡假設每個節點一直有資料要送）' : `時槽 ${k}：${cur.length === 0 ? '<b>E 空閒</b>（沒人送）' : cur.length === 1 ? `<b>S 成功</b>（只有節點 ${cur[0] + 1}）` : `<b>C 碰撞</b>（節點 ${cur.map((i) => i + 1).join(', ')}）`}　目前成功率 ${ok}/${k} = ${((ok / k) * 100).toFixed(0)}%` };
    });
    return { nodes: [], links: [], steps };
  },
};

/* 7 Pure ALOHA */
const pure = {
  h: 200,
  controls: [{ key: 'o', label: '另一個 frame 的開始時間（相對 t0）', type: 'range', min: -2, max: 2, step: 0.1, value: -0.6 }],
  build({ o }) {
    o = +o;
    const X = (t) => 380 + t * 150, hit = Math.abs(o) < 1 - 1e-9;
    const extra = R(X(-1), 20, 300, 140, '', { fill: C.amber, opacity: 0.15 }) + T(X(0), 35, '脆弱期 vulnerable period = 2 個 frame 時間')
      + R(X(0), 55, 150, 34, '我的 frame', { fill: hit ? C.red : C.green, color: '#fff' })
      + R(X(o), 110, 150, 34, '別人的 frame', { fill: hit ? C.red : C.blue, color: '#fff' })
      + L(30, 170, 730, 170) + [[-1, 't0 − 1'], [0, 't0'], [1, 't0 + 1']].map(([t, s]) => L(X(t), 165, X(t), 175) + T(X(t), 190, s)).join('');
    return { nodes: [], links: [], steps: [{ note: `Pure ALOHA 不分時槽，有資料就<b>立刻送</b>。開始時間落在 (t0−1, t0+1) 的其他 frame 都會撞到。目前偏移 ${o} → ${hit ? '<b>碰撞</b>' : '<b>沒撞到</b>'}。效率上限只有 <b>18%</b>（slotted 的一半）。`, extra }] };
  },
};

/* 8 CSMA/CD */
const csma = {
  h: 330,
  controls: [{ key: 'gap', label: '兩節點距離（傳播延遲，相對 frame 傳送時間 %）', type: 'range', min: 10, max: 60, value: 35 }, { key: 'cd', label: '模式', type: 'select', options: [['1', 'CSMA/CD（偵測到就停）'], ['0', 'CSMA（不偵測）']] }],
  build({ gap, cd }) {
    const tp = +gap / 100, detect = cd === '1';
    const xB = 180, xD = 580, Y = (t) => 60 + t * 140;
    const t0 = 0, t1 = tp * 0.7; /* B 在 t0 送，D 在訊號到達前的 t1 送 */
    const endB = detect ? t1 + tp : 1;      /* B 在 t1+tp 聽到 D */
    const endD = detect ? tp : t1 + 1;      /* D 在 tp 聽到 B */
    const area = (from, to, start, end, color, upto) => {
      const e = Math.min(end, upto), s2 = Math.min(end + tp, upto);
      if (upto <= start) return '';
      const front = Math.min(1, (upto - start) / tp), tail = Math.max(0, Math.min(1, (upto - end) / tp));
      const at = (f) => from + (to - from) * f;
      const pts = [[from, Y(start)], [at(front), Y(start + front * tp)], ...(front === 1 ? [[to, Y(s2)]] : []), ...(tail > 0 ? [[at(tail), Y(end + tail * tp)]] : [[from, Y(e)]])];
      if (tail > 0) pts.push([from, Y(end)]);
      return `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" style="fill:${color};opacity:.45"/>`;
    };
    const draw = (upto) => ['A', 'B', 'C', 'D'].map((n, k) => { const x = [40, xB, 420, xD][k]; return R(x - 20, 8, 40, 26, n) + L(x, 36, x, 300, { dash: true }); }).join('')
      + T(680, 70, '時間 ↓') + area(xB, xD, t0, endB, C.amber, upto) + area(xD, xB, t1, endD, C.red, upto) + L(30, Y(upto), 730, Y(upto), { color: C.blue });
    const s = (t, note) => ({ extra: draw(Math.min(t, 1.65)), note, dur: 500 });
    const end = Math.max(endB, endD) + tp;
    return { nodes: [], links: [], steps: [
      s(0.001, '<b>CSMA</b>：傳送前先聽，閒置才送。B 聽到通道安靜，開始送（黃）。'),
      s(t1, `訊號傳播需要時間。此刻 B 的訊號<b>還沒傳到 D</b>，D 聽起來是閒置的 → D 也開始送（紅）。`),
      s(tp, detect ? 'B 的訊號到達 D。D <b>偵測到碰撞</b>，立刻中止並送 jam 訊號。' : 'B 的訊號到達 D，但沒有碰撞偵測，D 照樣把整個 frame 送完。'),
      s(t1 + tp, detect ? 'D 的訊號傳到 B，B 也偵測到碰撞並中止。浪費的時間大幅減少。' : '重疊區域 = 碰撞，雙方的 frame 全毀。'),
      s(end, detect ? '通道很快清空，雙方進入 <b>binary exponential backoff</b> 後重試。距離越遠（延遲越大），浪費越多。' : '整個 frame 時間都浪費了。這就是需要 CD 的原因。'),
    ] };
  },
};

/* 9 Backoff */
const backoff = {
  h: 190,
  controls: [{ key: 'm', label: '第 m 次碰撞', type: 'range', min: 1, max: 10, value: 1 }, { key: 'seed', label: '🎲 抽 K', type: 'button', jump: 'keep' }],
  build({ m, seed }) {
    const n = 2 ** +m, r = rng(seed * 131 + +m * 7 + 3);
    r(); r();
    const k1 = Math.floor(r() * n), k2 = Math.floor(r() * n);
    const w = Math.min(60, 700 / n), x = (k) => 30 + k * (700 / n);
    let extra = T(380, 20, `K 從 {0, 1, …, ${n - 1}} 隨機選（共 ${n} 種）`, { bold: true });
    for (let k = 0; k < Math.min(n, 128); k++) extra += R(x(k * Math.ceil(n / 128)), 60, Math.max(3, w - 2), 36, n <= 16 ? k : '', { fill: 'var(--node)' });
    extra += R(x(k1), 100, Math.max(6, w - 2), 24, 'A', { fill: C.blue, color: '#fff' }) + R(x(k2), 130, Math.max(6, w - 2), 24, 'B', { fill: C.red, color: '#fff' });
    return { nodes: [], links: [], steps: [{ note: `A 抽到 K=${k1}（等 ${k1 * 512} bit times），B 抽到 K=${k2}（等 ${k2 * 512} bit times）→ ${k1 === k2 ? '<b>又撞了</b>' : '<b>錯開了</b>'}。兩站再撞的機率 1/${n}：碰撞越多次，退避範圍越大。`, extra }] };
  },
};

/* 10 輪流 */
const turns = {
  h: 300,
  controls: [{ key: 'm', label: '方式', type: 'select', options: [['poll', 'Polling 輪詢'], ['token', 'Token passing 權杖傳遞']] }],
  build({ m }) {
    if (m === 'poll') {
      const nodes = [H('主控', 620, 150, { label: 'master' }), H('s1', 120, 50, { label: '從 1', sub: '有資料' }), H('s2', 120, 150, { label: '從 2', sub: '沒資料' }), H('s3', 120, 240, { label: '從 3', sub: '有資料' }), { id: 'bus', type: 'dot', x: 370, y: 150, label: '' }];
      const poll = (s) => ({ note: `master 邀請 ${s.slice(1)} 號傳送。`, move: [{ path: ['主控', 'bus', s], label: 'poll', color: C.green }] });
      const data = (s) => ({ note: `${s.slice(1)} 號送出資料。`, move: [{ path: [s, 'bus', '主控'], label: 'data' }] });
      return { nodes, links: links([['主控', 'bus'], ['s1', 'bus'], ['s2', 'bus'], ['s3', 'bus']]), steps: [poll('s1'), data('s1'), poll('s2'), { note: '2 號沒資料：這次 poll 白費了（<b>polling overhead</b>）。缺點還有延遲，以及 <b>master 是單點故障</b>。藍牙用此方式。' }, poll('s3'), data('s3')] };
    }
    const nodes = [H('n1', 380, 40, { label: '站 1' }), H('n2', 560, 140, { label: '站 2' }), H('n3', 380, 240, { label: '站 3' }), H('n4', 200, 140, { label: '站 4' })];
    const tk = (a, b, note) => ({ note, move: [{ path: [a, b], label: 'T', color: C.green }], hl: [b] });
    return { nodes, links: links([['n1', 'n2'], ['n2', 'n3'], ['n3', 'n4'], ['n4', 'n1']]), steps: [
      tk('n4', 'n1', '<b>token</b> 依序在站間傳遞，拿到 token 才能送。'),
      tk('n1', 'n2', '站 1 沒資料，直接交給站 2。'),
      { note: '站 2 持有 token → 送資料（沒有碰撞）。', move: [{ path: ['n2', 'n3', 'n4'], label: 'data' }], hl: ['n2'] },
      tk('n2', 'n3', '送完把 token 交給下一站。缺點：token 開銷、延遲、<b>token 遺失是單點故障</b>。'),
    ] };
  },
};

/* 11 Cable DOCSIS */
const cable = {
  h: 250,
  build() {
    const nodes = [Sv('CMTS', 90, 90, { label: 'CMTS 頭端' }), { id: 'split', type: 'dot', x: 380, y: 90, label: '' }, H('h1', 660, 40, { label: '住戶 1' }), H('h2', 660, 120, { label: '住戶 2' }), H('h3', 660, 200, { label: '住戶 3' })];
    const down = ['h1', 'h2', 'h3'].map((h) => ({ path: ['CMTS', 'split', h], label: '下行', color: C.blue }));
    return { nodes, links: links([['CMTS', 'split'], ['split', 'h1'], ['split', 'h2'], ['split', 'h3']]), steps: [
      { note: '<b>下行</b>：CMTS 一個人在多個 FDM 頻道上廣播（每頻道最高 1.6 Gbps）。', move: down },
      { note: '<b>MAP frame</b>（下行）告訴大家哪些上行 minislot 分給誰。', move: down.map((m) => ({ ...m, label: 'MAP', color: C.purple })) },
      { note: '<b>要時槽</b>：用<b>隨機存取</b>（競爭，碰撞就 binary backoff）。', move: [{ path: ['h1', 'split', 'CMTS'], label: 'req', color: C.amber }, { path: ['h3', 'split'], label: 'req', color: C.amber }] },
      { note: '<b>上行資料</b>：在分配到的時槽傳（<b>TDM</b>），上行頻道之間是 <b>FDM</b>。一套網路同時用了三類 MAC。', move: [{ path: ['h1', 'split', 'CMTS'], label: '槽1', color: C.green, end: 0.6 }, { path: ['h3', 'split', 'CMTS'], label: '槽2', color: C.teal, delay: 0.4 }] },
    ] };
  },
};

/* 12 ARP */
const NODES_ARP = { A: ['137.196.7.23', '71-65-F7-2B-08-53'], B: ['137.196.7.14', '58-23-D7-FA-20-B0'], C: ['137.196.7.78', '1A-2F-BB-76-09-AD'], D: ['137.196.7.88', '0C-C4-11-6F-E3-98'] };
const arp = {
  h: 320,
  controls: [{ key: 't', label: 'A 想送給', type: 'select', options: [['B', 'B'], ['C', 'C'], ['D', 'D']] }],
  build({ t }) {
    const pos = { A: [90, 150], B: [670, 150], C: [380, 45], D: [380, 255] };
    const nodes = Object.entries(NODES_ARP).map(([n, [ip, mac]]) => H(n, ...pos[n], { sub: `${ip}\n${mac}` }));
    nodes.push(Sw('sw', 380, 150, { label: 'LAN' }));
    const [ip, mac] = NODES_ARP[t];
    const tbl = (on) => table("A 的 ARP 表", ['IP', 'MAC', 'TTL'], on ? [[ip, mac, '20 分']] : [['（沒有）', '', '']], on ? [0] : []);
    const frame = (dst, src, body) => table('Ethernet frame 內容', ['欄位', '值'], [['目的 MAC', dst], ['來源 MAC', src], ['ARP 內容', body]]);
    return { nodes, links: links([['A', 'sw'], ['B', 'sw'], ['C', 'sw'], ['D', 'sw']]), steps: [
      { note: `A 知道 ${t} 的 <b>IP</b>，但 ARP 表裡<b>找不到</b>它的 <b>MAC</b>。`, extra: tag(220, 105, `ARP 表找不到 ${t}`), tables: [tbl(false)] },
      { note: '① A <b>廣播</b> ARP query（目的 MAC = <b>FF-FF-FF-FF-FF-FF</b>），LAN 上所有節點都收到。', extra: tag(220, 105, '找不到 → 廣播\n目的 MAC = FF-FF-FF-FF-FF-FF'), move: ['B', 'C', 'D'].map((n) => ({ path: ['A', 'sw', n], label: 'FF-FF…', color: C.amber })), tables: [frame('FF-FF-FF-FF-FF-FF', NODES_ARP.A[1], `誰是 ${ip}？`), tbl(false)] },
      { note: `② 只有 ${t} 的 IP 相符 → <b>單播</b> ARP reply 回給 A。其他人忽略。`, hl: [t], move: [{ path: [t, 'sw', 'A'], label: 'reply', color: C.green }], tables: [frame(NODES_ARP.A[1], mac, `${ip} 在 ${mac}`), tbl(false)] },
      { note: '③ A 把對應存進 ARP 表（有 TTL，通常 20 分鐘）。全自動、<b>plug-and-play</b>。', tables: [tbl(true)] },
      { note: '④ 之後直接用對方的 MAC 單播 datagram。', move: [{ path: ['A', 'sw', t], label: 'IP datagram' }], tables: [tbl(true)] },
    ] };
  },
};

/* 13 跨子網路 */
/* 介面卡片：[中心 x, 名稱, MAC, IP, 所屬裝置 x] */
const IFS = {
  a: [90, 'A 的介面', '74-29-9C-E8-FF-55', '111.111.111.111', 80],
  rl: [280, 'R 左介面', 'E6-E9-00-17-BB-4B', '111.111.111.110', 380],
  rr: [480, 'R 右介面', '1A-23-F9-CD-06-9B', '222.222.222.220', 380],
  b: [670, 'B 的介面', '49-BD-D2-C7-56-2A', '222.222.222.222', 680],
};
const cross = {
  h: 340,
  build() {
    const nodes = [H('A', 80, 50), Rt('R', 380, 50), H('B', 680, 50)];
    const cards = (src, dst) => Object.entries(IFS).map(([k, [x, name, mac, ip, dx]]) => {
      const color = k === src ? C.blue : k === dst ? C.purple : undefined;
      return L(dx, 88, x, 112) + R(x - 82, 112, 164, 62, '', { stroke: color, sw: color ? 3 : 1.2 })
        + T(x, 128, name, { cls: 'sub' }) + T(x, 146, mac, { bold: true, color }) + T(x, 164, ip, { cls: 'sub' });
    }).join('');
    const ips = [['IP src 111.111.111.111', 160, C.green], ['IP dst 222.222.222.222', 160, C.green]];
    /* 虛線：frame 上的 MAC 欄位 → 圖上對應的介面 */
    const lead = (from, k, color) => arrow(from, 250, IFS[k][0], 177, { color, width: 2, dash: true });
    const frame = (src, dst) => cards(src, dst) + lead(130, src, C.blue) + lead(310, dst, C.purple)
      + fields(40, 252, [[`src ${IFS[src][2]}`, 180, C.blue], [`dst ${IFS[dst][2]}`, 180, C.purple], ...ips])
      + T(130, 302, '來源 MAC（每一跳換）', { color: C.blue }) + T(310, 302, '目的 MAC（每一跳換）', { color: C.purple }) + T(560, 302, 'IP（全程不變）', { color: C.green });
    const f1 = frame('a', 'rl'), f2 = frame('rr', 'b');
    const dg = cards() + T(380, 242, '只剩 datagram（沒有 frame 外殼）', { bold: true }) + fields(220, 252, ips);
    return { nodes, links: chain(['A', 'R', 'B']), steps: [
      { note: 'A 要送給<b>另一個子網路</b>的 B。A 已知 B 的 IP、第一跳路由器 R 的 IP（DHCP 給的）與 MAC（ARP 查的）。', extra: dg },
      { note: '① A 做 datagram (A→B)，封進 frame，<b>目的 MAC = R 的左介面</b>（不是 B！）。', extra: f1, hl: ['A'] },
      { note: '② frame 由 A 送到 R。', extra: f1, move: [{ path: ['A', 'R'], label: 'frame' }] },
      { note: '③ R 拆掉 frame，把 datagram 交給 IP 層，查轉送表決定從右介面出去。', extra: dg, hl: ['R'] },
      { note: '④ R 重新封裝：<b>來源 MAC = R 右介面、目的 MAC = B</b>。IP 位址沒變。', extra: f2, hl: ['R'] },
      { note: '⑤ B 收到 frame，取出 datagram 往上交。', extra: f2, move: [{ path: ['R', 'B'], label: 'frame' }] },
    ] };
  },
};

/* 14 Ethernet frame */
const EF = [['preamble', 8, 110, '7 bytes 的 10101010 + 1 byte 的 10101011：讓收送兩端同步時脈。'], ['目的 MAC', 6, 100, '6 bytes。介面卡只收下目的位址是自己或廣播位址的 frame，其他丟掉。'], ['來源 MAC', 6, 100, '6 bytes。交換器靠它自我學習。'], ['type', 2, 60, '上層協定（多半是 IP，也可能是 ARP 等），收端用來解多工。'], ['data (payload)', '46–1500', 250, '承載 IP datagram。（46–1500 bytes 為補充知識）'], ['CRC', 4, 80, '收端做循環冗餘檢查；有錯<b>直接丟棄</b>，不回 ACK/NAK。']];
const ether = {
  h: 120,
  state: () => ({ f: 1 }),
  click(v, k) { v.f = +k; },
  build({ f }) {
    let x = 30;
    const extra = T(380, 20, '點欄位看說明', { bold: true }) + EF.map(([n, b, w], k) => { const s = R(x, 40, w, 44, n, { key: k, fill: k === f ? C.blue : undefined, color: k === f ? '#fff' : undefined }) + T(x + w / 2, 102, `${b} B`, { cls: 'sub' }); x += w; return s; }).join('');
    return { nodes: [], links: [], steps: [{ note: `<b>${EF[f][0]}</b>：${EF[f][3]}`, extra }] };
  },
};

/* 15 交換器自我學習 */
const PORT = { A: 1, B: 2, C: 3, "A'": 4, "B'": 5, "C'": 6 };
const HPOS = { A: [380, 35], B: [640, 90], C: [640, 250], "A'": [380, 300], "B'": [120, 250], "C'": [120, 90] };
const switching = {
  h: 340,
  state: () => ({ seen: {}, src: 'A', dst: "A'" }),
  controls: [
    { key: 'src', label: '來源', type: 'select', options: Object.keys(PORT).map((n) => [n, n]), value: 'A' },
    { key: 'dst', label: '目的', type: 'select', options: Object.keys(PORT).map((n) => [n, n]), value: "A'" },
    { key: 'go', label: '✔ 記住這次傳送', type: 'button', jump: 'keep' },
    { key: 'clr', label: '清空交換表', type: 'button' },
  ],
  build(v) {
    v.history ??= [];
    if (v.go !== v.lastGo && v.lastGo !== undefined) { v.history.push([v.src, v.dst]); }
    if (v.clr !== v.lastClr && v.lastClr !== undefined) v.history = [];
    v.lastGo = v.go; v.lastClr = v.clr;
    const { src, dst } = v;
    const known = [...new Set(v.history.map(([s]) => s))];
    const nodes = Object.entries(HPOS).map(([n, p]) => H(n, ...p, { color: n === src ? C.blue : n === dst ? C.green : undefined }));
    nodes.push(Sw('S', 380, 165, { label: '' }));
    const ls = Object.keys(PORT).map((n) => ({ a: 'S', b: n, label: PORT[n], at: 0.35 }));
    const rows = (list) => (list.length ? list.map((n) => [n, PORT[n], 60]) : [['（空）', '', '']]);
    const tbl = (list, hl = []) => table('交換表 switch table', ['MAC', '介面', 'TTL'], rows(list), hl);
    const learned = [...new Set([...known, src])];
    const others = Object.keys(PORT).filter((n) => n !== src);
    const hit = learned.includes(dst);
    const third = src === dst ? { note: '目的和來源在同一介面 → <b>丟棄 (filter)</b>。', tables: [tbl(learned)] }
      : hit ? { note: `查到 ${dst} 在介面 ${PORT[dst]} → <b>只從那個介面轉送 (selective forward)</b>。`, move: [{ path: ['S', dst], label: `→${dst}`, color: C.green }], tables: [tbl(learned, [learned.indexOf(dst)])] }
        : { note: `表裡沒有 ${dst} → <b>flood</b>：除了進來的介面，全部送出；只有 ${dst} 會收下。`, move: others.map((n) => ({ path: ['S', n], label: `→${dst}`, color: n === dst ? C.green : C.amber })), tables: [tbl(learned)] };
    return { nodes, links: ls, steps: [
      { note: `${src} → ${dst}。frame 從介面 ${PORT[src]} 進入交換器。${v.history.length ? '' : '（交換表一開始是空的）'}`, move: [{ path: [src, 'S'], label: `${src}→${dst}` }], tables: [tbl(known)] },
      { note: `① <b>自我學習</b>：記下「來源 ${src} 在介面 ${PORT[src]}」。`, hl: ['S'], tables: [tbl(learned, [learned.indexOf(src)])] },
      third,
    ] };
  },
};

/* 16 多台交換器 */
const multisw = {
  h: 290,
  build() {
    const nodes = [Sw('S4', 380, 35), Sw('S1', 140, 135), Sw('S2', 380, 135), Sw('S3', 620, 135),
      H('A', 60, 240), H('B', 140, 240), H('C', 220, 240), H('D', 310, 240), H('E', 380, 240), H('F', 450, 240), H('G', 540, 240), H('H', 620, 240), H('I', 700, 240)];
    const ls = links([['S4', 'S1'], ['S4', 'S2'], ['S4', 'S3'], ['S1', 'A'], ['S1', 'B'], ['S1', 'C'], ['S2', 'D'], ['S2', 'E'], ['S2', 'F'], ['S3', 'G'], ['S3', 'H'], ['S3', 'I']]);
    const mv = (pairs, label = 'A→G') => pairs.map(([a, b]) => ({ path: [a, b], label }));
    return { nodes, links: ls, steps: [
      { note: 'A 要送給 G，但所有交換表都是空的。S1 學到 A，不認得 G → flood。', move: mv([['A', 'S1']]) },
      { note: 'S1 flood：送給 B、C、S4。', move: mv([['S1', 'B'], ['S1', 'C'], ['S1', 'S4']]) },
      { note: 'S4 學到「A 在往 S1 的埠」，再 flood 給 S2、S3。', move: mv([['S4', 'S2'], ['S4', 'S3']]) },
      { note: 'S2、S3 各自學到 A 的方向並 flood；G 收到了。', move: mv([['S2', 'D'], ['S2', 'E'], ['S2', 'F'], ['S3', 'G'], ['S3', 'H'], ['S3', 'I']]) },
      { note: 'G 回覆：沿途每台都已知道 A 在哪 → <b>單一路徑</b>送回，同時學到 G。', move: [{ path: ['G', 'S3', 'S4', 'S1', 'A'], label: 'G→A', color: C.green }], hl: ['S3-G', 'S4-S3', 'S4-S1', 'S1-A'] },
      { note: '之後 A→G 不用 flood。和單一交換器的原理完全一樣。', move: [{ path: ['A', 'S1', 'S4', 'S3', 'G'], label: 'A→G', color: C.green }] },
    ] };
  },
};

/* 17 VLAN */
const vlan = {
  h: 300,
  controls: [{ key: 'm', label: '情境', type: 'select', options: [['no', '沒有 VLAN：廣播灌滿全部'], ['yes', 'Port-based VLAN 隔離'], ['trunk', '跨交換器：802.1Q trunk'], ['route', 'VLAN 之間要經路由']] }],
  build({ m }) {
    const on = m !== 'no', two = m === 'trunk';
    const col = (e) => (on ? (e ? C.blue : C.red) : undefined);
    const nodes = [Sw('S1', two ? 210 : 380, 110, { label: '交換器 1' }), H('e1', 60, 240, { label: 'EE 1', color: col(true) }), H('e2', 160, 240, { label: 'EE 2', color: col(true) }), H('c1', 260, 240, { label: 'CS 1', color: col(false) }), H('c2', 340, 240, { label: 'CS 2', color: col(false) })];
    const ls = links([['S1', 'e1'], ['S1', 'e2'], ['S1', 'c1'], ['S1', 'c2']]);
    if (two) {
      nodes.push(Sw('S2', 550, 110, { label: '交換器 2' }), H('e3', 500, 240, { label: 'EE 3', color: C.blue }), H('c3', 650, 240, { label: 'CS 3', color: C.red }));
      ls.push(...links([['S2', 'e3'], ['S2', 'c3']]), { a: 'S1', b: 'S2', label: 'trunk' });
    }
    if (m === 'route') { nodes.push(Rt('R', 380, 30, { label: '路由器', sub: '' })); ls.push({ a: 'S1', b: 'R' }); }
    const bc = (dsts, label, color) => dsts.map((d) => ({ path: ['S1', d], label, color }));
    const start = (h, label, color) => [{ path: [h, 'S1'], label, color }];
    let steps;
    if (m === 'no') steps = [{ note: '整個 LAN 是<b>一個廣播域</b>。', move: start('e1', 'ARP', C.amber) }, { note: 'ARP / DHCP / 未知 MAC 的廣播<b>傳到所有人</b>：浪費頻寬，也有安全與隱私問題。', move: bc(['e2', 'c1', 'c2'], 'ARP', C.amber) }];
    else if (m === 'yes') steps = [{ note: '交換器把部分埠設成 EE VLAN、其他設成 CS VLAN：一台實體交換器<b>當成兩台虛擬交換器</b>。', move: start('e1', 'ARP', C.blue) }, { note: '<b>流量隔離</b>：EE 的廣播只到 EE 的埠。埠可動態改指定（也可依 MAC 定義）。', move: bc(['e2'], 'ARP', C.blue) }];
    else if (two) steps = [
      { note: 'VLAN 跨兩台交換器，用一條 <b>trunk port</b> 相連。', move: start('c1', 'frame', C.red) },
      { note: '過 trunk 前加上 <b>802.1Q tag</b>（含 VLAN ID），對方才知道屬於哪個 VLAN。', move: [{ path: ['S1', 'S2'], label: '+tag CS', color: C.red }], extra: fields(150, 280, [['dst', 60], ['src', 60], ['TPID 81-00', 90, C.amber], ['TCI: VLAN ID', 100, C.amber], ['type', 50], ['data', 100], ['CRC 重算', 70]], 20) },
      { note: '交換器 2 拿掉 tag，只交給 CS 的埠。', move: [{ path: ['S2', 'c3'], label: 'frame', color: C.red }] },
    ];
    else steps = [{ note: 'CS 1 要送給 EE 1：不同 VLAN 等於不同 LAN，<b>不能直接交換</b>。', move: start('c1', '→EE1', C.red) }, { note: '必須交給路由器做第 3 層轉送（實務上常是交換器內建路由功能）。', move: [{ path: ['S1', 'R', 'S1'], label: '路由', color: C.purple }] }, { note: '再從 EE VLAN 送到 EE 1。', move: bc(['e1'], '→EE1', C.blue) }];
    return { nodes, links: ls, steps };
  },
};

/* 18 資料中心 */
const dc = {
  h: 366,
  controls: [{ key: 'm', label: '情境', type: 'select', options: [['lb', '負載平衡器分派請求'], ['mp', '多重路徑與故障容忍']] }],
  build({ m }) {
    const nodes = [{ id: 'net', type: 'box', x: 380, y: 22, w: 130, h: 28, label: 'Internet' }, Rt('br', 380, 75, { label: '' }), Sw('t1a', 230, 130, { label: 'Tier-1' }), Sw('t1b', 530, 130, { label: 'Tier-1' }),
      ...[0, 1, 2, 3].map((k) => Sw(`t2${k}`, 110 + k * 180, 195, { label: 'Tier-2' })), ...[0, 1, 2, 3].map((k) => Sw(`tor${k}`, 110 + k * 180, 260, { label: 'TOR' })),
      ...[0, 1, 2, 3].map((k) => Sv(`r${k}`, 110 + k * 180, 312, { label: '' }))];
    const ls = links([['net', 'br'], ['br', 't1a'], ['br', 't1b'], ...[0, 1, 2, 3].flatMap((k) => [['t1a', `t2${k}`], ['t1b', `t2${k}`], [`t2${k}`, `tor${k}`], [`tor${k}`, `r${k}`]]), ['t20', 'tor1'], ['t21', 'tor0'], ['t22', 'tor3'], ['t23', 'tor2']]);
    const steps = m === 'lb'
      ? [
        { note: '階層：邊界路由器 → Tier-1 → Tier-2 → <b>TOR（每個機架一台）</b> → 機架上 20–40 台伺服器。' },
        { note: '外部請求進入資料中心，先到<b>負載平衡器</b>（應用層路由）。', move: [{ path: ['net', 'br', 't1a', 't20', 'tor0', 'r0'], label: '請求' }], sub: { r0: '負載平衡器' } },
        { note: '它依負載把工作分給內部伺服器。', move: [{ path: ['r0', 'tor0', 't20', 't1a', 't22', 'tor2', 'r2'], label: '工作', color: C.green }], sub: { r0: '負載平衡器' } },
        { note: '結果經負載平衡器回給客戶端，外界看不到資料中心內部結構。', move: [{ path: ['r2', 'tor2', 't22', 't1a', 't20', 'tor0', 'r0'], label: '結果', color: C.green, end: 0.6 }, { path: ['r0', 'tor0', 't20', 't1a', 'br', 'net'], label: '回應', delay: 0.6 }], sub: { r0: '負載平衡器' } },
      ]
      : [
        { note: '交換器間大量互連 → 兩機架間有<b>多條不相交路徑</b>：吞吐量高。', move: [{ path: ['r0', 'tor0', 't20', 't1a', 't22', 'tor2', 'r2'], label: '流 1' }, { path: ['r0', 'tor0', 't21', 't1b', 't23', 'tor2', 'r2'], label: '流 2', color: C.purple }] },
        { note: '一台 Tier-1 故障 → 改走另一條，<b>可靠度</b>高。', down: ['t1a-t20', 't1a-t22', 't1a-t21', 't1a-t23', 'br-t1a'], move: [{ path: ['r0', 'tor0', 't21', 't1b', 't23', 'tor2', 'r2'], label: '流 1' }] },
      ];
    return { nodes, links: ls, steps };
  },
};

/* 19 A day in the life */
const day = {
  h: 340,
  build() {
    const nodes = [H('C', 70, 200, { label: '你的筆電' }), Sw('sw', 210, 200, { label: '校園交換器' }), Rt('R', 350, 200, { label: '閘道路由器', sub: '兼 DHCP' }), Rt('I', 510, 200, { label: 'Comcast' }), Sv('DNS', 510, 60, { label: 'DNS 伺服器' }), Rt('G', 620, 260, { label: '' }), Sv('W', 700, 180, { label: 'Web', sub: '64.233.169.105' })];
    const ls = links([['C', 'sw'], ['sw', 'R'], ['R', 'I'], ['I', 'DNS'], ['I', 'G'], ['G', 'W']]);
    const regions = [{ x: 15, y: 140, w: 390, h: 140, label: '校園網路 68.80.2.0/24' }, { x: 430, y: 15, w: 160, h: 240, label: 'Comcast 68.80.0.0/13', color: '#c98a0a22' }, { x: 595, y: 140, w: 150, h: 170, label: 'Google', color: '#1d9a6c22' }];
    const stack = (layers) => layers.map(([n, c], k) => R(20, 14 + k * 24, 170, 22, n, { fill: c, color: '#fff', size: 11 })).join('');
    const lan = ['C', 'sw', 'R'], web = ['C', 'sw', 'R', 'I', 'G', 'W'], dns = ['C', 'sw', 'R', 'I', 'DNS'];
    const s = (note, path, label, color, layers, kv) => ({ note, extra: stack(layers), move: [{ path, label, color }], dur: 2200, tables: kv ? [table('筆電目前知道', ['項目', '值'], kv)] : [] });
    const E = ['Ethernet', C.gray], IP = ['IP', C.teal], U = ['UDP', C.purple], Tc = ['TCP', C.purple];
    const have = [['自己的 IP、第一跳路由器 IP、DNS IP', '✔']];
    const have2 = [...have, ['路由器的 MAC', '✔']];
    const have3 = [...have2, ['www.google.com = 64.233.169.105', '✔']];
    const rev = (p) => [...p].reverse();
    return { nodes, links: ls, regions, steps: [
      s('<b>① DHCP</b>：剛接上網，什麼都沒有。廣播 DHCP Request（DHCP→UDP→IP→Ethernet），路由器上的 DHCP 伺服器收到。', lan, 'DHCP req', C.blue, [['DHCP', C.blue], U, IP, E]),
      s('DHCP ACK 回來（交換器同時自我學習）：拿到 <b>IP、第一跳路由器、DNS 伺服器</b>。', rev(lan), 'DHCP ACK', C.green, [['DHCP', C.green], U, IP, E], have),
      s('<b>② ARP</b>：要送 DNS 查詢得先經路由器，但不知道它的 MAC → 廣播 ARP query。', lan, 'ARP?', C.amber, [['ARP query', C.amber], E], have),
      s('路由器回 ARP reply，告知自己介面的 MAC。', rev(lan), 'ARP reply', C.green, [['ARP reply', C.green], E], have2),
      s('<b>③ DNS</b>：查 www.google.com。查詢經 LAN 到路由器，再由 RIP/OSPF/IS-IS/BGP 建好的轉送表送到 DNS 伺服器。', dns, 'DNS query', C.blue, [['DNS', C.blue], U, IP, E], have2),
      s('DNS 回覆 IP 位址。', rev(dns), 'DNS reply', C.green, [['DNS', C.green], U, IP, E], have3),
      s('<b>④ TCP</b> 三向交握第 1 步：SYN 跨網域路由到 Web 伺服器。', web, 'SYN', C.purple, [Tc, IP, E], have3),
      s('第 2 步：伺服器回 SYNACK（第 3 步 ACK 後連線建立）。', rev(web), 'SYNACK', C.purple, [Tc, IP, E], have3),
      s('<b>⑤ HTTP request</b> 寫入 TCP socket 送出。', web, 'HTTP GET', C.blue, [['HTTP', C.blue], Tc, IP, E], have3),
      s('<b>⑥ HTTP reply</b> 帶著網頁回來，瀏覽器終於顯示 🎉', rev(web), '200 OK', C.green, [['HTTP', C.green], Tc, IP, E], [...have3, ['網頁', '顯示完成']]),
    ] };
  },
};

export default { 'ch6-layers': layers, 'ch6-framing': framing, 'ch6-bus': bus, 'ch6-star': star, 'ch6-hops': hops, 'ch6-parity': parity, 'ch6-checksum': checksum, 'ch6-crc': crc, 'ch6-partition': partition, 'ch6-aloha': aloha, 'ch6-pure': pure, 'ch6-csma': csma, 'ch6-backoff': backoff, 'ch6-turns': turns, 'ch6-cable': cable, 'ch6-arp': arp, 'ch6-cross': cross, 'ch6-ether': ether, 'ch6-switch': switching, 'ch6-multisw': multisw, 'ch6-vlan': vlan, 'ch6-dc': dc, 'ch6-day': day };
