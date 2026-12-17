import { C, T, R, L, table, rng } from '../engine.js';
import { H, Rt, Sv, B, links, chain, ctl, range, tag, arrow, ladder, chart, meter } from './kit.js';

/* ── 應用架構 ── */
const arch = {
  h: 340,
  controls: [ctl('a', '架構', [['cs', 'Client-Server'], ['p2p', 'Peer-to-Peer']]), range('n', '使用者數', 2, 6, 3)],
  build({ a, n }) {
    const N = +n;
    const pos = Array.from({ length: N }, (_, i) => [380 + 280 * Math.cos((i / N) * 6.283 + 0.5), 170 + 125 * Math.sin((i / N) * 6.283 + 0.5)]);
    const peers = pos.map(([x, y], i) => H(`P${i + 1}`, x, y, a === 'cs' ? { label: `C${i + 1}` } : {}));
    if (a === 'cs') {
      const nodes = [Sv('伺服器', 380, 170, { sub: '固定 IP、全天開機' }), ...peers];
      const ls = links(peers.map((p) => [p.id, '伺服器']));
      return { nodes, links: ls, steps: [
        { note: '<b>伺服器</b>：永遠開機、固定 IP、常放在資料中心以便擴充。<b>客戶端</b>：可能斷斷續續連線、IP 會變。', hl: ['伺服器'] },
        { note: '客戶端<b>只跟伺服器通訊</b>，彼此不直接溝通。例：HTTP、IMAP、FTP。', move: peers.map((p) => ({ path: [p.id, '伺服器'], label: '請求' })) },
        { note: `伺服器要送出 <b>${N} 份</b>：使用者越多，負擔線性增加。`, move: peers.map((p) => ({ path: ['伺服器', p.id], label: '回應', color: C.green })), extra: tag(380, 250, `伺服器上傳負擔 ×${N}`) },
      ] };
    }
    const ls = [];
    peers.forEach((p, i) => peers.slice(i + 1).forEach((q) => ls.push({ a: p.id, b: q.id, dash: true })));
    return { nodes: peers, links: ls, steps: [
      { note: '<b>沒有</b>永遠開機的伺服器，任意端系統直接互相通訊。', extra: tag(380, 170, '每個 peer 既是客戶端也是伺服器') },
      { note: 'peer 向別人要服務，同時也<b>提供服務</b>。', move: peers.map((p, i) => ({ path: [p.id, peers[(i + 1) % N].id], label: '區塊', color: C.green })) },
      { note: `<b>自我擴充性 (self-scalability)</b>：新 peer 帶來新需求，也帶來新的上傳能力。缺點：peer 時常上下線、IP 會變，<b>管理複雜</b>。例：BitTorrent。`, move: peers.map((p, i) => ({ path: [p.id, peers[(i + N - 1) % N].id], label: '區塊' })), extra: tag(380, 170, `${N} 個 peer = ${N} 份上傳能力`) },
    ] };
  },
};

/* ── Socket 與行程定址 ── */
const socket = {
  h: 360,
  controls: [ctl('p', '目的 port', [['80', '80 (HTTP 伺服器)'], ['25', '25 (郵件伺服器)']])],
  build({ p }) {
    const web = p === '80';
    const proc = (x, y, name, port, on) => R(x, y, 130, 38, name, { fill: on ? '#e0a80055' : 'var(--node)', rx: 18 }) + R(x + 45, y + 38, 40, 16, port, { fill: C.amber, stroke: C.amber, color: '#fff', size: 10 });
    const host = (hl) => R(40, 30, 220, 290, '', { fill: 'none' }) + R(470, 30, 250, 290, '', { fill: 'none' }) + T(150, 340, '客戶端主機', { bold: true }) + T(595, 340, '140.124.13.108', { bold: true })
      + proc(85, 50, '瀏覽器行程', 'socket', false) + proc(530, 50, '網頁伺服器', ':80', hl && web) + proc(530, 130, '郵件伺服器', ':25', hl && !web)
      + R(60, 210, 180, 90, '') + R(490, 210, 210, 90, '') + T(150, 260, '傳輸層以下（OS 控制）') + T(595, 260, '傳輸層以下（OS 控制）')
      + T(380, 90, '↑ 應用開發者控制', { cls: 'sub' }) + T(380, 200, 'socket = 行程與傳輸層之間的「門」', { cls: 'sub' }) + L(240, 280, 490, 280, { width: 3 }) + T(365, 298, 'Internet');
    const dst = web ? 89 : 169;
    return { nodes: [], links: [], steps: [
      { note: `行程要收訊息必須有<b>識別碼 = IP 位址 + port 號</b>。只有 IP 不夠：同一台主機上有很多行程。`, extra: host(false) + tag(365, 140, '兩個行程、同一個 IP') },
      { note: '送端行程把訊息<b>推出門（socket）</b>，交給傳輸層。', extra: host(false), move: [{ path: [[150, 89], [150, 230]], label: '訊息' }] },
      { note: `封包帶著目的 IP 140.124.13.108 與 port <b>${p}</b> 穿過網路。`, extra: host(false), move: [{ path: [[150, 230], [150, 280], [595, 280], [595, 240]], label: `:${p}` }] },
      { note: `收端傳輸層看 <b>port ${p}</b>，把訊息送進對的行程（${web ? '網頁' : '郵件'}伺服器）。應用層靠傳輸層送到對方的門口。`, extra: host(true), move: [{ path: [[595, 240], web ? [595, 215] : [595, 215], [500, 215], [500, dst], [530, dst]], label: '訊息', color: C.green }] },
    ] };
  },
};

/* ── TCP 與 UDP 服務 ── */
const transport = {
  h: 380,
  controls: [ctl('p', '傳輸協定', [['tcp', 'TCP'], ['udp', 'UDP']])],
  build({ p }) {
    const lanes = [{ x: 220, label: '傳送行程' }, { x: 540, label: '接收行程' }];
    if (p === 'udp') return ladder(lanes, [
      { note: '<b>UDP：不用建立連線</b>，直接送。', msgs: [{ a: 0, b: 1, y: 50, label: '資料 1' }] },
      { note: '資料 2 在路上遺失。UDP <b>不偵測、不重傳</b>。', msgs: [{ a: 0, b: 1, y: 95, label: '資料 2', lost: true, color: C.red }] },
      { note: '資料 3 照送。', msgs: [{ a: 0, b: 1, y: 140, label: '資料 3' }], marks: [{ lane: 1, y: 170, text: '收到 1、3（少了 2）', color: C.red }] },
      { note: 'UDP <b>不提供</b>：可靠性、流量控制、壅塞控制、時間保證、吞吐量保證、安全、連線建立。好處：快、簡單、不受限速。' },
    ], { h: 380 });
    return ladder(lanes, [
      { note: '<b>TCP：連線導向</b>，先握手建立連線。', msgs: [{ a: 0, b: 1, y: 46, label: 'SYN', color: C.purple }] },
      { note: '伺服器同意。', msgs: [{ a: 1, b: 0, y: 82, label: 'SYNACK', color: C.purple }] },
      { note: '送資料 1，對方確認。', msgs: [{ a: 0, b: 1, y: 120, label: '資料 1' }] },
      { note: 'ACK。', msgs: [{ a: 1, b: 0, y: 154, label: 'ACK', color: C.green }] },
      { note: '資料 2 遺失。', msgs: [{ a: 0, b: 1, y: 192, label: '資料 2', lost: true, color: C.red }] },
      { note: '等不到確認 → <b>重傳</b>。', msgs: [{ a: 0, b: 1, y: 250, label: '資料 2 (重傳)' }], marks: [{ lane: 0, y: 250, text: '逾時' }] },
      { note: '收端依序拿到全部資料：<b>可靠傳輸</b>。另有<b>流量控制</b>（不淹沒收端）、<b>壅塞控制</b>（網路忙時降速）。不提供：時間、最低吞吐量、安全。', msgs: [{ a: 1, b: 0, y: 290, label: 'ACK', color: C.green }], marks: [{ lane: 1, y: 330, text: '收到 1、2 ✔' }] },
    ], { h: 380 });
  },
};

/* ── TLS ── */
const tls = {
  h: 300,
  controls: [ctl('s', '有沒有用 TLS', [['no', '原始 TCP socket'], ['yes', 'TCP + TLS']])],
  build({ s }) {
    const sec = s === 'yes';
    const nodes = [H('客戶端', 70, 90), Rt('R1', 280, 90), Rt('R2', 480, 90), Sv('伺服器', 690, 90), H('竊聽者', 380, 230, { color: C.red })];
    const ls = [...chain(['客戶端', 'R1', 'R2', '伺服器']), { a: 'R1', b: '竊聽者', dash: true }];
    const stack = (x) => R(x - 55, 160, 110, 30, '應用程式') + (sec ? R(x - 55, 192, 110, 30, 'TLS 函式庫', { fill: '#1d9a6c44' }) : '') + R(x - 55, sec ? 224 : 192, 110, 30, 'TCP socket');
    const x = sec ? '#9f$k2@!x' : 'pwd=1234';
    return { nodes, links: ls, steps: [
      { note: sec ? '<b>TLS 在應用層實作</b>：程式把明文交給 TLS 函式庫，TLS 再用 TCP。' : '原始 TCP / UDP socket <b>沒有加密</b>。', extra: stack(80) + stack(680) },
      { note: sec ? '出主機前已加密。' : '密碼以<b>明文</b>送進網路。', extra: stack(80) + stack(680), move: [{ path: ['客戶端', 'R1', 'R2'], label: x, color: sec ? C.green : C.red }] },
      { note: sec ? '竊聽者只看到亂碼。TLS 提供<b>加密、資料完整性、端點認證</b>。' : '路徑上任何人都能<b>直接看到密碼</b>。', extra: stack(80) + stack(680) + tag(380, 280, sec ? '看得到、看不懂' : '看到了：pwd=1234', { color: sec ? C.green : C.red }), move: [{ path: ['R1', '竊聽者'], label: x, color: C.red }, { path: ['R2', '伺服器'], label: x, color: sec ? C.green : C.red }] },
    ] };
  },
};

/* ── HTTP 連線模式 ── */
const http = {
  h: 640,
  controls: [ctl('m', '連線模式', [['np', 'Non-persistent (HTTP/1.0)'], ['p', 'Persistent（不用 pipelining）'], ['pl', 'Persistent + pipelining']]), range('n', '網頁內引用的物件數', 1, 3, 2)],
  build({ m, n }) {
    const N = +n, D = 24;
    let y = 46;
    const steps = [];
    const msg = (a, label, color, lost) => ({ a, b: 1 - a, y, label, color, dy: D });
    const push = (note, msgs, marks) => { steps.push({ note, msgs, marks }); y += D + 4; };
    const connect = (who) => {
      push(`${who}：送 TCP 連線請求（第 1 個 RTT 開始）。`, [msg(0, 'SYN', C.purple)]);
      push('伺服器接受連線。<b>RTT = 一個小封包從客戶端到伺服器再回來的時間</b>。', [msg(1, 'SYNACK', C.purple)]);
    };
    const get = (name) => {
      push(`送 HTTP 請求要 ${name}（第 3 段握手的 ACK 一起帶過去）。`, [msg(0, `GET ${name}`)]);
      push(`伺服器回傳 ${name}（另需檔案傳輸時間）。`, [msg(1, name, C.green)]);
    };
    if (m === 'np') {
      connect('網頁本體'); get('HTML');
      steps.at(-1).note += ' 之後<b>伺服器關閉 TCP 連線</b>。';
      for (let i = 1; i <= N; i++) { connect(`圖 ${i} 要<b>重新</b>建立連線`); get(`圖${i}`); }
    } else {
      connect('只建一次連線'); get('HTML');
      if (m === 'p') for (let i = 1; i <= N; i++) get(`圖${i}`);
      else {
        push('瀏覽器一解析到引用物件，<b>不等回應就連續送出</b>所有請求（pipelining）。', Array.from({ length: N }, (_, i) => ({ a: 0, b: 1, y: y + i * 9, dy: D, label: i === N - 1 ? `GET 圖1…${N}` : '' })));
        y += N * 9;
        push('伺服器依序回傳；所有引用物件<b>最少只花 1 個 RTT</b>。', Array.from({ length: N }, (_, i) => ({ a: 1, b: 0, y: y + i * 9, dy: D, label: i === N - 1 ? '全部物件' : '', color: C.green })));
      }
    }
    const rtt = m === 'np' ? 2 * (N + 1) : m === 'p' ? 2 + N : 3;
    steps.push({
      note: `總時間 = <b>${rtt} 個 RTT</b> + 傳輸時間。${m === 'np' ? '每個物件 = 2RTT + 檔案傳輸時間，還要付每條連線的 OS 開銷（瀏覽器常開多條平行連線緩解）。' : m === 'p' ? '1 (連線) + 1 (HTML) + 每個物件 1 RTT。' : '1 (連線) + 1 (HTML) + 1 (所有物件)。'}`,
      tables: [table('比較（不含傳輸時間、不開平行連線）', ['模式', 'RTT 數'], [['Non-persistent', 2 * (N + 1)], ['Persistent', 2 + N], ['Persistent + pipelining', 3]], [['np', 'p', 'pl'].indexOf(m)])],
    });
    return ladder([{ x: 250, label: '瀏覽器' }, { x: 510, label: 'Web 伺服器' }], steps, { h: Math.max(330, y + 40) });
  },
};

/* ── HTTP 訊息格式 ── */
const message = {
  h: 330,
  controls: [ctl('t', '訊息類型', [['req', 'Request 請求'], ['res', 'Response 回應']])],
  state: () => ({ line: 0 }),
  click(v, k) { v.line = +k; },
  build({ t, line }) {
    const rows = t === 'req' ? [
      ['GET /index.html HTTP/1.1\\r\\n', C.purple, '<b>請求列 (request line)</b>：方法 sp URL sp 版本 cr lf。方法：GET、POST、HEAD、PUT。'],
      ['Host: www-net.cs.umass.edu\\r\\n', C.blue, '<b>Host</b> 標頭：要找哪台主機（Web cache 需要）。'],
      ['User-Agent: Firefox/3.6.10\\r\\n', C.blue, '瀏覽器類型，伺服器可回不同版本。'],
      ['Accept: text/html,application/xhtml+xml\\r\\n', C.blue, '可接受的內容類型。'],
      ['Accept-Language: en-us,en;q=0.5\\r\\n', C.blue, '偏好語言。'],
      ['Connection: keep-alive\\r\\n', C.blue, '要求保持連線（persistent）。'],
      ['\\r\\n', C.red, '<b>空行 (cr lf)</b>：標頭結束。之後是 entity body（GET 為空；POST 放表單資料）。'],
    ] : [
      ['HTTP/1.1 200 OK\\r\\n', C.purple, '<b>狀態列 (status line)</b>：版本、狀態碼、狀態詞。'],
      ['Date: Sun, 26 Sep 2010 20:09:20 GMT\\r\\n', C.blue, '回應產生時間。'],
      ['Server: Apache/2.0.52 (CentOS)\\r\\n', C.blue, '伺服器軟體。'],
      ['Last-Modified: Tue, 30 Oct 2007 17:00:02 GMT\\r\\n', C.blue, '物件最後修改時間（Conditional GET 用得到）。'],
      ['Content-Length: 2652\\r\\n', C.blue, '資料長度 (bytes)。'],
      ['Content-Type: text/html; charset=ISO-8859-1\\r\\n', C.blue, '資料類型。'],
      ['\\r\\n', C.red, '<b>空行</b>：標頭結束。'],
      ['data data data data data ...', C.green, '<b>實體本體</b>：要求的 HTML 檔案等。'],
    ];
    const i = Math.min(line, rows.length - 1);
    const extra = rows.map(([s, c], k) => R(40, 16 + k * 38, 520, 32, s, { key: k, fill: k === i ? '#e0a80044' : 'var(--node)', stroke: c, sw: k === i ? 3 : 1.2 })).join('')
      + tag(660, 32, t === 'req' ? '請求列' : '狀態列', { to: [562, 32] }) + tag(660, 130, '標頭列\nheader lines', { to: [562, 130] }) + tag(660, t === 'req' ? 260 : 290, t === 'req' ? '空行 = 標頭結束' : '本體 body', { to: [562, t === 'req' ? 260 : 300] });
    return { nodes: [], links: [], steps: [{ note: `${rows[i][2]}<br>👆 點任一行看說明。訊息是 ASCII，人可以直接讀。`, extra }] };
  },
};

/* ── Cookie ── */
const cookie = {
  h: 420,
  build() {
    const lanes = [{ x: 190, label: 'Susan 的瀏覽器' }, { x: 470, label: 'Amazon 伺服器' }, { x: 670, label: '後端資料庫' }];
    const file = (rows) => [table('瀏覽器的 cookie 檔', ['網站', 'ID'], rows, [rows.length - 1])];
    return ladder(lanes, [
      { note: 'Susan 第一次造訪。cookie 檔裡只有以前 eBay 給的號碼。', msgs: [{ a: 0, b: 1, y: 48, label: '一般 HTTP 請求' }], tables: file([['ebay', 8734]]) },
      { note: '網站為她產生唯一 ID <b>1678</b>，並在後端資料庫建一筆資料。', msgs: [{ a: 1, b: 2, y: 80, label: '建立 1678', color: C.purple, dy: 14 }], tables: file([['ebay', 8734]]) },
      { note: '① 回應中帶 <code>Set-cookie: 1678</code> 標頭。③ 瀏覽器存進 cookie 檔。', msgs: [{ a: 1, b: 0, y: 114, label: 'Set-cookie: 1678', color: C.green }], tables: file([['ebay', 8734], ['amazon', 1678]]) },
      { note: '② 之後的請求都帶 <code>Cookie: 1678</code>。', msgs: [{ a: 0, b: 1, y: 180, label: 'Cookie: 1678' }], tables: file([['ebay', 8734], ['amazon', 1678]]) },
      { note: '④ 伺服器查資料庫，做「針對她」的動作（購物車、推薦）。', msgs: [{ a: 1, b: 2, y: 212, label: '查 1678', color: C.purple, dy: 14 }] },
      { note: '回應。', msgs: [{ a: 1, b: 0, y: 244, label: '客製化網頁', color: C.green }] },
      { note: '<b>一週後</b>，瀏覽器仍帶著同一個 ID，網站認得她。HTTP 本身無狀態，是 <b>cookie 讓訊息攜帶狀態</b>。', msgs: [{ a: 0, b: 1, y: 330, label: 'Cookie: 1678' }], marks: [{ lane: 0, y: 312, text: '一週後' }] },
      { note: '用途：認證、購物車、推薦、網頁信箱登入狀態。<b>隱私疑慮</b>：網站能得知很多關於你的事。', msgs: [{ a: 1, b: 0, y: 364, label: '歡迎回來', color: C.green }] },
    ], { h: 420 });
  },
};

/* ── Web cache ── */
const cache = {
  h: 390,
  controls: [ctl('m', '解決方案', [['none', '什麼都不做'], ['fast', '升級接取鏈路到 154 Mbps（貴）'], ['cache', '裝本地 Web cache（便宜）']]), range('hit', 'cache 命中率', 0, 0.9, 0.4, 0.1)],
  build({ m, hit }) {
    const h = m === 'cache' ? +hit : 0;
    const rate = m === 'fast' ? 154 : 1.54;
    const data = (1 - h) * 1.5, util = data / rate;
    const nodes = [Sv('源伺服器', 660, 60), Rt('網際網路端', 380, 70), Rt('機構路由', 380, 230), H('PC1', 130, 340), H('PC2', 260, 340), H('PC3', 390, 340)];
    const ls = [...links([['源伺服器', '網際網路端'], ['網際網路端', '機構路由'], ['機構路由', 'PC1'], ['機構路由', 'PC2'], ['機構路由', 'PC3']])];
    if (m === 'cache') { nodes.push(Sv('cache', 560, 300)); ls.push({ a: '機構路由', b: 'cache' }); }
    const hot = util > 0.9 ? C.red : util > 0.7 ? C.amber : C.green;
    const panel = meter(60, 140, 240, util, `接取鏈路使用率 = ${data.toFixed(2)} / ${rate} = ${util.toFixed(util < 0.1 ? 4 : 2)}`, hot)
      + meter(60, 190, 240, 0.0015, 'LAN 使用率 = 1.5 Mbps / 1 Gbps = 0.0015') + tag(520, 150, `接取鏈路 ${rate} Mbps`, { to: [385, 150] }) + tag(600, 130, '網際網路延遲 RTT = 2 秒', { to: [520, 66] });
    const dly = m === 'none' ? '2 秒 + <b>數分鐘</b> + 微秒' : m === 'fast' ? '2 秒 + 毫秒 + 微秒 ≈ 2 秒' : `${(1 - h).toFixed(1)} × (≈2.0 秒) + ${h.toFixed(1)} × (≈毫秒) ≈ <b>${((1 - h) * 2.01).toFixed(2)} 秒</b>`;
    const extra = panel + (util > 0.9 ? tag(180, 240, '使用率 ≈ 1 → 排隊延遲暴增', { color: C.red }) : '');
    const steps = [{ note: `物件 100 kbit、平均 15 req/s → 到瀏覽器的資料率 1.50 Mbps。`, extra }];
    if (m === 'cache') {
      steps.push({ note: '瀏覽器設定成把所有 HTTP 請求送給 <b>cache</b>。', extra, move: [{ path: ['PC1', '機構路由', 'cache'], label: 'GET' }] });
      steps.push({ note: `<b>命中 (hit)</b> ${Math.round(h * 100)}%：cache 直接回，走高速 LAN，毫秒級。`, extra, move: [{ path: ['cache', '機構路由', 'PC1'], label: '物件', color: C.green }] });
      steps.push({ note: `<b>未命中 (miss)</b> ${Math.round((1 - h) * 100)}%：cache 扮演<b>客戶端</b>向源伺服器要，存一份後再回給瀏覽器。`, extra, move: [{ path: ['cache', '機構路由', '網際網路端', '源伺服器'], label: 'GET' }] });
      steps.push({ note: 'cache 對原本的客戶端來說是<b>伺服器</b>，對源伺服器來說是<b>客戶端</b>。', extra, move: [{ path: ['源伺服器', '網際網路端', '機構路由', 'cache'], label: '物件', color: C.green }] });
    } else {
      steps.push({ note: '每個請求都要穿過接取鏈路到源伺服器。', extra, move: ['PC1', 'PC2', 'PC3'].map((p, k) => ({ path: [p, '機構路由', '網際網路端', '源伺服器'], label: 'GET', delay: k * 0.12 })) });
      steps.push({ note: '回來的物件擠在接取鏈路上。', extra, move: ['PC1', 'PC2', 'PC3'].map((p, k) => ({ path: ['源伺服器', '網際網路端', '機構路由', p], label: '物件', color: C.green, delay: k * 0.12 })) });
    }
    steps.push({ note: `端到端延遲 = 網際網路延遲 + 接取延遲 + LAN 延遲 = ${dly}。${m === 'cache' ? `<br>接取使用率 ${(1 - h).toFixed(1)} × 1.5 / 1.54 = <b>${util.toFixed(2)}</b>。比花大錢升級鏈路還划算！` : ''}`, extra });
    return { nodes, links: ls, steps };
  },
};

/* ── Conditional GET ── */
const condget = {
  h: 300,
  controls: [ctl('s', '伺服器上的物件', [['same', '快取後沒改過'], ['new', '快取後改過了']])],
  build({ s }) {
    const same = s === 'same';
    return ladder([{ x: 220, label: 'Web cache' }, { x: 540, label: '源伺服器' }], [
      { note: 'cache 有一份舊副本，不確定是否過期，請求時附上 <code>If-modified-since: &lt;副本日期&gt;</code>。', msgs: [{ a: 0, b: 1, y: 60, label: 'GET + If-modified-since' }], marks: [{ lane: 0, y: 60, text: '手上有舊副本' }] },
      { note: '伺服器比較物件的修改時間。', marks: [{ lane: 1, y: 100, text: same ? '沒改過' : '改過了！', color: same ? C.green : C.red }] },
      same ? { note: '回 <b>304 Not Modified</b>，<b>不附物件</b> → 省下傳輸時間與鏈路頻寬。', msgs: [{ a: 1, b: 0, y: 140, label: '304 Not Modified（無資料）', color: C.green }], marks: [{ lane: 0, y: 180, text: '直接用舊副本' }] }
        : { note: '回 <b>200 OK</b> 並附上新物件。', msgs: [{ a: 1, b: 0, y: 140, label: '200 OK + <新資料>', color: C.amber, dy: 60 }], marks: [{ lane: 0, y: 215, text: '更新副本' }] },
    ], { h: 300 });
  },
};

/* ── HTTP/2 與 HOL ── */
const h2 = {
  h: 310,
  controls: [ctl('v', '版本', [['11', 'HTTP/1.1（FCFS）'], ['2', 'HTTP/2（frame 交錯）'], ['2l', 'HTTP/2 遇到 TCP 掉包'], ['3', 'HTTP/3 (QUIC) 遇到掉包']])],
  build({ v }) {
    const col = [C.blue, C.amber, C.green, C.purple];
    const size = [9, 1, 1, 1];
    let order = [];
    if (v === '11') size.forEach((s, o) => { for (let k = 0; k < s; k++) order.push(o); });
    else { const left = [...size]; while (left.some((x) => x > 0)) left.forEach((x, o) => { if (x > 0) { order.push(o); left[o]--; } }); }
    const lossAt = v === '2l' || v === '3' ? 1 : -1; /* 第 2 個 frame (O2) 遺失 */
    if (lossAt >= 0) order.push(1);
    const finish = [0, 1, 2, 3].map((o) => {
      const last = order.lastIndexOf(o) + 1;
      if (v !== '2l') return last;
      return last > lossAt ? Math.max(last, order.length) : last; /* TCP：掉包之後的資料要等重傳 */
    });
    const nodes = [];
    const base = T(60, 34, '伺服器送出順序 →', { anchor: 'start' }) + T(60, 134, '客戶端完成時間', { anchor: 'start' });
    const frame = (o, k, y, dim, lost) => R(60 + k * 48, y, 44, 30, `O${o + 1}`, { fill: lost ? C.red : col[o], stroke: col[o], color: '#fff', opacity: dim ? 0.35 : 1 });
    const ticks = [...new Set([2, 4, 6, order.length])];
    const steps = ticks.map((t) => {
      let extra = base + order.map((o, k) => frame(o, k, 50, k >= t, k === lossAt && k < t)).join('');
      [0, 1, 2, 3].forEach((o) => {
        const done = finish[o] <= t;
        const got = order.slice(0, t).filter((x, k) => x === o && k !== lossAt).length;
        extra += T(70, 170 + o * 34, `O${o + 1}`, { bold: true }) + meter(95, 158 + o * 34, 380, Math.min(1, got / size[o]), '', col[o])
          + T(490, 171 + o * 34, done ? `✔ 第 ${finish[o]} 個時間單位` : got === size[o] ? '資料到了但被卡住' : '傳送中…', { anchor: 'start', color: done ? C.green : undefined });
      });
      if (lossAt >= 0 && t > lossAt) extra += tag(620, 130, v === '2l' ? '單一 TCP 串流：少一段，\n後面全部不能交給應用' : 'QUIC：各串流獨立，\n只有 O2 等重傳', { color: C.red });
      return { note: {
        11: `HTTP/1.1 依請求順序回應 (FCFS)：小物件 O2–O4 排在大物件 O1 後面 → <b>HOL blocking</b>。目前時間 ${t}。`,
        2: `HTTP/2 把物件切成 <b>frame</b> 交錯傳：O2–O4 很快完成，O1 只稍微延後。目前時間 ${t}。`,
        '2l': `HTTP/2 只用<b>一條 TCP</b>：第 2 個 frame 掉了，TCP 要按序交付，<b>所有物件都停住</b>等重傳。目前時間 ${t}。`,
        3: `HTTP/3 跑在 <b>UDP</b> 上，QUIC 對每個串流各自做可靠傳輸與加密，掉包只影響自己。目前時間 ${t}。`,
      }[v], extra };
    });
    return { nodes, links: [], steps };
  },
};

/* ── 電子郵件 ── */
const mail = {
  h: 250,
  build() {
    const nodes = [H('Alice UA', 60, 130), Sv('Alice 郵件伺服器', 250, 130), Sv('Bob 郵件伺服器', 510, 130), H('Bob UA', 700, 130)];
    const ls = chain(nodes.map((n) => n.id));
    const q = (n, m) => R(200, 40, 100, 24, `寄件佇列 ${n}`, { fill: n ? '#e0a80055' : 'var(--node)' }) + R(460, 40, 100, 24, `Bob 信箱 ${m}`, { fill: m ? '#1d9a6c55' : 'var(--node)' });
    return { nodes, links: ls, steps: [
      { note: '① Alice 用 <b>user agent</b>（Outlook、手機郵件）寫信給 bob@someschool.edu。', extra: q(0, 0), hl: ['Alice UA'] },
      { note: '② UA 把信交給 Alice 的郵件伺服器，放進<b>訊息佇列</b>。（SMTP 或 HTTP）', extra: q(1, 0) + tag(155, 200, 'SMTP / HTTP', { to: [155, 135] }), move: [{ path: ['Alice UA', 'Alice 郵件伺服器'], label: '信' }] },
      { note: '③ Alice 伺服器當 SMTP <b>客戶端</b>，對 Bob 伺服器的 <b>port 25</b> 開 TCP 連線。<b>直接傳送</b>，不經中繼。', extra: q(1, 0), move: [{ path: ['Alice 郵件伺服器', 'Bob 郵件伺服器'], label: 'TCP :25', color: C.purple }] },
      { note: '④ 透過該連線送出信件（<b>push</b>）。', extra: q(0, 0) + tag(380, 200, 'SMTP（push）', { to: [380, 135] }), move: [{ path: ['Alice 郵件伺服器', 'Bob 郵件伺服器'], label: '信' }] },
      { note: '⑤ Bob 伺服器把信放進 Bob 的<b>信箱</b>。Bob 不用一直開機。', extra: q(0, 1), hl: ['Bob 郵件伺服器'] },
      { note: '⑥ Bob 用<b>郵件存取協定 IMAP</b>（或 HTTP 網頁信箱）<b>拉回</b>信件。SMTP 只負責送到伺服器。', extra: q(0, 1) + tag(605, 200, 'IMAP / HTTP（pull）', { to: [605, 135] }), move: [{ path: ['Bob UA', 'Bob 郵件伺服器'], label: '我要看信', color: C.green }, { path: ['Bob 郵件伺服器', 'Bob UA'], label: '信', delay: 0.5 }] },
    ] };
  },
};

const smtp = {
  h: 470,
  build() {
    const lanes = [{ x: 210, label: 'C: crepes.fr' }, { x: 550, label: 'S: hamburger.edu' }];
    const lines = [
      [1, '220 hamburger.edu', '握手階段：伺服器先打招呼。'], [0, 'HELO crepes.fr', '客戶端自我介紹。'], [1, '250 Hello', '狀態碼 250 = OK。'],
      [0, 'MAIL FROM: <alice>', '傳送階段：寄件人（信封）。'], [1, '250 ok', ''], [0, 'RCPT TO: <bob>', '收件人（信封）。'], [1, '250 ok', ''],
      [0, 'DATA', '準備送內容。'], [1, '354 End with "."', '伺服器說：用單獨一行「.」結束。'], [0, '標頭+內文 …  .', '信件本身（To/From/Subject + 空行 + 內文），全部 7-bit ASCII。'],
      [1, '250 accepted', ''], [0, 'QUIT', '結束階段。同一連線可連續寄多封（persistent）。'], [1, '221 closing', '關閉連線。'],
    ];
    return ladder(lanes, lines.map(([a, label, note], k) => ({ note: note || '伺服器回覆狀態碼與短語（command/response，跟 HTTP 類似）。', msgs: [{ a, b: 1 - a, y: 40 + k * 31, label, color: a ? C.green : C.blue, dy: 22 }], hold: 600 })), { h: 470 });
  },
};

/* ── DNS 階層 ── */
const dnstree = {
  h: 320,
  controls: [ctl('q', '要查的名稱', [['amazon', 'www.amazon.com'], ['nyu', 'www.nyu.edu'], ['pbs', 'www.pbs.org']])],
  build({ q }) {
    const nodes = [B('Root', 380, 45, 110, { sub: '13 個邏輯根伺服器' }), B('.com', 160, 140, 80), B('.org', 380, 140, 80), B('.edu', 600, 140, 80),
      B('amazon', 90, 240, 100, { label: 'amazon.com' }), B('yahoo', 215, 240, 90, { label: 'yahoo.com' }), B('pbs', 380, 240, 90, { label: 'pbs.org' }), B('nyu', 535, 240, 90, { label: 'nyu.edu' }), B('umass', 670, 240, 100, { label: 'umass.edu' }), H('客戶端', 300, 290)];
    const ls = links([['Root', '.com'], ['Root', '.org'], ['Root', '.edu'], ['.com', 'amazon'], ['.com', 'yahoo'], ['.org', 'pbs'], ['.edu', 'nyu'], ['.edu', 'umass']]);
    const tld = { amazon: '.com', nyu: '.edu', pbs: '.org' }[q];
    const dom = nodes.find((n) => n.id === q).label;
    const side = T(12, 45, '根 Root', { anchor: 'start' }) + T(12, 112, '頂級域 TLD', { anchor: 'start' }) + T(12, 212, '權威 Authoritative', { anchor: 'start' });
    const hop = (to, note, label) => [{ note: note[0], extra: side, hl: [to], move: [{ path: ['客戶端', to], label: '?' }] }, { note: note[1], extra: side, hl: [to], move: [{ path: [to, '客戶端'], label, color: C.green }] }];
    return { nodes, links: ls, steps: [
      { note: 'DNS 是<b>分散式、階層式</b>資料庫。不集中的原因：單點故障、流量太大、距離遠、維護困難 → <b>無法擴充</b>。', extra: side },
      ...hop('Root', [`① 問根伺服器：${tld} 的 DNS 伺服器在哪？`, `根回覆 ${tld} TLD 伺服器的位置。`], tld),
      ...hop(tld, [`② 問 ${tld} TLD 伺服器：${dom} 的權威伺服器在哪？`, `TLD 回覆 ${dom} 的權威伺服器。`], dom),
      ...hop(q, [`③ 問 ${dom} 權威伺服器：www.${dom} 的 IP？`, '權威伺服器回覆 <b>IP 位址</b>。（實際上是由 local DNS 代替客戶端做這些事，見下一節）'], 'IP'),
    ] };
  },
};

/* ── DNS 解析 ── */
const resolve = {
  h: 400,
  controls: [ctl('m', '查詢方式', [['it', 'Iterated 疊代'], ['re', 'Recursive 遞迴']]), ctl('c', 'Local DNS 的快取', [['empty', '空的'], ['tld', '已知道 .edu TLD'], ['all', '已有答案（TTL 未過期）']])],
  build({ m, c }) {
    const nodes = [H('請求主機', 90, 300, { sub: 'engineering.nyu.edu' }), Sv('Local DNS', 280, 300, { sub: 'dns.nyu.edu' }), Sv('Root', 280, 60), Sv('TLD', 600, 150, { sub: '.edu' }), Sv('權威', 560, 330, { sub: 'dns.cs.umass.edu' })];
    const ls = links([['請求主機', 'Local DNS'], ['Local DNS', 'Root'], ['Local DNS', 'TLD'], ['Local DNS', '權威']], { dash: true });
    if (m === 're') ls.push(...links([['Root', 'TLD'], ['TLD', '權威']], { dash: true }));
    const num = (n) => T(380, 30, n, { bold: true, size: 14 });
    let hops;
    if (c === 'all') hops = [['請求主機', 'Local DNS', 'gaia.cs.umass.edu?'], ['Local DNS', '請求主機', 'IP（來自快取）', 1]];
    else if (m === 'it') hops = [['請求主機', 'Local DNS', 'gaia…?'], ...(c === 'tld' ? [] : [['Local DNS', 'Root', 'gaia…?'], ['Root', 'Local DNS', '去問 .edu', 1]]), ['Local DNS', 'TLD', 'gaia…?'], ['TLD', 'Local DNS', '去問權威', 1], ['Local DNS', '權威', 'gaia…?'], ['權威', 'Local DNS', 'IP', 1], ['Local DNS', '請求主機', 'IP', 1]];
    else hops = c === 'tld'
      ? [['請求主機', 'Local DNS', 'gaia…?'], ['Local DNS', 'TLD', 'gaia…?'], ['TLD', '權威', 'gaia…?'], ['權威', 'TLD', 'IP', 1], ['TLD', 'Local DNS', 'IP', 1], ['Local DNS', '請求主機', 'IP', 1]]
      : [['請求主機', 'Local DNS', 'gaia…?'], ['Local DNS', 'Root', 'gaia…?'], ['Root', 'TLD', 'gaia…?'], ['TLD', '權威', 'gaia…?'], ['權威', 'TLD', 'IP', 1], ['TLD', 'Root', 'IP', 1], ['Root', 'Local DNS', 'IP', 1], ['Local DNS', '請求主機', 'IP', 1]];
    const steps = hops.map(([a, b, label, ans], k) => ({
      note: `<b>訊息 ${k + 1}</b>：${a} → ${b}。` + (ans
        ? (label.startsWith('去') ? '「這個名字我不知道，但你去問那台。」' : b === '請求主機' ? `主機拿到 IP。共 <b>${hops.length}</b> 個訊息。${c !== 'empty' ? '快取省掉了往上層的查詢。' : ''}` : '回傳答案（沿途伺服器都會快取）。')
        : (a === '請求主機' ? '主機只問自己的 local DNS（預設名稱伺服器），它當代理。' : m === 'it' ? 'Local DNS 親自去問。' : '把解析責任<b>交給被問的伺服器</b>。')),
      extra: num(`${m === 'it' ? 'Iterated' : 'Recursive'} 查詢　${k + 1} / ${hops.length}`) + (m === 're' && c !== 'all' ? tag(650, 60, '缺點：上層伺服器負擔重', { color: C.red }) : ''),
      move: [{ path: [a, b], label, color: ans ? C.green : C.blue }], hl: [b],
    }));
    return { nodes, links: ls, steps };
  },
};

/* ── DNS 紀錄與註冊 ── */
const records = {
  h: 320,
  build() {
    const nodes = [B('創業公司', 80, 200, 100, { label: 'Network Utopia' }), B('註冊商', 80, 60, 100, { label: 'DNS registrar' }), Sv('TLD', 370, 60, { sub: '.com' }), Sv('權威', 370, 230, { sub: '212.212.212.1' }), H('使用者', 680, 150)];
    const ls = links([['創業公司', '註冊商'], ['註冊商', 'TLD'], ['創業公司', '權威'], ['使用者', 'TLD'], ['使用者', '權威']], { dash: true });
    const tld = ['(networkutopia.com, dns1.networkutopia.com, NS)', '(dns1.networkutopia.com, 212.212.212.1, A)'];
    const auth = [['www.networkutopia.com', '212.212.212.2', 'A'], ['networkutopia.com', 'mail.networkutopia.com', 'MX'], ['web.networkutopia.com', 'www.networkutopia.com', 'CNAME']];
    const tT = (hl) => table('.com TLD 裡的紀錄', ['(name, value, type)'], tld.map((r) => [r]), hl);
    const tA = (hl) => table('公司權威伺服器裡的紀錄', ['name', 'value', 'type'], auth, hl);
    return { nodes, links: ls, steps: [
      { note: '向 <b>DNS registrar</b> 註冊 networkutopia.com，提供權威伺服器（主要與備援）的名稱與 IP。', move: [{ path: ['創業公司', '註冊商'], label: '註冊' }] },
      { note: '註冊商把 <b>NS</b> 與 <b>A</b> 紀錄放進 .com TLD 伺服器。', move: [{ path: ['註冊商', 'TLD'], label: 'NS + A', color: C.purple }], tables: [tT([0, 1])] },
      { note: '公司自己架權威伺服器，放 A（網站 IP）、MX（郵件伺服器）、CNAME（別名）。', move: [{ path: ['創業公司', '權威'], label: 'A / MX' }], tables: [tT([]), tA([0, 1, 2])] },
      { note: '使用者解析時：TLD 給出 NS + A（要去哪問）…', move: [{ path: ['使用者', 'TLD'], label: '?' }, { path: ['TLD', '使用者'], label: 'NS, A', color: C.green, delay: 0.5 }], tables: [tT([0, 1]), tA([])] },
      { note: '…再向權威伺服器取得最終 IP。', move: [{ path: ['使用者', '權威'], label: '?' }, { path: ['權威', '使用者'], label: '212.212.212.2', color: C.green, delay: 0.5 }], tables: [tT([]), tA([0])] },
    ] };
  },
};

const dnsmsg = {
  h: 300,
  state: () => ({ f: 'id' }),
  click(v, k) { v.f = k; },
  build({ f }) {
    const info = {
      id: 'identification：16-bit 編號，回覆用<b>同一個號碼</b>，用來配對。',
      fl: 'flags：是查詢還是回覆、是否要求遞迴 (recursion desired)、是否支援遞迴、回覆是否權威。',
      q: 'questions：要查的 name 與 type。', an: 'answers：回覆查詢的 RR。', au: 'authority：權威伺服器的紀錄。', ad: 'additional：其他可能有用的資訊（例如 NS 的 A 紀錄）。',
      c1: '# questions：問題數。', c2: '# answer RRs：答案數。', c3: '# authority RRs。', c4: '# additional RRs。',
    };
    const box = (k, x, y, w, label) => R(x, y, w, 36, label, { key: k, fill: f === k ? '#e0a80055' : 'var(--node)' });
    const extra = box('id', 180, 30, 200, 'identification') + box('fl', 380, 30, 200, 'flags') + box('c1', 180, 66, 200, '# questions') + box('c2', 380, 66, 200, '# answer RRs') + box('c3', 180, 102, 200, '# authority RRs') + box('c4', 380, 102, 200, '# additional RRs')
      + box('q', 180, 142, 400, 'questions（數量不定）') + box('an', 180, 180, 400, 'answers') + box('au', 180, 218, 400, 'authority') + box('ad', 180, 256, 400, 'additional info')
      + T(280, 20, '← 2 bytes →') + T(480, 20, '← 2 bytes →') + tag(90, 84, '標頭 12 bytes', { to: [178, 84] });
    return { nodes: [], links: [], steps: [{ note: `${info[f]}<br>👆 點欄位。查詢與回覆<b>格式相同</b>。`, extra }] };
  },
};

/* ── 檔案分發時間 ── */
const p2p = {
  h: 360,
  controls: [range('N', 'peer 數 N', 1, 35, 10), range('u', '每個 peer 上傳速率（相對 us）', 0.02, 0.3, 0.1, 0.02)],
  build({ N, u }) {
    const n = +N, up = +u * 10, us = 10, F = 1; /* 令 F/u=1 小時（u=1 時） */
    const Fsize = up; /* F/u = 1 小時 */
    const cs = (k) => (k * Fsize) / us;
    const pp = (k) => Math.max(Fsize / us, (k * Fsize) / (us + k * up));
    const xs = Array.from({ length: 35 }, (_, i) => i + 1);
    const ymax = Math.max(1, cs(35)) * 1.05;
    const c = chart(60, 30, 420, 260, { xmax: 35, ymax, xlabel: 'N（peer 數）', ylabel: '最短分發時間（小時）', xticks: [[1], [10], [20], [30]], yticks: [[0], [+(ymax / 2).toFixed(1)], [+ymax.toFixed(1)]],
      series: [{ pts: xs.map((k) => [k, cs(k)]), color: C.red, label: 'Client-Server' }, { pts: xs.map((k) => [k, pp(k)]), color: C.green, label: 'P2P' }],
      dots: [{ x: n, y: cs(n), color: C.red, label: cs(n).toFixed(2) }, { x: n, y: pp(n), color: C.green, label: pp(n).toFixed(2), dy: 24 }] });
    const net = `<circle cx="630" cy="170" r="12" style="fill:${C.blue}"/>${T(630, 200, '伺服器 us')}` + Array.from({ length: Math.min(n, 8) }, (_, i) => `<circle cx="${630 + 100 * Math.cos((i / Math.min(n, 8)) * 6.283)}" cy="${170 + 100 * Math.sin((i / Math.min(n, 8)) * 6.283)}" r="10" style="fill:var(--node);stroke:var(--ink2)"/>`).join('');
    const pts = Array.from({ length: Math.min(n, 8) }, (_, i) => [630 + 100 * Math.cos((i / Math.min(n, 8)) * 6.283), 170 + 100 * Math.sin((i / Math.min(n, 8)) * 6.283)]);
    return { nodes: [], links: [], steps: [
      { note: `<b>Client-Server</b>：伺服器要自己上傳 N 份 → D<sub>cs</sub> ≥ max{ NF/u<sub>s</sub>, F/d<sub>min</sub> } = <b>${cs(n).toFixed(2)} 小時</b>，隨 N <b>線性成長</b>。`, extra: c.svg + net, move: pts.map((p) => ({ path: [[630, 170], p], label: '整份', color: C.red })) },
      { note: `<b>P2P</b>：伺服器至少只需上傳 1 份…`, extra: c.svg + net, move: pts.map((p, i) => ({ path: [[630, 170], p], label: `塊${i + 1}`, color: C.green })) },
      { note: `…peer 之間互相上傳 → D<sub>P2P</sub> ≥ max{ F/u<sub>s</sub>, F/d<sub>min</sub>, NF/(u<sub>s</sub> + Σu<sub>i</sub>) } = <b>${pp(n).toFixed(2)} 小時</b>。分子隨 N 成長，但分母也跟著成長。（本圖 u<sub>s</sub> = 10、F/u = 1 小時、假設 d<sub>min</sub> ≥ u<sub>s</sub>）`, extra: c.svg + net, move: pts.map((p, i) => ({ path: [p, pts[(i + 1) % pts.length]], label: `塊${i + 1}`, color: C.green })) },
    ] };
  },
};

/* ── BitTorrent ── */
const torrent = {
  h: 360,
  controls: [ctl('v', '看哪個機制', [['join', '加入 torrent'], ['rare', '最稀有優先 rarest first'], ['tft', 'Tit-for-tat']])],
  build({ v }) {
    const nodes = [H('Alice', 80, 180), Sv('tracker', 80, 50), H('Bob', 340, 70), H('Carol', 340, 290), H('Dave', 560, 180), H('Eve', 660, 310)];
    const ls = links([['Bob', 'Carol'], ['Bob', 'Dave'], ['Carol', 'Dave'], ['Dave', 'Eve']], { dash: true });
    if (v !== 'join') ls.push(...links([['Alice', 'Bob'], ['Alice', 'Carol'], ['Alice', 'Dave']], { dash: true }));
    if (v === 'join') return { nodes, links: ls, steps: [
      { note: '<b>torrent</b>：一群正在交換同一檔案區塊的 peer。檔案切成 <b>256 KB</b> 的 chunk。' },
      { note: 'Alice 加入（手上沒有任何區塊），向 <b>tracker</b> 註冊。', move: [{ path: ['Alice', 'tracker'], label: '註冊' }] },
      { note: '取得 peer 清單。', move: [{ path: ['tracker', 'Alice'], label: 'peer 清單', color: C.green }] },
      { note: '和其中一部分建立連線（鄰居），開始交換。邊下載邊上傳。peer 隨時來去（<b>churn</b>）；下載完可以離開（自私）或留下（利他）。', move: ['Bob', 'Carol', 'Dave'].map((p) => ({ path: [p, 'Alice'], label: '區塊' })) },
    ] };
    if (v === 'rare') {
      const own = [['Bob', '1 2 3'], ['Carol', '1 2'], ['Dave', '1 2 4']];
      const tb = (hl) => table('Alice 定期向鄰居詢問各自有哪些區塊', ['區塊', 'Bob', 'Carol', 'Dave', '擁有人數'], [['#1', '✔', '✔', '✔', 3], ['#2', '✔', '✔', '✔', 3], ['#3', '✔', '', '', 1], ['#4', '', '', '✔', 1]], hl);
      return { nodes: nodes.map((n) => ({ ...n, sub: own.find(([k]) => k === n.id)?.[1] })), links: ls, steps: [
        { note: '每個 peer 手上區塊不同。', move: own.map(([p]) => ({ path: ['Alice', p], label: '你有哪些?', color: C.purple })), tables: [tb([])] },
        { note: 'Alice <b>先要最稀有的</b>區塊 #3、#4（只有一人有）→ 避免持有者離開後區塊絕版，也讓稀有區塊快速擴散。', move: [{ path: ['Bob', 'Alice'], label: '#3', color: C.green }, { path: ['Dave', 'Alice'], label: '#4', color: C.green }], tables: [tb([2, 3])] },
        { note: '然後才抓常見的 #1、#2。', move: [{ path: ['Carol', 'Alice'], label: '#1' }, { path: ['Bob', 'Alice'], label: '#2' }], tables: [tb([0, 1])] },
      ] };
    }
    const all = [...nodes.filter((n) => n.id !== 'tracker'), H('Frank', 200, 320), H('Grace', 560, 40)];
    const ls2 = links([['Alice', 'Bob'], ['Alice', 'Carol'], ['Alice', 'Dave'], ['Alice', 'Frank'], ['Alice', 'Grace'], ['Alice', 'Eve']], { dash: true });
    return { nodes: all, links: ls2, steps: [
      { note: 'Alice 只上傳給<b>目前給她速度最快的 4 個</b>鄰居（top 4），其他人被 <b>choked</b>。每 <b>10 秒</b>重新評估。', move: [['Carol', '快'], ['Dave', '快'], ['Frank', '中'], ['Grace', '中']].map(([p, s]) => ({ path: [p, 'Alice'], label: s, color: C.green })), extra: tag(690, 250, 'Eve、Bob：choked') },
      { note: '① 每 <b>30 秒</b>再隨機挑一人 <b>optimistically unchoke</b>：Alice 送區塊給 Bob。', move: [{ path: ['Alice', 'Bob'], label: '試探送出', color: C.amber }] },
      { note: '② Alice 成為 Bob 的前四名供應者，Bob <b>回報</b>她。', move: [{ path: ['Alice', 'Bob'], label: '區塊' }, { path: ['Bob', 'Alice'], label: '回報', color: C.green, delay: 0.4 }] },
      { note: '③ Bob 也進入 Alice 的前四名。<b>上傳越快 → 找到越好的交易夥伴 → 下載越快</b>。', hl: ['Alice-Bob'], move: [{ path: ['Alice', 'Bob'], label: '區塊' }, { path: ['Bob', 'Alice'], label: '區塊', color: C.green }] },
    ] };
  },
};

/* ── 播放緩衝 ── */
const playout = {
  h: 330,
  controls: [range('wait', '開始播放前先等幾秒', 0, 8, 3), ctl('j', '網路抖動 (jitter)', [['1', '小'], ['3', '大']]), { key: 'seed', label: '🎲 換一組延遲', type: 'button' }],
  build({ wait, j, seed }) {
    const r = rng(seed * 71 + 5);
    for (let i = 0; i < 4; i++) r();
    const N = 16;
    const send = Array.from({ length: N }, (_, i) => i);
    let last = 0;
    const arr = send.map((t) => (last = Math.max(last + 0.1, t + 1 + r() * +j * 2)));
    const start = arr[0] + +wait;
    const stair = (ts) => ts.flatMap((t, i) => [[t, i], [t, i + 1]]);
    const stalls = arr.filter((t, i) => t > start + i).length;
    const xmax = 30;
    const draw = (upto) => chart(60, 30, 640, 250, { xmax, ymax: N, xlabel: '時間（秒）', ylabel: '累積影格區塊', xticks: [0, 5, 10, 15, 20, 25, 30].map((v) => [v]),
      series: [{ pts: stair(send), color: C.red, label: '伺服器固定速率送出' }, ...(upto > 1 ? [{ pts: stair(arr), color: C.gray, label: '客戶端實際收到' }] : []), ...(upto > 2 ? [{ pts: stair(send.map((i) => start + i)), color: C.blue, label: '客戶端固定速率播放' }] : [])],
      dots: upto > 2 ? arr.map((t, i) => ({ x: t, y: i + 1, late: t > start + i })).filter((d) => d.late).map((d) => ({ x: d.x, y: d.y, color: C.red })) : [] }).svg;
    return { nodes: [], links: [], steps: [
      { note: '伺服器以固定速率送出。<b>連續播放限制</b>：一旦開始播，就要照原本的時間節奏。', extra: draw(1) },
      { note: '網路延遲<b>忽長忽短</b>，到達時間變得不規則。', extra: draw(2) },
      { note: stalls ? `播放延遲 ${wait} 秒：有 <b>${stalls}</b> 個區塊（紅點）趕不上播放時間 → <b>卡頓</b>。試著加大播放延遲。` : `播放延遲 ${wait} 秒：藍線永遠在灰線右邊，<b>順暢播放</b>。兩線之間的垂直距離就是<b>緩衝區裡的存貨</b>。`, extra: draw(3) },
    ] };
  },
};

/* ── DASH ── */
const dash = {
  h: 300,
  build() {
    const nodes = [Sv('伺服器', 90, 140), H('客戶端', 650, 140)];
    const bw = [5, 6, 2.5, 1, 1.2, 4, 6];
    const pick = bw.map((b) => (b >= 4.5 ? '高 4.5M' : b >= 2 ? '中 2M' : '低 0.8M'));
    const col = (p) => (p[0] === '高' ? C.green : p[0] === '中' ? C.amber : C.red);
    const grid = (k) => ['高 4.5M', '中 2M', '低 0.8M'].map((q, row) => T(215, 208 + row * 28, q) + Array.from({ length: 7 }, (_, i) => R(260 + i * 52, 193 + row * 28, 46, 22, `#${i + 1}`, { fill: i < k && pick[i] === q ? col(q) : 'var(--node)', color: i < k && pick[i] === q ? '#fff' : undefined })).join('')).join('');
    const steps = [{ note: '<b>伺服器</b>把影片切成多個 chunk，每個 chunk 用<b>多種位元率</b>編碼存放；<b>manifest file</b> 列出各版本的 URL。', extra: grid(0), move: [{ path: ['伺服器', '客戶端'], label: 'manifest', color: C.purple }] }];
    bw.forEach((b, i) => steps.push({
      note: `量到頻寬 <b>${b} Mbps</b> → 要第 ${i + 1} 塊的<b>${pick[i]}</b>版本。`,
      extra: grid(i + 1) + meter(280, 60, 200, b / 6, `目前可用頻寬 ${b} Mbps`, col(pick[i])) + tag(650, 60, '決定權在客戶端', { to: [650, 120] }),
      move: [{ path: ['客戶端', '伺服器'], label: `GET #${i + 1}` }, { path: ['伺服器', '客戶端'], label: `#${i + 1}`, color: col(pick[i]), delay: 0.45 }],
    }));
    return { nodes, links: [{ a: '伺服器', b: '客戶端' }], steps };
  },
};

/* ── CDN ── */
const cdn = {
  h: 360,
  build() {
    const nodes = [Sv('netcinema.com', 90, 80), Sv('netcinema DNS', 90, 290), H('Bob', 340, 80), Sv('Local DNS', 500, 200), Sv('KingCDN DNS', 680, 290), Sv('CDN 節點', 340, 290)];
    const s = (note, a, b, label, color) => ({ note, move: [{ path: [a, b], label, color }], hl: [b] });
    return { nodes, links: links([['Bob', 'netcinema.com'], ['Bob', 'Local DNS'], ['Local DNS', 'netcinema DNS'], ['Local DNS', 'KingCDN DNS'], ['Bob', 'CDN 節點']], { dash: true }), steps: [
      s('① Bob 從 netcinema.com 的網頁拿到影片網址 http://netcinema.com/6Y7B23V。', 'netcinema.com', 'Bob', 'URL'),
      s('② Bob 透過 local DNS 解析這個名稱。', 'Bob', 'Local DNS', '查 netcinema?'),
      s('…local DNS 問 netcinema 的權威 DNS。', 'Local DNS', 'netcinema DNS', '?'),
      s('③ netcinema 回一個 <b>CNAME</b> 指向 KingCDN（把請求導向 CDN）。', 'netcinema DNS', 'Local DNS', 'CNAME KingCDN', C.purple),
      s('④ local DNS 改問 KingCDN 的權威 DNS。CDN 在這裡挑<b>對 Bob 最好的節點</b>。', 'Local DNS', 'KingCDN DNS', '?'),
      s('回覆該 CDN 節點的 IP。', 'KingCDN DNS', 'Local DNS', '節點 IP', C.green),
      s('⑤ 交給 Bob。', 'Local DNS', 'Bob', '節點 IP', C.green),
      s('⑥ Bob 直接向 CDN 節點要影片。', 'Bob', 'CDN 節點', 'GET 影片'),
      s('透過 HTTP (DASH) 串流。路徑壅塞時可改選別的副本。', 'CDN 節點', 'Bob', '影片', C.green),
    ] };
  },
};

const cdnwhy = {
  h: 320,
  controls: [ctl('m', '部署方式', [['mega', '單一超大伺服器'], ['deep', 'CDN：enter deep'], ['home', 'CDN：bring home']])],
  build({ m }) {
    const users = [0, 1, 2, 3].map((i) => H(`U${i + 1}`, 90 + i * 190, 280));
    const isps = [Rt('ISP左', 185, 190), Rt('ISP右', 565, 190)];
    const nodes = [Sv('源站', 380, 40), Rt('核心', 380, 110), ...isps, ...users];
    const ls = links([['源站', '核心'], ['核心', 'ISP左'], ['核心', 'ISP右'], ['ISP左', 'U1'], ['ISP左', 'U2'], ['ISP右', 'U3'], ['ISP右', 'U4']]);
    if (m !== 'mega') {
      const y = m === 'deep' ? 230 : 110;
      if (m === 'deep') { nodes.push(Sv('c1', 185, 260, { label: 'CDN' }), Sv('c2', 565, 260, { label: 'CDN' })); ls.push({ a: 'ISP左', b: 'c1' }, { a: 'ISP右', b: 'c2' }); }
      else { nodes.push(Sv('c1', 180, y, { label: 'POP' }), Sv('c2', 580, y, { label: 'POP' })); ls.push({ a: 'ISP左', b: 'c1' }, { a: 'ISP右', b: 'c2' }); }
    }
    const src = (i) => (i < 2 ? ['ISP左', 'c1'] : ['ISP右', 'c2']);
    const move = users.map((u, i) => ({ path: m === 'mega' ? ['源站', '核心', src(i)[0], u.id] : [src(i)[1], src(i)[0], u.id], label: '影片', color: m === 'mega' ? C.red : C.green }));
    const note = {
      mega: '單一伺服器：<b>單點故障</b>、網路壅塞點、遠端使用者路徑長、同一影片在出口鏈路上傳好幾份 → <b>無法擴充</b>。',
      deep: '<b>Enter deep</b>：把大量小型 CDN 伺服器塞進各接取網路，離使用者最近（Akamai，24 萬台、120+ 國）。',
      home: '<b>Bring home</b>：數十個較大的叢集放在接取網路<b>附近</b>（但不在裡面）的 POP（Limelight）。維運較簡單。',
    }[m];
    return { nodes, links: ls, steps: [{ note, move, extra: tag(640, 60, m === 'mega' ? '所有流量擠過核心' : 'OTT：跑在別人的網路之上') }] };
  },
};

/* ── Socket 程式 ── */
const sockprog = {
  h: 420,
  controls: [ctl('p', '協定', [['udp', 'UDP'], ['tcp', 'TCP']])],
  build({ p }) {
    const lanes = [{ x: 250, label: '客戶端' }, { x: 510, label: '伺服器' }];
    if (p === 'udp') return ladder(lanes, [
      { note: '伺服器先建立 socket 並 <code>bind</code> port 12000。', marks: [{ lane: 1, y: 50, text: 'socket(SOCK_DGRAM)\nbind(12000)' }] },
      { note: '客戶端建立 socket。<b>不需要握手</b>。', marks: [{ lane: 0, y: 70, text: 'socket(SOCK_DGRAM)' }] },
      { note: '每個封包都要<b>自己附上目的 IP 與 port</b>。', msgs: [{ a: 0, b: 1, y: 110, label: 'sendto("hello", 伺服器:12000)' }] },
      { note: '伺服器用 <code>recvfrom</code> 同時取得資料與<b>客戶端位址</b>。', marks: [{ lane: 1, y: 160, text: 'recvfrom → 轉大寫' }] },
      { note: '照客戶端位址回送。', msgs: [{ a: 1, b: 0, y: 200, label: 'sendto("HELLO", 客戶端)', color: C.green }] },
      { note: '客戶端印出並關閉。資料可能遺失或亂序。', marks: [{ lane: 0, y: 255, text: 'recvfrom\nclose' }] },
    ], { h: 420 });
    return ladder(lanes, [
      { note: '伺服器必須先執行：建立<b>歡迎 socket</b> 並 listen。', marks: [{ lane: 1, y: 50, text: 'bind + listen\naccept() 等待' }] },
      { note: '客戶端 <code>connect</code> → TCP 三向交握。', msgs: [{ a: 0, b: 1, y: 90, label: 'connect()', color: C.purple }], marks: [{ lane: 0, y: 90, text: 'socket(SOCK_STREAM)' }] },
      { note: '<code>accept()</code> 回傳<b>一個新的 connection socket</b> 專門服務這個客戶端（所以能同時服務多人，用來源 port 區分）。', msgs: [{ a: 1, b: 0, y: 130, label: '接受', color: C.purple }], marks: [{ lane: 1, y: 160, text: '→ connectionSocket' }] },
      { note: '之後直接 <code>send</code>，<b>不用再附位址</b>。', msgs: [{ a: 0, b: 1, y: 195, label: 'send("hello")' }] },
      { note: 'TCP 提供可靠、依序的<b>位元組串流</b>（像一條管子）。', msgs: [{ a: 1, b: 0, y: 250, label: 'send("HELLO")', color: C.green }] },
      { note: '伺服器關掉 connection socket，但<b>歡迎 socket 繼續等下一個人</b>。', marks: [{ lane: 0, y: 320, text: 'close()' }, { lane: 1, y: 320, text: 'connectionSocket.close()' }] },
    ], { h: 420 });
  },
};

export default {
  'ch2-arch': arch, 'ch2-socket': socket, 'ch2-transport': transport, 'ch2-tls': tls, 'ch2-http': http, 'ch2-message': message,
  'ch2-cookie': cookie, 'ch2-cache': cache, 'ch2-condget': condget, 'ch2-h2': h2, 'ch2-mail': mail, 'ch2-smtp': smtp,
  'ch2-dnstree': dnstree, 'ch2-resolve': resolve, 'ch2-records': records, 'ch2-dnsmsg': dnsmsg, 'ch2-p2p': p2p, 'ch2-torrent': torrent,
  'ch2-playout': playout, 'ch2-dash': dash, 'ch2-cdnwhy': cdnwhy, 'ch2-cdn': cdn, 'ch2-sockprog': sockprog,
};
