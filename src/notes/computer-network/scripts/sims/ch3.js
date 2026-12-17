import { C, T, R, L, table, rng } from '../engine.js';
import { H, Rt, Sv, B, links, chain, ctl, range, tag, arrow, ladder, chart, meter } from './kit.js';

/* ── 邏輯通訊 ── */
const logical = {
  h: 330,
  build() {
    const stack = (x, name, hl) => T(x, 24, name, { bold: true }) + ['應用（行程）', '傳輸', '網路', '鏈結', '實體'].map((l, i) => R(x - 70, 36 + i * 40, 140, 36, l, { fill: hl === i ? '#e0a80055' : 'var(--node)' })).join('');
    const net = (hl) => stack(110, '主機 A', hl) + stack(650, '主機 B', hl) + [320, 440].map((x) => R(x - 45, 196, 90, 36, '路由器') ).join('') + L(110, 234, 110, 270) + L(110, 270, 650, 270) + L(650, 270, 650, 234) + T(380, 290, '路由器只有下面三層');
    return { nodes: [], links: [], steps: [
      { note: '<b>傳輸層</b>提供不同主機上<b>行程之間的邏輯通訊</b>（看起來像直接相連）。', extra: net(1) + arrow(180, 94, 578, 94, { color: C.amber, dash: true }) + tag(380, 74, '行程 ↔ 行程') },
      { note: '<b>網路層</b>提供的是<b>主機之間</b>的邏輯通訊。傳輸層依賴並增強它。', extra: net(2) + arrow(180, 134, 578, 134, { color: C.blue, dash: true }) + tag(380, 114, '主機 ↔ 主機', { color: C.blue }) },
      { note: '送端：把應用訊息切成 <b>segment</b>、填標頭、交給 IP。', extra: net(), move: [{ path: [[110, 54], [110, 270], [380, 270]], label: 'Ht|訊息' }] },
      { note: '收端：檢查標頭、取出訊息、經 socket <b>分用 (demultiplex)</b> 給正確的行程。比喻：Ann 家 12 個小孩寫信給 Bill 家 12 個小孩——房子是主機、小孩是行程、信是訊息、Ann 和 Bill 是傳輸協定、郵局是網路層。', extra: net(), move: [{ path: [[380, 270], [650, 270], [650, 54]], label: 'Ht|訊息', color: C.green }] },
    ] };
  },
};

/* ── 多工/分用 ── */
const demux = {
  h: 390,
  controls: [ctl('p', '協定', [['udp', 'UDP（connectionless）'], ['tcp', 'TCP（connection-oriented）']])],
  build({ p }) {
    const udp = p === 'udp';
    const socks = udp ? [['UDP socket :6428', 380]] : [['socket P4', 250], ['socket P5', 380], ['socket P6', 510]];
    const nodes = [H('主機A', 90, 330, { label: 'IP: A' }), H('主機C', 670, 330, { label: 'IP: C' })];
    const server = (hl) => R(170, 20, 420, 150, '', { fill: 'none' }) + T(380, 160, '伺服器 IP: B　傳輸層', { bold: true })
      + socks.map(([n, x], i) => R(x - 60, 40, 120, 40, n, { fill: hl === i ? '#e0a80066' : 'var(--node)', rx: 16 })).join('');
    const send = udp
      ? [['主機A', 'A:9157 → B:6428', 0], ['主機C', 'C:5775 → B:6428', 0], ['主機C', 'C:9157 → B:6428', 0]]
      : [['主機A', 'A:9157 → B:80', 0], ['主機C', 'C:5775 → B:80', 1], ['主機C', 'C:9157 → B:80', 2]];
    const rows = send.map(([, k, i]) => [k, socks[i][0]]);
    const steps = [{ note: '<b>多工 (mux)</b>：送端把多個 socket 的資料加上含 port 號的標頭送出。<b>分用 (demux)</b>：收端用標頭資訊把 segment 交給正確的 socket。', extra: server(-1) }];
    send.forEach(([from, label, i], k) => steps.push({
      note: udp
        ? `segment ${k + 1}（${label}）：UDP 分用<b>只看目的 port 6428</b> → ${k ? '來源不同也進<b>同一個 socket</b>。' : '進該 socket。'}`
        : `segment ${k + 1}（${label}）：TCP 用<b>四元組</b>（來源 IP、來源 port、目的 IP、目的 port）找 socket → ${k ? '雖然目的 port 同樣是 80，進<b>不同的 socket</b>。' : 'socket P4。'}`,
      extra: server(i), move: [{ path: [from, [380, 200], [socks[i][1], 82]], label }],
      tables: [table(udp ? '分用依據：目的 port' : '分用依據：4-tuple', ['segment', '交給'], rows.slice(0, k + 1), [k])],
    }));
    if (udp) steps.push({ note: '回覆時把來源/目的 port 對調：B:6428 → A:9157。收端要靠來源 IP+port 才知道回給誰。', extra: server(0), move: [{ path: [[380, 82], [380, 200], '主機A'], label: 'B:6428 → A:9157', color: C.green }] });
    return { nodes, links: [], steps };
  },
};

/* ── UDP ── */
const udpseg = {
  h: 280,
  build() {
    const seg = (hl) => T(380, 24, '← 32 bits →') + [['source port #', 180, 34], ['dest port #', 380, 34], ['length', 180, 74], ['checksum', 380, 74]].map(([n, x, y], i) => R(x, y, 200, 40, n, { fill: hl.includes(i) ? '#e0a80055' : 'var(--node)' })).join('')
      + R(180, 114, 400, 90, '應用資料 (payload)', { fill: hl.includes(4) ? '#e0a80055' : 'var(--node)' }) + tag(90, 74, '標頭只有\n8 bytes', { to: [178, 74] });
    return { nodes: [], links: [], steps: [
      { note: '來源 port、目的 port：多工與分用用。', extra: seg([0, 1]) },
      { note: '<b>length</b>：整個 UDP segment 的位元組數（<b>含標頭</b>）。', extra: seg([2]) },
      { note: '<b>checksum</b>：偵測位元錯誤（下一節）。', extra: seg([3]) },
      { note: '為什麼要有 UDP：不用握手（省 RTT）、沒有連線狀態、標頭小、沒有壅塞控制可以<b>想送多快就多快</b>，壅塞時仍能運作。用途：串流影音、DNS、SNMP、HTTP/3。需要可靠性就由應用層自己加。', extra: seg([4]) },
    ] };
  },
};

/* ── Checksum ── */
const bin16 = (n) => n.toString(2).padStart(16, '0');
const checksum = {
  h: 320,
  controls: [
    { key: 'a', label: '數字 A（16 bit）', type: 'text', value: '1110011001100110' },
    { key: 'b', label: '數字 B', type: 'text', value: '1101010101010101' },
    ctl('err', '傳輸中發生', [['none', '沒有錯誤'], ['one', '翻轉 1 個 bit'], ['two', '兩個 bit 互補翻轉（偵測不到）']]),
  ],
  build({ a, b, err }) {
    const read = (s, d) => (/^[01]{1,16}$/.test(s.trim()) ? parseInt(s.trim(), 2) : parseInt(d, 2));
    const x = read(a, '1110011001100110'), y = read(b, '1101010101010101');
    const raw = x + y, sum = (raw & 0xffff) + (raw >> 16), ck = ~sum & 0xffff;
    let rx = x, ry = y;
    if (err === 'one') rx = x ^ 1;
    if (err === 'two') { /* 找一個 bit 位置，A 為 0→1、B 為 1→0（或反向），和不變 */
      for (let k = 0; k < 16; k++) if (((x >> k) & 1) !== ((y >> k) & 1)) { rx = x ^ (1 << k); ry = y ^ (1 << k); break; }
    }
    const rr = rx + ry, rs = (rr & 0xffff) + (rr >> 16);
    const ok = ((rs + ck) & 0xffff) === 0xffff;
    const row = (yy, label, s, color) => T(230, yy, label, { anchor: 'end' }) + [...s].map((ch, i) => T(262 + i * 22 + Math.floor(i / 4) * 6, yy, ch, { size: 15, color, bold: !!color })).join('');
    const s1 = row(50, 'A', bin16(x)) + row(78, 'B', bin16(y)) + L(250, 90, 640, 90);
    const s2 = s1 + row(112, '直接相加', bin16(raw & 0xffff)) + (raw >> 16 ? T(244, 112, '1', { size: 15, color: C.red, bold: true }) + tag(690, 112, '最高位進位', { color: C.red }) : '');
    const s3 = s2 + row(146, raw >> 16 ? '進位加回最低位' : '沒有進位', bin16(sum), C.blue);
    const s4 = s3 + row(182, 'checksum = 取反 (1’s complement)', bin16(ck), C.green);
    return { nodes: [], links: [], steps: [
      { note: '送端把 segment（含標頭欄位與 IP 位址）看成一串 <b>16-bit 整數</b>。', extra: s1 },
      { note: '做<b>一的補數加法</b>…', extra: s2 },
      { note: '最高位的進位要<b>加回結果</b> (wraparound)。', extra: s3 },
      { note: '把和的每個 bit 反轉，得到 checksum 放進欄位。', extra: s4 },
      { note: `收端把收到的 A、B 重新相加，再加上 checksum，應得到全 1。結果：<b>${ok ? '全 1 → 沒偵測到錯誤' : '不是全 1 → 偵測到錯誤'}</b>。${err === 'two' ? '<br>兩個數字都變了，但總和相同 → <b>checksum 保護力很弱</b>。' : ''}`, extra: s4 + row(228, '收到 A', bin16(rx), rx !== x ? C.red : undefined) + row(256, '收到 B', bin16(ry), ry !== y ? C.red : undefined) + row(290, '和 + checksum', bin16((rs + ck) & 0xffff), ok ? C.green : C.red) + (err === 'two' && ok ? tag(690, 242, '資料錯了\n卻檢查通過！', { color: C.red }) : '') },
    ] };
  },
};

/* ── rdt 1.0 / 2.x ── */
const PK = C.blue, ACK = C.green, BAD = C.red;
const rdt = {
  h: 440,
  controls: [ctl('s', '版本與情境', [['1', 'rdt1.0：完美通道'], ['2ok', 'rdt2.0：正常'], ['2bad', 'rdt2.0：資料損壞 → NAK'], ['2flaw', 'rdt2.0 致命缺陷：ACK 損壞'], ['21', 'rdt2.1：加序號解決'], ['22', 'rdt2.2：不用 NAK']])],
  build({ s }) {
    const lanes = [{ x: 250, label: '送端' }, { x: 510, label: '收端' }];
    const d = (y, label, color = PK) => ({ a: 0, b: 1, y, label, color });
    const a = (y, label, color = ACK) => ({ a: 1, b: 0, y, label, color });
    const up = (y, text) => ({ lane: 1, y, text });
    const me = (y, text, color) => ({ lane: 0, y, text, color });
    const S = {
      1: [
        { note: '通道不會出錯也不會掉：送端只要打包送出。', msgs: [d(50, 'pkt')], marks: [me(50, 'rdt_send(data)\nmake_pkt')] },
        { note: '收端取出資料交給上層。不需要任何回饋。', marks: [up(100, 'extract\ndeliver_data')] },
        { note: '下一筆直接送。', msgs: [d(140, 'pkt')] },
      ],
      '2ok': [
        { note: '通道可能<b>翻轉 bit</b>，所以封包加 checksum。送出後<b>停下來等回應</b> (stop-and-wait)。', msgs: [d(50, 'pkt + checksum')], marks: [me(50, '狀態：\n等 ACK 或 NAK')] },
        { note: '檢查正確 → 交付資料，回 <b>ACK</b>。', msgs: [a(105, 'ACK')], marks: [up(95, '沒損壞 → deliver')] },
        { note: '收到 ACK，才回到「等上層呼叫」狀態，送下一筆。', msgs: [d(180, 'pkt + checksum')], marks: [me(160, '收到 ACK ✔')] },
      ],
      '2bad': [
        { note: '封包在路上被干擾。', msgs: [d(50, 'pkt（位元翻轉）', BAD)] },
        { note: '收端 checksum 不符 → 回 <b>NAK</b>。', msgs: [a(105, 'NAK', C.amber)], marks: [up(95, 'corrupt！')] },
        { note: '送端收到 NAK → <b>重傳</b>同一個封包。', msgs: [d(175, 'pkt（重傳）')], marks: [me(160, '收到 NAK')] },
        { note: '這次正確 → ACK。', msgs: [a(230, 'ACK')], marks: [up(220, 'deliver ✔')] },
      ],
      '2flaw': [
        { note: '資料正確送達並交付。', msgs: [d(50, 'pkt')] },
        { note: '但回來的 <b>ACK 損壞了</b>。', msgs: [a(110, '???', BAD)], marks: [up(95, 'deliver data')] },
        { note: '送端<b>不知道收端發生什麼事</b>。重傳？可能重複；不重傳？可能遺失。假設重傳…', msgs: [d(180, 'pkt（重傳）')], marks: [me(160, '看不懂回應', C.red)] },
        { note: '收端分不出這是重傳還是新資料，<b>同一筆資料交付兩次</b>。這就是 rdt2.0 的致命缺陷。', marks: [up(230, '又 deliver 一次！\n（重複資料）')] },
      ],
      21: [
        { note: '每個封包加<b>序號</b>（0 或 1 就夠，因為 stop-and-wait 只需分辨「新的還是重傳」）。', msgs: [d(50, 'pkt0')], marks: [me(50, '等 ACK/NAK 0')] },
        { note: '收端交付 pkt0，改成期待序號 1。ACK 途中損壞。', msgs: [a(105, '???', BAD)], marks: [up(95, 'deliver 0\n現在期待 1')] },
        { note: '送端收到損壞的回應 → 重傳 pkt0。', msgs: [d(170, 'pkt0（重傳）')] },
        { note: '收端期待 1 卻收到 0 → <b>是重複的，丟掉不交付</b>，但仍回 ACK。', msgs: [a(225, 'ACK')], marks: [up(215, '重複 → 丟棄')] },
        { note: '送端放心了，送 pkt1。兩邊的狀態數是 2.0 的兩倍（要記住目前序號）。', msgs: [d(290, 'pkt1')], marks: [me(280, '等 ACK/NAK 1')] },
        { note: '收端交付 1。收端無法知道自己的 ACK 送端有沒有收好。', msgs: [a(345, 'ACK')], marks: [up(335, 'deliver 1')] },
      ],
      22: [
        { note: '只用 ACK，但 <b>ACK 要標明確認的序號</b>。', msgs: [d(50, 'pkt0')] },
        { note: '正確收到。', msgs: [a(100, 'ACK 0')], marks: [up(90, 'deliver 0')] },
        { note: '送 pkt1，途中損壞。', msgs: [d(160, 'pkt1（損壞）', BAD)] },
        { note: '收端不送 NAK，改<b>重送「最後一個正確收到」的 ACK 0</b>。', msgs: [a(215, 'ACK 0')], marks: [up(205, 'corrupt！')] },
        { note: '送端期待 ACK 1 卻收到<b>重複的 ACK 0</b> → 效果等同 NAK → 重傳 pkt1。', msgs: [d(280, 'pkt1（重傳）')], marks: [me(265, '重複 ACK！')] },
        { note: '成功。<b>TCP 就是用這種 NAK-free 做法</b>。', msgs: [a(335, 'ACK 1')], marks: [up(325, 'deliver 1')] },
      ],
    };
    return ladder(lanes, S[s], { h: 440 });
  },
};

const fsm = {
  h: 270,
  controls: [ctl('ev', '觸發事件', [['send', 'rdt_send(data)：上層要送資料'], ['nak', '收到 NAK'], ['ack', '收到 ACK']])],
  build({ ev }) {
    const [from, to, act] = { send: [0, 1, 'sndpkt = make_pkt(data, checksum); udt_send(sndpkt)'], nak: [1, 1, 'udt_send(sndpkt) 重傳'], ack: [1, 0, 'Λ（什麼都不做）'] }[ev];
    const st = (k) => [['等上層呼叫', 220], ['等 ACK 或 NAK', 540]].map(([n, x], i) => `<circle cx="${x}" cy="140" r="62" style="fill:${k === i ? '#e0a80066' : 'var(--node)'};stroke:${k === i ? C.amber : 'var(--line)'};stroke-width:2.5"/>` + T(x, 145, n, { bold: true })).join('')
      + arrow(270, 100, 490, 100, { color: ev === 'send' ? C.amber : C.gray, width: ev === 'send' ? 4 : 1.5 }) + T(380, 88, 'rdt_send(data)')
      + arrow(490, 180, 270, 180, { color: ev === 'ack' ? C.amber : C.gray, width: ev === 'ack' ? 4 : 1.5 }) + T(380, 200, 'isACK')
      + `<path d="M590,100 C690,40 690,240 592,182" style="fill:none;stroke:${ev === 'nak' ? C.amber : C.gray};stroke-width:${ev === 'nak' ? 4 : 1.5}"/>` + T(690, 140, 'isNAK')
      + T(380, 30, 'rdt2.0 送端 FSM：圓 = 狀態，箭頭 = 事件 / 動作', { bold: true });
    return { nodes: [], links: [], steps: [
      { note: '目前在某個<b>狀態</b>，等事件發生。', extra: st(from) },
      { note: `事件發生 → 執行動作 <code>${act}</code> → 轉移到下一個狀態。`, extra: st(to) + tag(380, 245, act) },
    ] };
  },
};

/* ── rdt3.0 ── */
const rdt3 = {
  h: 520,
  controls: [ctl('s', '情境', [['ok', '(a) 沒有遺失'], ['ploss', '(b) 封包遺失'], ['aloss', '(c) ACK 遺失'], ['early', '(d) 過早逾時 / ACK 延遲']])],
  build({ s }) {
    const lanes = [{ x: 250, label: '送端' }, { x: 510, label: '收端' }];
    const d = (y, n, extra = {}) => ({ a: 0, b: 1, y, label: `pkt${n}`, color: PK, ...extra });
    const a = (y, n, extra = {}) => ({ a: 1, b: 0, y, label: `ack${n}`, color: ACK, ...extra });
    const R_ = (y, text) => ({ lane: 1, y, text });
    const S_ = (y, text, color) => ({ lane: 0, y, text, color });
    const start = [
      { note: '送 pkt0 並<b>啟動計時器</b>。', msgs: [d(46, 0)], marks: [S_(46, '送 pkt0 ⏱')] },
      { note: '收端回 ack0。', msgs: [a(80, 0)], marks: [R_(76, '收 pkt0')] },
    ];
    const S = {
      ok: [...start,
        { note: '收到 ack0：停止計時器，送下一個。', msgs: [d(120, 1)], marks: [S_(112, '收 ack0\n送 pkt1')] },
        { note: '', msgs: [a(154, 1)], marks: [R_(150, '收 pkt1')] },
        { note: '序號在 0、1 之間交替。', msgs: [d(194, 0)], marks: [S_(186, '收 ack1\n送 pkt0')] },
        { note: '完成。', msgs: [a(228, 0)], marks: [R_(224, '收 pkt0')] },
      ],
      ploss: [...start,
        { note: 'pkt1 在路上<b>遺失</b>。', msgs: [d(120, 1, { lost: true })], marks: [S_(112, '收 ack0\n送 pkt1 ⏱')] },
        { note: '收端什麼都不知道。只有<b>計時器</b>能救：逾時！', marks: [S_(230, '⏰ timeout\n重送 pkt1', C.red)] },
        { note: '重傳 pkt1。', msgs: [d(250, 1)] },
        { note: '恢復正常。', msgs: [a(284, 1)], marks: [R_(278, '收 pkt1')] },
        { note: '', msgs: [d(324, 0)], marks: [S_(316, '收 ack1\n送 pkt0')] },
      ],
      aloss: [...start,
        { note: '', msgs: [d(120, 1)], marks: [S_(112, '收 ack0\n送 pkt1 ⏱')] },
        { note: '收端收到 pkt1，但 <b>ack1 遺失</b>。', msgs: [a(154, 1, { lost: true })], marks: [R_(150, '收 pkt1')] },
        { note: '送端逾時 → 重送 pkt1。', msgs: [d(250, 1)], marks: [S_(236, '⏰ timeout\n重送 pkt1', C.red)] },
        { note: '收端靠<b>序號</b>發現重複：丟掉，但仍回 ack1。', msgs: [a(284, 1)], marks: [R_(278, '重複！丟棄\n回 ack1')] },
        { note: '', msgs: [d(324, 0)], marks: [S_(316, '收 ack1\n送 pkt0')] },
      ],
      early: [...start,
        { note: '', msgs: [d(120, 1)], marks: [S_(112, '收 ack0\n送 pkt1 ⏱')] },
        { note: 'ack1 沒掉，只是<b>很慢</b>。', msgs: [a(154, 1, { dy: 130 })], marks: [R_(150, '收 pkt1')] },
        { note: '送端等不及，逾時重送 pkt1。', msgs: [d(215, 1)], marks: [S_(205, '⏰ timeout\n重送 pkt1', C.red)] },
        { note: '收端偵測到重複，再回一次 ack1。', msgs: [a(250, 1, { dy: 90 })], marks: [R_(246, '重複 pkt1\n回 ack1')] },
        { note: '第一個 ack1 到了 → 送 pkt0。', msgs: [d(300, 0)], marks: [S_(292, '收 ack1\n送 pkt0')] },
        { note: '第二個 ack1 才到：送端正在等 ack0 → <b>忽略</b>。', marks: [S_(344, '又收到 ack1\n忽略')] },
        { note: '協定仍然正確，只是浪費了一次傳送。', msgs: [a(340, 0)], marks: [R_(336, '收 pkt0')] },
      ],
    };
    return ladder(lanes, S[s], { h: 420 });
  },
};

/* ── 使用率：stop-and-wait vs pipelining ── */
const util = {
  h: 430,
  controls: [range('N', '管線中封包數 N（1 = stop-and-wait）', 1, 8, 1), ctl('k', '示意參數', [['demo', '放大版（看得清楚）'], ['real', '講義：1 Gbps、RTT 30 ms、8000 bit']])],
  build({ N, k }) {
    const n = +N, real = k === 'real';
    const Ltr = real ? 0.008 : 2, RTT = real ? 30 : 20;
    const U = Math.min(1, (n * Ltr) / (RTT + Ltr));
    const ySc = 8, top = 46;
    const x1 = 250, x2 = 510;
    const band = (i) => { const t = i * 2; return `<polygon points="${x1},${top + t * ySc} ${x2},${top + (t + 10) * ySc} ${x2},${top + (t + 12) * ySc} ${x1},${top + (t + 2) * ySc}" style="fill:${[C.blue, C.teal][i % 2]};opacity:.55"/>` + T((x1 + x2) / 2, top + (t + 6) * ySc + 4, `pkt${i}`, { color: '#fff', bold: true }); };
    const ackl = (i) => arrow(x2, top + (i * 2 + 12) * ySc, x1, top + (i * 2 + 22) * ySc, { color: C.green });
    const base = R(x1 - 62, 8, 124, 26, '送端') + R(x2 - 62, 8, 124, 26, '收端') + L(x1, 34, x1, 420, { dash: true }) + L(x2, 34, x2, 420, { dash: true })
      + meter(560, 140, 180, U, `U_sender = ${U < 0.01 ? U.toFixed(5) : U.toFixed(3)}`, U < 0.3 ? C.red : C.green)
      + tag(130, top + 8, 'L/R：送端忙碌', { to: [248, top + 8] }) + tag(130, top + 11 * ySc, 'RTT：等 ACK', { to: [248, top + 11 * ySc] });
    const bands = Array.from({ length: n }, (_, i) => band(i)).join('');
    return { nodes: [], links: [], steps: [
      { note: `送端花 <b>L/R = ${Ltr} ms</b> 把${n > 1 ? ` ${n} 個封包` : '封包'}推上鏈路（斜帶的寬度）。${real ? '（圖形為放大示意，實際 L/R 只有 8 µs，比 RTT 30 ms 小數千倍。）' : ''}`, extra: base + bands, move: Array.from({ length: n }, (_, i) => ({ path: [[x1, top + (i * 2 + 1) * ySc], [x2, top + (i * 2 + 11) * ySc]], label: `pkt${i}`, delay: i * 0.08, end: Math.min(1, 0.45 + i * 0.08) })) },
      { note: '收端收完回 ACK。送端要等第一個 ACK 回來才能繼續。', extra: base + bands + Array.from({ length: n }, (_, i) => ackl(i)).join(''), move: [{ path: [[x2, top + 12 * ySc], [x1, top + 22 * ySc]], label: 'ACK', color: C.green }] },
      { note: `<b>U = ${n > 1 ? `${n}·` : ''}(L/R) / (RTT + L/R) = ${(n * Ltr).toFixed(3)} / ${(RTT + Ltr).toFixed(3)} = ${U < 0.01 ? U.toFixed(5) : U.toFixed(3)}</b>。${real && n === 1 ? '1 Gbps 鏈路只跑出約 267 kbps（每 30 ms 一個 1000 byte 封包 ≈ 33 kB/s）——<b>協定限制了硬體效能</b>。' : n > 1 ? `管線化讓使用率變 ${n} 倍。代價：序號範圍要加大、兩端要能緩衝。` : ''}`, extra: base + bands + Array.from({ length: n }, (_, i) => ackl(i)).join('') },
    ] };
  },
};

/* ── GBN / SR 模擬器 ── */
function arq(mode, { N, lose }) {
  const W = +N, total = 8, RTT = 8, TO = 14;
  const [kind, idx] = lose.split(':');
  let dropD = kind === 'd' ? +idx : -1, dropA = kind === 'a' ? +idx : -1;
  let base = 0, next = 0, rcv = 0;
  const acked = new Set(), buf = new Set(), events = [], timers = new Map();
  const out = []; /* 事件：{t,type,seq} */
  let t = 0, seq = 0;
  const push = (e) => { events.push({ ...e, id: seq++ }); };
  const snap = () => ({ base, next, rcv, acked: new Set(acked), buf: new Set(buf) });
  let gbnTimer = null;
  let lastSend = -Infinity;
  const send = (n, when, re) => {
    /* 一次只能送一個封包，兩次送出至少間隔一段傳輸時間 */
    const at = (lastSend = Math.max(when, lastSend + 1.8));
    let lost = false;
    if (!re && n === dropD) lost = true;
    out.push({ kind: 'send', t: at, n, lost, re });
    if (!lost) push({ t: at + RTT / 2, type: 'data', n });
    if (mode === 'sr') timers.set(n, at + TO);
    else if (gbnTimer === null) gbnTimer = at + TO;
  };
  const fill = (at) => { let k = 0; while (next < base + W && next < total) { send(next, at + k * 1.8); next++; k++; } };
  fill(0);
  let guard = 0;
  while (base < total && guard++ < 200) {
    events.sort((a, b) => a.t - b.t || a.id - b.id);
    const tm = mode === 'sr' ? Math.min(...[...timers.values()], Infinity) : gbnTimer ?? Infinity;
    if (!events.length || tm < events[0].t) {
      t = tm;
      if (mode === 'sr') {
        const n = [...timers].find(([, v]) => v === tm)[0];
        out.push({ kind: 'timeout', t, n, s: snap() });
        send(n, t, true);
      } else {
        out.push({ kind: 'timeout', t, n: base, s: snap() });
        gbnTimer = null;
        for (let n = base, k = 0; n < next; n++, k++) send(n, t + k * 1.8, true);
      }
      continue;
    }
    const e = events.shift();
    t = e.t;
    if (e.type === 'data') {
      let ack = null, what;
      if (mode === 'gbn') {
        if (e.n === rcv) { rcv++; what = `deliver ${e.n}`; } else what = `丟棄 ${e.n}`;
        ack = rcv - 1;
      } else if (e.n >= rcv && e.n < rcv + W) {
        buf.add(e.n);
        ack = e.n;
        if (e.n === rcv) { const d = []; while (buf.has(rcv)) { d.push(rcv); buf.delete(rcv); rcv++; } what = `deliver ${d.join(',')}`; } else what = `緩衝 ${e.n}`;
      } else { ack = e.n; what = `重複 ${e.n}`; }
      if (ack >= 0) {
        const lost = ack === dropA;
        if (lost) dropA = -1;
        out.push({ kind: 'ack', t, n: ack, data: e.n, what, lost, s: snap() });
        if (!lost) push({ t: t + RTT / 2, type: 'ack', n: ack });
      } else out.push({ kind: 'rcvdrop', t, what: `丟棄 ${e.n}`, s: snap() });
    } else {
      let what;
      if (mode === 'gbn') {
        if (e.n >= base) { base = e.n + 1; what = `ACK${e.n}：窗口滑到 ${base}`; gbnTimer = base < next ? t + TO : null; } else what = `重複 ACK${e.n}：忽略`;
      } else {
        acked.add(e.n); timers.delete(e.n);
        const old = base;
        while (acked.has(base)) base++;
        what = base > old ? `ACK${e.n}：窗口滑到 ${base}` : `ACK${e.n}：記下`;
      }
      out.push({ kind: 'gotack', t, n: e.n, what, s: snap() });
      fill(t);
    }
  }
  return out;
}

function arqModel(mode, v) {
  const out = arq(mode, v), W = +v.N;
  const yOf = (t) => 118 + t * 10;
  const lanes = [{ x: 240, label: '送端' }, { x: 520, label: '收端' }];
  const cells = (y, title, fn) => T(150, y + 15, title, { anchor: 'end' }) + Array.from({ length: 8 }, (_, i) => R(160 + i * 40, y, 36, 22, i, fn(i))).join('');
  const window_ = (s) => cells(40, '送端窗口', (i) => ({ fill: s.acked.has(i) || (mode === 'gbn' && i < s.base) ? C.green : i < s.next ? '#e0a80088' : 'var(--node)', stroke: i >= s.base && i < s.base + W ? C.red : 'var(--line)', sw: i >= s.base && i < s.base + W ? 3 : 1 }))
    + cells(72, '收端', (i) => ({ fill: i < s.rcv ? C.green : s.buf.has(i) ? '#8b5cf688' : 'var(--node)', stroke: mode === 'sr' && i >= s.rcv && i < s.rcv + W ? C.blue : mode === 'gbn' && i === s.rcv ? C.blue : 'var(--line)', sw: (mode === 'sr' ? i >= s.rcv && i < s.rcv + W : i === s.rcv) ? 3 : 1 }))
    + T(500, 55, '紅框 = 窗口　橘 = 在途', { cls: 'sub', anchor: 'start' }) + T(500, 71, '綠 = 已確認', { cls: 'sub', anchor: 'start' });
  const steps = [];
  let s = { base: 0, next: Math.min(W, 8), rcv: 0, acked: new Set(), buf: new Set() };
  const sends = (list) => list.map((e) => ({ a: 0, b: 1, y: yOf(e.t), dy: 4 * 10, lp: 0.27, label: `pkt${e.n}`, color: e.re ? C.amber : C.blue, lost: e.lost }));
  let i = 0;
  while (i < out.length) {
    const e = out[i];
    if (e.kind === 'send') {
      const group = [e];
      while (out[i + 1]?.kind === 'send' && out[i + 1].t - group.at(-1).t < 2) group.push(out[++i]);
      s = { ...s, next: Math.max(s.next, ...group.map((g) => g.n + 1)) };
      steps.push({ note: `${group[0].re ? '<b>重傳</b> ' : '送出 '}${group.map((g) => `pkt${g.n}${g.lost ? '（會遺失）' : ''}`).join('、')}。`, msgs: sends(group), win: s });
    } else if (e.kind === 'timeout') {
      s = e.s;
      steps.push({ note: mode === 'gbn' ? `⏰ <b>pkt${e.n} 逾時</b>（最老的未確認封包）→ 重傳 ${e.n} 以及窗口內<b>所有</b>後面已送的封包。` : `⏰ <b>pkt${e.n} 逾時</b> → <b>只重傳 ${e.n}</b>（每個封包有自己的計時器）。`, marks: [{ lane: 0, y: yOf(e.t), text: `⏰ timeout ${e.n}`, color: C.red }], win: s });
    } else if (e.kind === 'ack') {
      s = e.s;
      const note = mode === 'gbn'
        ? (e.what.startsWith('deliver') ? `收端依序收到 ${e.data} → 交付，回累積 ACK${e.n}。` : `收端收到 ${e.data} 但期待 ${s.rcv} → <b>直接丟棄</b>（不緩衝），重送 ACK${e.n}。`)
        : (e.what.startsWith('緩衝') ? `${e.data} 亂序到達 → <b>先緩衝</b>，個別回 ACK${e.n}。` : e.what.startsWith('deliver') ? `收到 ${e.data} → ${e.what}（含先前緩衝的），回 ACK${e.n}。` : `已收過 ${e.data} → 仍要回 ACK${e.n}。`);
      steps.push({ note: note + (e.lost ? ' <b>但這個 ACK 遺失了。</b>' : ''), msgs: [{ a: 1, b: 0, y: yOf(e.t), dy: 40, lp: 0.27, label: `ack${e.n}`, color: C.green, lost: e.lost }], marks: [{ lane: 1, y: yOf(e.t), text: e.what }], win: s });
    } else if (e.kind === 'rcvdrop') {
      s = e.s;
      steps.push({ note: '收端期待 0，尚無任何可確認的封包 → 丟棄。', marks: [{ lane: 1, y: yOf(e.t), text: e.what }], win: s });
    } else {
      s = e.s;
      steps.push({ note: `送端：${e.what}。`, marks: [{ lane: 0, y: yOf(e.t), text: `收 ack${e.n}` }], win: s });
    }
    i++;
  }
  const h = yOf(Math.max(...out.map((e) => e.t))) + 70;
  const model = ladder(lanes, steps.map((st) => ({ ...st, hold: 500 })), { h, slope: 40 });
  /* 時序圖往下移，讓上方放窗口圖 */
  model.steps = model.steps.map((st, k) => ({ ...st, extra: st.extra + `<rect x="0" y="34" width="760" height="70" style="fill:var(--card)"/>` + window_(steps[k].win), dur: 1100 }));
  steps.length && (model.steps.at(-1).note += ' <b>全部 8 個封包完成。</b>');
  return model;
}

const loseCtl = ctl('lose', '讓誰遺失', [['d:2', '封包 2'], ['none:0', '都不遺失'], ['d:0', '封包 0'], ['d:5', '封包 5'], ['a:0', 'ACK 0'], ['a:2', 'ACK 2']]);
const gbn = { h: 760, controls: [range('N', '窗口大小 N', 2, 5, 4), loseCtl], build: (v) => arqModel('gbn', v) };
const sr = { h: 700, controls: [range('N', '窗口大小 N', 2, 5, 4), loseCtl], build: (v) => arqModel('sr', v) };

/* ── SR 兩難 ── */
const dilemma = {
  h: 340,
  controls: [range('k', '序號空間大小', 4, 8, 4), range('w', '窗口大小', 2, 4, 3)],
  build({ k, w }) {
    const K = +k, W = +w, ok = W <= K / 2;
    const row = (y, title, from, color) => T(140, y + 16, title, { anchor: 'end' }) + Array.from({ length: 10 }, (_, i) => R(150 + i * 52, y, 46, 24, i % K, { fill: i >= from && i < from + W ? color : 'var(--node)' })).join('');
    const top = row(40, '送端窗口', 0, '#e0a80088');
    return { nodes: [], links: [], steps: [
      { note: `序號只有 0…${K - 1}（會循環），窗口 ${W}。送端送出窗口內 ${W} 個封包。`, extra: top + row(250, '收端窗口', 0, '#2f6fed55'), move: Array.from({ length: W }, (_, i) => ({ path: [[173 + i * 52, 66], [173 + i * 52, 250]], label: `pkt${i % K}` })) },
      { note: '收端全收到，窗口往前滑，回 ACK——但 <b>ACK 全部遺失</b>。', extra: top + row(250, '收端窗口', W, '#2f6fed55') + tag(380, 160, '✕ 所有 ACK 遺失', { color: C.red }), move: Array.from({ length: W }, (_, i) => ({ path: [[173 + i * 52, 250], [173 + i * 52, 180]], label: 'ack', color: C.green, drop: true })) },
      { note: `送端逾時，重傳<b>舊的</b> pkt0。收端此時的窗口包含序號 {${Array.from({ length: W }, (_, i) => (W + i) % K).join(', ')}}。`, extra: top + row(250, '收端窗口', W, '#2f6fed55'), move: [{ path: [[173, 66], [173 + (ok ? 0 : K) * 52, 250]], label: '舊 pkt0', color: C.amber }] },
      { note: ok ? `序號 0 不在收端新窗口內 → 認得出是<b>重複</b>，安全。條件：<b>窗口 ≤ 序號空間 / 2</b>。` : `序號 0 在收端新窗口內 → <b>把舊資料當成新資料收下</b>！收端看不到送端發生什麼，兩種情況行為完全相同。需要 <b>窗口 ≤ 序號空間 / 2</b>。`, extra: top + row(250, '收端窗口', W, '#2f6fed55') + tag(380, 160, ok ? `✔ ${W} ≤ ${K}/2` : `✘ ${W} > ${K}/2：錯誤接收`, { color: ok ? C.green : C.red }) },
    ] };
  },
};

/* ── TCP segment ── */
const segment = {
  h: 330,
  state: () => ({ f: 'seq' }),
  click(v, k) { v.f = k; },
  build({ f }) {
    const info = {
      sp: '來源 / 目的 port：多工分用。', dp: '來源 / 目的 port：多工分用。',
      seq: '<b>sequence number</b>：本段資料第一個 byte 在<b>位元組串流</b>中的編號（數的是 byte，不是 segment）。',
      ack: '<b>acknowledgement number</b>：<b>期望收到的下一個 byte</b> 編號；累積確認。A 旗標 = 1 時有效。',
      len: 'header length：TCP 標頭長度（因為有 options 而可變）。', un: '保留未用。',
      flag: '旗標：<b>C, E</b> 壅塞通知；<b>U</b> 緊急；<b>A</b> ACK 有效；<b>P</b> push；<b>R, S, F</b>：RST、SYN、FIN（連線管理）。',
      win: '<b>receive window</b>：收端還願意收幾個 byte（流量控制）。',
      ck: 'checksum：同 UDP 的 Internet checksum。', urg: 'urgent data pointer。',
      opt: 'options：長度可變（如 MSS 協商）。', data: '應用資料，一段最多 <b>MSS</b> bytes。',
    };
    const x0 = 180, box = (k, x, y, w, label, h = 34) => R(x, y, w, h, label, { key: k, fill: f === k ? '#e0a80066' : 'var(--node)' });
    const extra = T(380, 18, '← 32 bits →') + box('sp', x0, 26, 200, 'source port #') + box('dp', 380, 26, 200, 'dest port #') + box('seq', x0, 60, 400, 'sequence number') + box('ack', x0, 94, 400, 'acknowledgement number')
      + box('len', x0, 128, 56, 'len') + box('un', 236, 128, 44, '—') + box('flag', 280, 128, 100, 'CEUAPRSF') + box('win', 380, 128, 200, 'receive window')
      + box('ck', x0, 162, 200, 'checksum') + box('urg', 380, 162, 200, 'urg data pointer') + box('opt', x0, 196, 400, 'options（長度可變）') + box('data', x0, 230, 400, 'application data', 80)
      + tag(90, 112, '標頭通常\n20 bytes', { to: [178, 112] });
    return { nodes: [], links: [], steps: [{ note: `${info[f]}<br>👆 點任一欄位。`, extra }] };
  },
};

/* ── 序號與 ACK ── */
const seqack = {
  h: 330,
  build() {
    return ladder([{ x: 230, label: '主機 A' }, { x: 530, label: '主機 B' }], [
      { note: "使用者在 A 打了 <b>'C'</b>（1 byte）。A 的下一個序號是 42，期望收到 B 的第 79 號 byte。", msgs: [{ a: 0, b: 1, y: 56, label: "Seq=42, ACK=79, 'C'", dy: 36 }], marks: [{ lane: 0, y: 56, text: "打字 'C'" }] },
      { note: "B 回傳回音 'C'：它的 Seq = 79（正是 A 期望的），ACK = 42 + 1 = <b>43</b>（同時捎帶確認 piggyback）。", msgs: [{ a: 1, b: 0, y: 130, label: "Seq=79, ACK=43, 'C'", color: C.green, dy: 36 }], marks: [{ lane: 1, y: 118, text: "收到 'C' 並回音" }] },
      { note: 'A 確認收到回音：Seq=43、ACK = 79 + 1 = <b>80</b>（沒帶資料）。', msgs: [{ a: 0, b: 1, y: 210, label: 'Seq=43, ACK=80', dy: 36 }] },
      { note: '規則：<b>ACK 號 = 收到的 Seq + 資料長度</b> = 下一個期望的 byte。亂序到達的 segment 怎麼處理，TCP 規格沒規定，由實作決定。' },
    ], { h: 330 });
  },
};

/* ── RTT 估計 ── */
const rtt = {
  h: 320,
  controls: [range('a', 'α', 0.025, 0.5, 0.125, 0.025), range('b', 'β', 0.05, 0.75, 0.25, 0.05)],
  build({ a, b }) {
    const al = +a, be = +b;
    const samples = [100, 106, 98, 120, 104, 180, 130, 110, 102, 96, 140, 108, 100, 104];
    let est = samples[0], dev = 0;
    const rows = samples.map((s, i) => {
      if (i) { dev = (1 - be) * dev + be * Math.abs(s - est); est = (1 - al) * est + al * s; }
      return { i: i + 1, s, est, dev, to: est + 4 * dev };
    });
    const upto = (k) => chart(60, 40, 600, 230, { xmin: 1, xmax: 14, ymin: 50, ymax: 300, xlabel: '第幾個樣本', ylabel: 'ms', yticks: [[100], [200], [300]], xticks: [[1], [5], [10], [14]],
      series: [{ pts: rows.slice(0, k).map((r) => [r.i, r.s]), color: C.gray, label: 'SampleRTT' }, { pts: rows.slice(0, k).map((r) => [r.i, r.est]), color: C.blue, label: 'EstimatedRTT' }, { pts: rows.slice(0, k).map((r) => [r.i, r.to]), color: C.red, dash: true, label: 'TimeoutInterval' }] }).svg;
    return { nodes: [], links: [], steps: [2, 5, 6, 7, 10, 14].map((k) => {
      const r = rows[k - 1], p = rows[k - 2];
      return { note: `第 ${k} 個樣本 SampleRTT = <b>${r.s}</b><br>DevRTT = (1−${be})×${p.dev.toFixed(1)} + ${be}×|${r.s} − ${p.est.toFixed(1)}| = <b>${r.dev.toFixed(1)}</b><br>EstimatedRTT = (1−${al})×${p.est.toFixed(1)} + ${al}×${r.s} = <b>${r.est.toFixed(1)}</b><br>TimeoutInterval = ${r.est.toFixed(1)} + 4×${r.dev.toFixed(1)} = <b>${r.to.toFixed(0)} ms</b>${k === 6 ? '　← RTT 突然暴增，安全邊際跟著拉大' : ''}`, extra: upto(k) };
    }) };
  },
};

/* ── TCP 重傳情境 ── */
const retx = {
  h: 440,
  controls: [ctl('s', '情境', [['lostack', 'ACK 遺失'], ['early', '過早逾時'], ['cum', '累積 ACK 掩護遺失的 ACK'], ['fast', '快速重傳（3 個重複 ACK）']])],
  build({ s }) {
    const lanes = [{ x: 250, label: '主機 A' }, { x: 510, label: '主機 B' }];
    const d = (y, label, extra = {}) => ({ a: 0, b: 1, y, label, color: C.blue, ...extra });
    const a = (y, n, extra = {}) => ({ a: 1, b: 0, y, label: `ACK=${n}`, color: C.green, ...extra });
    const A = (y, text, color) => ({ lane: 0, y, text, color });
    const S = {
      lostack: [
        { note: 'A 送 8 bytes（Seq 92–99）。', msgs: [d(50, 'Seq=92, 8 bytes')], marks: [A(50, '⏱ 啟動')] },
        { note: 'B 回 ACK=100，但<b>遺失</b>。', msgs: [a(100, 100, { lost: true })] },
        { note: '逾時 → 重傳同一段。', msgs: [d(210, 'Seq=92, 8 bytes')], marks: [A(195, '⏰ timeout', C.red)] },
        { note: 'B 發現重複，丟掉資料但再回 ACK=100。', msgs: [a(260, 100)] },
      ],
      early: [
        { note: '連送兩段：92（8 bytes）與 100（20 bytes）。', msgs: [d(50, 'Seq=92, 8 bytes'), d(78, 'Seq=100, 20 bytes')], marks: [A(50, 'SendBase=92')] },
        { note: '兩個 ACK 都回得太慢。', msgs: [a(100, 100, { dy: 120, lp: 0.25 }), a(128, 120, { dy: 120, lp: 0.25 })] },
        { note: '計時器先到期 → <b>只重傳最老的</b> Seq=92。', msgs: [d(180, 'Seq=92, 8 bytes')], marks: [A(170, '⏰ 過早逾時', C.red)] },
        { note: 'ACK 陸續抵達，SendBase 前進到 100、120。Seq=100 <b>不用重傳</b>。', marks: [A(222, 'SendBase=100'), A(250, 'SendBase=120')] },
        { note: 'B 對重複段回累積 ACK=120。', msgs: [a(230, 120, { dy: 90 })] },
      ],
      cum: [
        { note: '送兩段。', msgs: [d(50, 'Seq=92, 8 bytes'), d(78, 'Seq=100, 20 bytes')] },
        { note: 'ACK=100 遺失…', msgs: [a(100, 100, { lost: true })] },
        { note: '…但 ACK=120 及時到達。<b>累積 ACK</b> 代表 120 之前全收到了。', msgs: [a(135, 120)] },
        { note: '<b>不需要任何重傳</b>，直接送下一段 Seq=120。', msgs: [d(200, 'Seq=120, 15 bytes')], marks: [A(190, 'SendBase=120')] },
      ],
      fast: [
        { note: '連續送出 5 段，其中 Seq=100 遺失。', msgs: [d(46, 'Seq=92'), d(70, 'Seq=100', { lost: true, color: C.red }), d(94, 'Seq=120'), d(118, 'Seq=135'), d(142, 'Seq=150')], marks: [A(46, '⏱')] },
        { note: 'B 收到 92 → ACK=100。', msgs: [a(82, 100, { lp: 0.25 })] },
        { note: '後續段落亂序到達，B 每次都重複回 ACK=100（重複 ACK #1）。', msgs: [a(130, 100)], marks: [A(170, 'dup ACK 1')] },
        { note: '重複 ACK #2。', msgs: [a(158, 100)], marks: [A(194, 'dup ACK 2')] },
        { note: '重複 ACK #3 → <b>triple duplicate ACK</b>。', msgs: [a(186, 100)], marks: [A(218, 'dup ACK 3', C.red)] },
        { note: '<b>不等逾時</b>，立刻重傳最小的未確認段 Seq=100。3 段都到了只缺它，幾乎確定是掉了。', msgs: [d(240, 'Seq=100（快速重傳）', { color: C.amber })], marks: [A(390, '（逾時本來\n在這裡才發生）')] },
        { note: 'B 補上缺口，回 ACK 到目前為止的全部。', msgs: [a(292, 165)] },
      ],
    };
    return ladder(lanes, S[s], { h: 440 });
  },
};

/* ── 流量控制 ── */
const flow = {
  h: 300,
  controls: [range('read', '接收端應用每回合讀走幾個單位', 0, 4, 1)],
  build({ read }) {
    const size = 8;
    let buf = 0, rwnd = size, sent = 0;
    const view = (note, move, b, w) => ({
      note, move,
      extra: R(40, 110, 150, 60, '傳送端') + R(470, 60, 250, 170, '', { fill: 'none' }) + T(595, 50, `RcvBuffer = ${size}`, { bold: true })
        + Array.from({ length: size }, (_, i) => R(485 + i * 28, 110, 25, 60, '', { fill: i < b ? C.blue : 'var(--node)' })).join('')
        + T(595, 195, `已緩衝 ${b}　空位 rwnd = ${size - b}`) + T(595, 100, '接收端') + tag(330, 70, `傳送端手上的 rwnd = ${w}`) + arrow(595, 232, 595, 280, { color: C.green }) + T(660, 265, '應用讀取'),
    });
    const steps = [view('TCP 接收端有一塊緩衝區。應用讀得慢、網路送得快時會溢出 → 需要<b>流量控制</b>：收端在標頭的 <b>rwnd</b> 欄位宣告剩餘空間。', [], 0, size)];
    for (let r = 1; r <= 5; r++) {
      const n = Math.min(3, rwnd);
      sent += n;
      buf += n;
      steps.push(view(n ? `第 ${r} 回合：傳送端在途資料不超過 rwnd，送 <b>${n}</b> 個單位。` : `第 ${r} 回合：<b>rwnd = 0，傳送端暫停</b>（仍會送小探測封包等窗口打開）。`, n ? [{ path: [[195, 140], [480, 140]], label: `資料 ×${n}` }] : [], buf, rwnd));
      const got = Math.min(+read, buf);
      buf -= got;
      rwnd = size - buf;
      steps.push(view(`應用讀走 ${got}，收端回 ACK 並宣告 <b>rwnd = ${rwnd}</b>。緩衝區永遠不會溢出。`, [{ path: [[480, 160], [195, 160]], label: `ACK, rwnd=${rwnd}`, color: C.green }], buf, rwnd));
    }
    return { nodes: [], links: [], steps };
  },
};

/* ── 三向交握 / 關閉 ── */
const handshake = {
  h: 300,
  build() {
    const st = (c, s) => tag(120, 270, `Client: ${c}`) + tag(670, 270, `Server: ${s}`);
    const m = (y, label, a, color = C.purple) => [{ a, b: 1 - a, y, label, color, dy: 40 }];
    const model = ladder([{ x: 230, label: '客戶端' }, { x: 530, label: '伺服器' }], [
      { note: '伺服器先 <code>listen</code> 等待；客戶端尚未連線。', extra: st('LISTEN', 'LISTEN') },
      { note: '① 客戶端選初始序號 x，送 <b>SYN=1, Seq=x</b>。', msgs: m(52, 'SYN=1, Seq=x', 0), extra: st('SYNSENT', 'LISTEN') },
      { note: '② 伺服器選初始序號 y，回 <b>SYNACK：SYN=1, Seq=y, ACK=1, ACKnum=x+1</b>。', msgs: m(108, 'SYN=1, Seq=y, ACKnum=x+1', 1), extra: st('SYNSENT', 'SYN RCVD') },
      { note: '③ 客戶端確認伺服器活著，回 <b>ACK=1, ACKnum=y+1</b>，<b>這段可以帶資料</b>。', msgs: m(164, 'ACK=1, ACKnum=y+1', 0), extra: st('ESTAB', 'SYN RCVD') },
      { note: '伺服器收到 → 確認客戶端活著。雙方同意建立連線並交換了起始序號。', extra: st('ESTAB', 'ESTAB') },
    ], { h: 300 });
    return model;
  },
};

const close = {
  h: 420,
  build() {
    const st = (c, s) => tag(120, 395, `Client: ${c}`) + tag(670, 395, `Server: ${s}`);
    const m = (y, label, a, color) => [{ a, b: 1 - a, y, label, color, dy: 36 }];
    return ladder([{ x: 230, label: '客戶端' }, { x: 530, label: '伺服器' }], [
      { note: '雙方都在 ESTAB。連線是全雙工，<b>兩個方向要各自關閉</b>。', extra: st('ESTAB', 'ESTAB') },
      { note: '客戶端 <code>close()</code>，送 <b>FIN=1, seq=x</b>。之後不能再送資料，但還能收。', msgs: m(52, 'FIN=1, seq=x', 0, C.purple), extra: st('FIN_WAIT_1', 'ESTAB') },
      { note: '伺服器回 ACK=x+1。', msgs: m(100, 'ACKnum=x+1', 1, C.green), extra: st('FIN_WAIT_1', 'CLOSE_WAIT') },
      { note: '伺服器<b>仍可繼續送資料</b>。', msgs: m(152, '剩下的資料', 1, C.blue), extra: st('FIN_WAIT_2', 'CLOSE_WAIT') },
      { note: '伺服器送完，也送 <b>FIN=1, seq=y</b>。（FIN 可和 ACK 合併成一段）', msgs: m(204, 'FIN=1, seq=y', 1, C.purple), extra: st('FIN_WAIT_2', 'LAST_ACK') },
      { note: '客戶端回 ACK=y+1，進入 <b>TIMED_WAIT</b>。', msgs: m(256, 'ACKnum=y+1', 0, C.green), extra: st('TIMED_WAIT', 'LAST_ACK') },
      { note: '伺服器收到 ACK → CLOSED。客戶端等 <b>2 × 最大區段存活時間</b>（以防最後的 ACK 遺失需重送）後才 CLOSED。', marks: [{ lane: 0, y: 320, text: '等 2×MSL…' }, { lane: 0, y: 360, text: 'CLOSED' }, { lane: 1, y: 300, text: 'CLOSED' }], extra: st('CLOSED', 'CLOSED') },
    ], { h: 420 });
  },
};

/* ── 壅塞的成因與代價 ── */
const congestion = {
  h: 320,
  controls: [ctl('s', '情境', [['1', '1：無限緩衝區'], ['2a', '2：有限緩衝、掉了才重傳'], ['2b', '2：過早逾時產生多餘副本'], ['3', '3：多段路徑、四個送端']]), range('x', '送端輸入速率 λin（相對於上限）', 0.1, 1, 0.5, 0.05)],
  build({ s, x }) {
    const v = +x, cap = 0.5;
    const lin = v * cap;
    const f = {
      1: (l) => Math.min(l, cap),
      '2a': (l) => l - (l * l * l) / (3 * cap * cap) * 1,
      '2b': (l) => l - (l * l * l) / (2 * cap * cap) * 1,
      3: (l) => { const u = l / cap; return cap * 0.9 * u * Math.exp(1 - Math.min(6, (u / 0.55) ** 2)) * 0.6; },
    }[s];
    const pts = Array.from({ length: 51 }, (_, i) => [(cap * i) / 50, f((cap * i) / 50)]);
    const c = chart(470, 50, 250, 200, { xmax: cap, ymax: cap, xlabel: 'λin（→R/2）', ylabel: '吞吐量 λout', xticks: [[cap, 'R/2']], yticks: [[cap, 'R/2']], series: [{ pts }], dots: [{ x: lin, y: f(lin), label: (f(lin) / cap).toFixed(2) }] });
    const nodes = [H('A', 60, 70), H('B', 60, 250), Rt('R', 230, 160), H('收端', 380, 160)];
    const ls = links([['A', 'R'], ['B', 'R'], ['R', '收端']]);
    const loss = s !== '1' && v > 0.35;
    const q = Math.min(9, Math.round(v ** 3 * 9));
    const qbox = T(230, 95, s === '1' ? '無限緩衝區' : '有限緩衝區') + Array.from({ length: q }, (_, i) => R(262 - i * 10, 190, 8, 24, '', { fill: q > 7 ? C.red : C.blue })).join('');
    if (s === '3') {
      const n3 = [H('A', 60, 50), H('B', 330, 50), H('C', 330, 280), H('D', 60, 280), Rt('r1', 140, 110), Rt('r2', 250, 110), Rt('r3', 250, 220), Rt('r4', 140, 220)];
      const l3 = links([['A', 'r1'], ['B', 'r2'], ['C', 'r3'], ['D', 'r4'], ['r1', 'r2'], ['r2', 'r3'], ['r3', 'r4'], ['r4', 'r1']]);
      const flows = [['A', 'r1', 'r2', 'r3', 'C'], ['B', 'r2', 'r3', 'r4', 'D'], ['C', 'r3', 'r4', 'r1', 'A'], ['D', 'r4', 'r1', 'r2', 'B']];
      const col = [C.red, C.blue, C.green, C.purple];
      return { nodes: n3, links: l3, steps: [
        { note: '四個送端、每條流經過多段路由器，有逾時重傳。', extra: c.svg, move: flows.map((p, i) => ({ path: p, label: 'ABCD'[i], color: col[i] })) },
        { note: v > 0.55 ? '負載高時：某流的封包在<b>第二站被別人的新流量擠掉</b>，第一站花的頻寬和緩衝全部<b>白費</b> → 整體吞吐量崩潰趨近 0。' : '負載低時各流都能通過。把 λin 調大看看。', extra: c.svg + (v > 0.55 ? tag(190, 165, '上游的力氣白花了', { color: C.red }) : ''), move: flows.map((p, i) => ({ path: v > 0.55 ? p.slice(0, 3) : p, label: 'ABCD'[i], color: col[i], drop: v > 0.55 })) },
      ] };
    }
    const note2 = {
      1: `一台路由器、緩衝無限、不重傳。每條連線最多 <b>R/2</b>。${v > 0.8 ? '接近 R/2 時<b>排隊延遲趨近無限大</b>。' : ''}`,
      '2a': `緩衝有限，掉包才重傳 → 傳輸層輸入 λ'in ≥ λin。要達到同樣有效吞吐量得<b>做更多工</b>。`,
      '2b': '送端過早逾時，送出<b>兩份且都送到</b> → 鏈路在搬沒必要的副本，有效吞吐量更低。',
    }[s];
    const extra = c.svg + qbox;
    return { nodes, links: ls, steps: [
      { note: note2, extra, move: ['A', 'B'].map((h) => ({ path: [h, 'R', '收端'], label: h })) },
      { note: s === '1' ? `λin = ${(v / 2).toFixed(2)}R，佇列長度隨負載急遽增加（延遲）。` : loss ? '緩衝滿了 → 掉包 → 重傳，佔掉本來可以送新資料的容量。' : '目前負載低，幾乎不掉包。', extra, move: [{ path: ['A', 'R'], label: 'A', drop: loss }, { path: ['B', 'R', '收端'], label: s === '2b' ? 'B 副本' : 'B', color: s === '2b' ? C.amber : C.blue }] },
      ...(s === '1' ? [] : [{ note: '重傳的封包再走一次。', extra, move: [{ path: ['A', 'R', '收端'], label: '重傳', color: C.amber }, ...(s === '2b' ? [{ path: ['B', 'R', '收端'], label: 'B 重複', color: C.red, delay: 0.3 }] : [])] }]),
    ] };
  },
};

/* ── 壅塞控制做法 / ECN ── */
const ecn = {
  h: 260,
  controls: [ctl('m', '做法', [['e2e', 'End-end（TCP 傳統做法）'], ['ecn', 'Network-assisted：ECN']])],
  build({ m }) {
    const nodes = [H('來源', 60, 120), Rt('R1', 240, 120), Rt('壅塞路由器', 440, 120), H('目的', 690, 120)];
    const ls = chain(nodes.map((n) => n.id));
    const q = Array.from({ length: 6 }, (_, i) => R(375 - i * 11, 70, 9, 24, '', { fill: C.red })).join('') + T(350, 60, '佇列快滿');
    if (m === 'e2e') return { nodes, links: ls, steps: [
      { note: '網路<b>不給任何明確回饋</b>。', extra: q, move: [{ path: ['來源', 'R1', '壅塞路由器'], label: '資料' }] },
      { note: '封包掉了。', extra: q, move: [{ path: ['R1', '壅塞路由器'], label: '資料', drop: true }] },
      { note: '端系統從<b>遺失與延遲推測</b>壅塞，自己降速。', extra: q + tag(150, 200, '沒等到 ACK → 一定塞車了'), hl: ['來源'] },
    ] };
    return { nodes, links: ls, steps: [
      { note: '來源送出 IP datagram，IP 標頭 ToS 欄位 <b>ECN=10</b>（支援 ECN）。', extra: q, move: [{ path: ['來源', 'R1'], label: 'ECN=10' }] },
      { note: '壅塞路由器<b>不丟封包</b>，改標成 <b>ECN=11</b>。', extra: q + tag(440, 190, '在 IP 標頭做記號', { to: [440, 140] }), move: [{ path: ['R1', '壅塞路由器'], label: 'ECN=10' }, { path: ['壅塞路由器', '目的'], label: 'ECN=11', color: C.red, delay: 0.5 }] },
      { note: '目的端在回傳的 TCP ACK 設 <b>ECE=1</b>。', extra: q, move: [{ path: ['目的', '壅塞路由器', 'R1', '來源'], label: 'ACK ECE=1', color: C.amber }] },
      { note: '來源收到後降速。ECN 同時用到 <b>IP 標頭</b>（ECN bits）與 <b>TCP 標頭</b>（C、E bits）。', extra: q, hl: ['來源'] },
    ] };
  },
};

/* ── cwnd：slow start / CA / fast recovery ── */
const cwnd = {
  h: 340,
  controls: [ctl('v', 'TCP 版本', [['reno', 'Reno'], ['tahoe', 'Tahoe']]), ctl('e1', '第一次掉包（第 8 回合）', [['dup', '3 個重複 ACK'], ['to', 'Timeout'], ['no', '不掉包']]), ctl('e2', '第二次掉包（第 15 回合）', [['to', 'Timeout'], ['dup', '3 個重複 ACK'], ['no', '不掉包']]), range('th', '初始 ssthresh (MSS)', 4, 32, 8)],
  build({ v, e1, e2, th }) {
    let w = 1, ss = +th;
    const rows = [];
    for (let r = 1; r <= 22; r++) {
      const ev = r === 8 ? e1 : r === 15 ? e2 : 'no';
      const phase = w < ss ? 'ss' : 'ca';
      rows.push({ r, w, ss, ev, phase });
      if (ev === 'to') { ss = Math.max(2, Math.floor(w / 2)); w = 1; }
      else if (ev === 'dup') { ss = Math.max(2, Math.floor(w / 2)); w = v === 'reno' ? ss : 1; }
      else w = w < ss ? Math.min(w * 2, ss) : w + 1;
    }
    const ymax = Math.max(16, ...rows.map((x) => x.w)) + 2;
    const draw = (k) => {
      const part = rows.slice(0, k);
      const c = chart(60, 40, 650, 250, { xmin: 1, xmax: 22, ymax, xlabel: '傳輸回合 (RTT)', ylabel: 'cwnd (MSS)', xticks: [1, 4, 8, 12, 15, 18, 22].map((t) => [t]), yticks: [0, 4, 8, 12, 16].map((t) => [t]),
        series: [{ pts: part.map((x) => [x.r, x.w]), color: C.blue, label: 'cwnd' }, { pts: part.flatMap((x) => [[x.r - 0.5, x.ss], [x.r + 0.5, x.ss]]).map(([a, b]) => [Math.max(1, Math.min(22, a)), b]), color: C.red, dash: true, label: 'ssthresh' }],
        dots: part.map((x) => ({ x: x.r, y: x.w, color: x.ev !== 'no' ? C.red : x.phase === 'ss' ? C.amber : C.green, label: x.ev === 'to' ? '✕ timeout' : x.ev === 'dup' ? '✕ 3 dup' : '' })) });
      return c.svg + tag(450, 22, '橘點 = slow start（倍增）　綠點 = congestion avoidance（+1）');
    };
    const noteOf = (x, i) => {
      const nx = rows[i + 1];
      if (x.ev === 'to') return `回合 ${x.r}：<b>Timeout</b>！ssthresh = cwnd/2 = ${nx.ss}，<b>cwnd = 1 MSS</b>，回到 slow start。`;
      if (x.ev === 'dup') return `回合 ${x.r}：<b>3 個重複 ACK</b>。ssthresh = ${nx.ss}，${v === 'reno' ? `Reno 快速復原：cwnd <b>減半</b>到 ${nx.w}（FSM 中先設 ssthresh+3），直接進 congestion avoidance。` : 'Tahoe 不分事件，cwnd 一律降回 <b>1 MSS</b>。'}`;
      return x.phase === 'ss' ? `回合 ${x.r}：slow start，cwnd = ${x.w}。每收到一個 ACK 加 1 MSS → <b>每 RTT 加倍</b>。` : `回合 ${x.r}：congestion avoidance，cwnd = ${x.w}。每 RTT <b>加 1 MSS</b>（每個 ACK 加 MSS×MSS/cwnd）。`;
    };
    return { nodes: [], links: [], steps: rows.map((x, i) => ({ note: noteOf(x, i), extra: draw(i + 1), hold: x.ev !== 'no' ? 2200 : 350, dur: 100 })) };
  },
};

const slowstart = {
  h: 400,
  build() {
    const lanes = [{ x: 230, label: '主機 A' }, { x: 530, label: '主機 B' }];
    const steps = [];
    let y = 46;
    for (const [n, name] of [[1, '一'], [2, '兩'], [4, '四']]) {
      steps.push({ note: `第 ${Math.log2(n) + 1} 個 RTT：cwnd = ${n} MSS，送出<b>${name}個</b> segment。`, msgs: Array.from({ length: n }, (_, i) => ({ a: 0, b: 1, y: y + i * 9, dy: 32, label: i === 0 ? `${n} 段` : '' })), marks: [{ lane: 0, y, text: `cwnd=${n}` }] });
      y += 36 + n * 4;
      steps.push({ note: `收到 ${n} 個 ACK，每個讓 cwnd +1 → 下一回合 cwnd = <b>${n * 2}</b>。「慢啟動」其實是<b>指數成長</b>。`, msgs: Array.from({ length: n }, (_, i) => ({ a: 1, b: 0, y: y + i * 9, dy: 32, label: i === 0 ? 'ACK' : '', color: C.green })) });
      y += 44 + n * 5;
    }
    return ladder(lanes, steps, { h: 400 });
  },
};

const tcpfsm = {
  h: 360,
  controls: [ctl('ev', '走一次典型流程', [['all', '逐步播放']])],
  build() {
    const P = { ss: [150, 110, 'slow start'], ca: [610, 110, 'congestion\navoidance'], fr: [380, 290, 'fast recovery'] };
    const draw = (cur, edge) => {
      const e = (a, b, off, id) => { const [x1, y1] = P[a], [x2, y2] = P[b]; const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len; return arrow(x1 + ux * 60 - uy * off, y1 + uy * 60 + ux * off, x2 - ux * 60 - uy * off, y2 - uy * 60 + ux * off, { color: edge === id ? C.amber : C.gray, width: edge === id ? 4 : 1.4 }); };
      return e('ss', 'ca', -14, 'ss-ca') + e('ca', 'ss', -14, 'ca-ss') + e('ss', 'fr', 14, 'ss-fr') + e('fr', 'ss', 14, 'fr-ss') + e('ca', 'fr', 14, 'ca-fr') + e('fr', 'ca', 14, 'fr-ca')
        + T(380, 82, 'cwnd ≥ ssthresh') + T(380, 140, 'timeout') + T(190, 230, '3 dup / timeout', { cls: 'sub' }) + T(580, 230, '3 dup ↓　新 ACK ↑', { cls: 'sub' })
        + Object.entries(P).map(([k, [x, y, n]]) => `<circle cx="${x}" cy="${y}" r="56" style="fill:${cur === k ? '#e0a80066' : 'var(--node)'};stroke:${cur === k ? C.amber : 'var(--line)'};stroke-width:2.5"/>` + n.split('\n').map((s, i) => T(x, y + 4 + i * 15, s, { bold: true })).join('')).join('');
    };
    const s = (cur, edge, note, act) => ({ note, extra: draw(cur, edge) + tag(380, 30, act) });
    return { nodes: [], links: [], steps: [
      s('ss', '', '連線開始。', '起始：cwnd = 1 MSS, ssthresh = 64 KB'),
      s('ss', '', '每個新 ACK：cwnd += MSS。', '新 ACK → cwnd = cwnd + MSS'),
      s('ca', 'ss-ca', 'cwnd 超過 ssthresh → 改線性成長。', '新 ACK → cwnd += MSS × (MSS / cwnd)'),
      s('fr', 'ca-fr', '收到第 3 個重複 ACK → 重傳遺失段，進快速復原。', 'ssthresh = cwnd/2, cwnd = ssthresh + 3'),
      s('fr', '', '快速復原中每多一個重複 ACK，cwnd += MSS。', '重複 ACK → cwnd = cwnd + MSS'),
      s('ca', 'fr-ca', '收到新 ACK → 回到 congestion avoidance。', '新 ACK → cwnd = ssthresh'),
      s('ss', 'ca-ss', '任何狀態發生 timeout 都回到 slow start。', 'timeout → ssthresh = cwnd/2, cwnd = 1 MSS'),
    ] };
  },
};

/* ── CUBIC ── */
const cubic = {
  h: 300,
  build() {
    const Wm = 20, K = Math.cbrt((Wm * 0.5) / 0.4);
    const reno = [], cub = [];
    for (let t = 0; t <= 20.001; t += 0.1) {
      const tr = t % 10;
      reno.push([t, Math.min(Wm, Wm / 2 + tr)]);
      const tc = t % (K * 2);
      cub.push([t, Math.min(Wm * 1.25, Wm + 0.4 * (tc - K) ** 3)]);
    }
    const draw = (k) => chart(60, 40, 640, 210, { xmax: 20, ymax: 26, xlabel: '時間', ylabel: '擁塞窗口', yticks: [[10, 'Wmax/2'], [20, 'Wmax']],
      series: [{ pts: reno.slice(0, k), color: C.red, label: 'TCP Reno' }, { pts: cub.slice(0, k), color: C.blue, label: 'TCP CUBIC', dash: true }] }).svg;
    return { nodes: [], links: [], steps: [
      { note: 'Wmax = 上次掉包時的窗口。瓶頸鏈路狀況大概沒變多少 → 掉包後應該<b>快點回到 Wmax 附近，再小心試探</b>。', extra: draw(40) },
      { note: 'CUBIC 的窗口是「目前時間與 K（預計回到 Wmax 的時刻）距離的<b>三次方</b>」的函數：離 K 遠時增很快，接近 K 時很保守。', extra: draw(72) + tag(420, 70, '在 Wmax 附近走平') },
      { note: '曲線下面積（傳的資料量）比 Reno 大。CUBIC 是 Linux 預設、熱門網站最常用的 TCP。', extra: draw(201) },
    ] };
  },
};

/* ── 瓶頸與延遲型控制 ── */
const bottleneck = {
  h: 300,
  controls: [range('w', 'cwnd（在途封包數）', 1, 16, 4)],
  build({ w }) {
    const W = +w, bdp = 6, q = Math.max(0, W - bdp);
    const rttv = 1 + q / bdp, thr = Math.min(W, bdp) / bdp;
    const nodes = [H('來源', 60, 90), Rt('瓶頸', 360, 90), H('目的', 690, 90)];
    const extra = Array.from({ length: Math.min(q, 10) }, (_, i) => R(310 - i * 12, 110, 10, 22, '', { fill: C.red })).join('') + T(270, 150, `瓶頸佇列 ${q}`)
      + meter(120, 190, 220, thr, `吞吐量 ${(thr * 100).toFixed(0)}%`, C.green) + meter(420, 190, 220, rttv / 3, `RTT = ${rttv.toFixed(2)} × RTTmin`, rttv > 1.5 ? C.red : C.blue)
      + tag(380, 250, W < bdp ? '管子沒裝滿 → 增加 cwnd' : W <= bdp + 2 ? '剛好裝滿、幾乎不排隊 ✔（理想點）' : '再送更多只會排隊：吞吐量不變、RTT 上升', { color: W < bdp ? C.blue : W <= bdp + 2 ? C.green : C.red });
    return { nodes, links: chain(['來源', '瓶頸', '目的']), steps: [
      { note: 'TCP（Reno、CUBIC）一直加速到某台路由器的輸出佇列掉包為止——那條就是<b>瓶頸鏈路</b>。瓶頸滿載後，<b>加快送速不會增加端到端吞吐量，只會增加 RTT</b>。目標：「管子剛好裝滿，但不要更滿」。', extra, move: Array.from({ length: Math.min(W, 6) }, (_, i) => ({ path: ['來源', '瓶頸', '目的'], label: '■', delay: i * 0.07 })) },
      { note: '<b>Delay-based</b> 做法：記錄 RTTmin；沒壅塞時吞吐量應為 cwnd/RTTmin。實測吞吐量 = 上個 RTT 送的 bytes / RTTmeasured。很接近 → cwnd 線性增加；差很多 → 線性減少。<b>不必靠掉包</b>（Google BBR）。', extra },
    ] };
  },
};

/* ── 公平性 ── */
const fair = {
  h: 360,
  controls: [range('a', '連線 1 起始速率', 0.05, 0.95, 0.8, 0.05), range('b', '連線 2 起始速率', 0.05, 0.95, 0.1, 0.05)],
  build({ a, b }) {
    let x = +a, y = +b;
    const pts = [[x, y]], notes = ['兩條 TCP 共享容量 R 的瓶頸。起點不公平。理想是落在<b>均分線</b>上。'];
    for (let k = 0; k < 6; k++) {
      const d = Math.max(0, (1 - x - y) / 2);
      x += d; y += d; pts.push([x, y]);
      notes.push(`<b>加法遞增</b>：兩邊各加同量，沿<b>斜率 1</b> 往上，直到碰到容量線。（差距 ${Math.abs(x - y).toFixed(3)}）`);
      x /= 2; y /= 2; pts.push([x, y]);
      notes.push(`掉包 → <b>乘法遞減</b>：各自減半，朝原點縮。<b>差距也減半</b> → ${Math.abs(x - y).toFixed(3)}。`);
    }
    const draw = (k) => chart(230, 30, 290, 290, { xmax: 1, ymax: 1, xlabel: '連線 1 吞吐量', ylabel: '連線 2 吞吐量', xticks: [[1, 'R']], yticks: [[1, 'R']],
      series: [{ pts: [[0, 0], [0.75, 0.75]], color: C.green, dash: true }, { pts: [[0, 1], [1, 0]], color: C.red, dash: true }, { pts: pts.slice(0, k + 1), color: C.blue }],
      dots: [{ x: pts[k][0], y: pts[k][1], label: `(${pts[k][0].toFixed(2)}, ${pts[k][1].toFixed(2)})` }] }).svg + tag(620, 90, '綠虛線：均分', { color: C.green }) + tag(620, 130, '紅虛線：x + y = R', { color: C.red });
    return { nodes: [], links: [], steps: pts.map((_, k) => ({ note: k === pts.length - 1 ? '收斂到均分線附近：<b>AIMD 是公平的</b>（理想假設：RTT 相同、連線數固定、都在 congestion avoidance）。' : notes[k], extra: draw(k), dur: 500, hold: 700 })) };
  },
};

const parallel = {
  h: 250,
  controls: [range('m', '新應用開幾條 TCP 連線', 1, 11, 1)],
  build({ m }) {
    const n = +m, total = 9 + n, share = n / total;
    const bar = Array.from({ length: total }, (_, i) => R(60 + (i * 640) / total, 90, 640 / total - 2, 50, i < 9 ? '舊' : '新', { fill: i < 9 ? 'var(--node)' : C.amber })).join('');
    return { nodes: [], links: [], steps: [{ note: `瓶頸速率 R 上已有 9 條連線。TCP 公平是<b>以連線為單位</b>：新應用開 ${n} 條 → 拿到 ${n}R/${total} ≈ <b>${(share * 100).toFixed(0)}%</b>。瀏覽器常這樣做。<br>另外 UDP 應用（影音）不受壅塞控制節流，而網路上<b>沒有「警察」</b>強制公平。`, extra: T(380, 70, '瓶頸鏈路 R 的分配', { bold: true }) + bar + meter(230, 190, 300, share, `新應用取得 ${(share * 100).toFixed(0)}% 頻寬`, C.amber) }] };
  },
};

/* ── QUIC ── */
const quic = {
  h: 360,
  controls: [ctl('s', '握手方式', [['tcp', 'TCP + TLS'], ['quic', 'QUIC (over UDP)']])],
  build({ s }) {
    const lanes = [{ x: 230, label: '客戶端' }, { x: 530, label: '伺服器' }];
    const m = (y, label, a, color = C.purple) => [{ a, b: 1 - a, y, label, color }];
    if (s === 'quic') return ladder(lanes, [
      { note: 'QUIC 在<b>一次握手</b>中同時完成：可靠性、壅塞控制狀態、認證、加密。', msgs: m(52, 'QUIC 握手 (含 TLS)', 0) },
      { note: '1 個 RTT 完成。', msgs: m(106, '握手回應', 1) },
      { note: '立刻送資料。一條 QUIC 連線內可<b>多工多個串流</b>，各自可靠傳輸與加密，共用壅塞控制 → 沒有 HOL blocking。', msgs: m(160, '資料', 0, C.blue), marks: [{ lane: 0, y: 160, text: '只花 1 RTT' }] },
    ], { h: 360 });
    return ladder(lanes, [
      { note: '第 1 次握手（傳輸層 TCP）。', msgs: m(52, 'TCP SYN', 0) },
      { note: '', msgs: m(94, 'SYNACK', 1) },
      { note: '第 2 次握手（安全 TLS），要等 TCP 建好才能開始。', msgs: m(140, 'TLS hello', 0, C.teal) },
      { note: '', msgs: m(182, 'TLS 回應', 1, C.teal) },
      { note: '<b>兩次串接的握手</b>之後才能送資料。', msgs: m(232, '資料', 0, C.blue), marks: [{ lane: 0, y: 232, text: '花了 2 RTT' }] },
    ], { h: 360 });
  },
};

export default {
  'ch3-logical': logical, 'ch3-demux': demux, 'ch3-udp': udpseg, 'ch3-checksum': checksum, 'ch3-rdt': rdt, 'ch3-fsm': fsm,
  'ch3-rdt3': rdt3, 'ch3-util': util, 'ch3-gbn': gbn, 'ch3-sr': sr, 'ch3-dilemma': dilemma, 'ch3-segment': segment, 'ch3-seqack': seqack,
  'ch3-rtt': rtt, 'ch3-retx': retx, 'ch3-flow': flow, 'ch3-handshake': handshake, 'ch3-close': close, 'ch3-congestion': congestion,
  'ch3-ecn': ecn, 'ch3-slowstart': slowstart, 'ch3-cwnd': cwnd, 'ch3-tcpfsm': tcpfsm, 'ch3-cubic': cubic, 'ch3-bottleneck': bottleneck,
  'ch3-fair': fair, 'ch3-parallel': parallel, 'ch3-quic': quic,
};
