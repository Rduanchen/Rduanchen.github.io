import { C, T, R, L, table, rng } from '../engine.js';
import { H, Rt, Sw, Sv, B, links, chain, ctl, range, tag, arrow, ladder, chart, meter } from './kit.js';

const fmtT = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : ms >= 1 ? `${+ms.toFixed(2)} ms` : `${+(ms * 1000).toFixed(2)} µs`);

/* ── 網際網路的全貌 ── */
const internet = {
  h: 390,
  controls: [ctl('view', '用哪種角度看', [['edge', '① 網路邊緣：主機'], ['access', '② 接取網路與鏈路'], ['core', '③ 網路核心：封包交換器'], ['send', '④ 實際送一個封包']])],
  build({ view }) {
    const nodes = [H('筆電', 60, 80), H('手機', 60, 170), Rt('家用路由', 170, 125), Sv('伺服器', 700, 320), H('公司電腦', 70, 330), Sw('交換器', 180, 310),
      Rt('地區ISP', 300, 190), Rt('R1', 440, 110), Rt('R2', 440, 270), Rt('全球ISP', 560, 190), Rt('機房路由', 650, 270)];
    const ls = links([['筆電', '家用路由'], ['手機', '家用路由'], ['家用路由', '地區ISP'], ['公司電腦', '交換器'], ['交換器', '地區ISP'], ['地區ISP', 'R1'], ['地區ISP', 'R2'], ['R1', '全球ISP'], ['R2', '全球ISP'], ['R1', 'R2'], ['全球ISP', '機房路由'], ['機房路由', '伺服器']]);
    const regions = [{ x: 10, y: 35, w: 215, h: 175, label: '家庭網路' }, { x: 10, y: 262, w: 215, h: 115, label: '企業網路' }, { x: 250, y: 50, w: 370, h: 280, label: 'ISP 組成的「網路的網路」' }, { x: 625, y: 230, w: 125, h: 150, label: '資料中心' }];
    const model = { nodes, links: ls, regions };
    const views = {
      edge: [
        { note: '<b>主機 (host) = 終端系統 (end system)</b>：數十億台在網路「邊緣」跑應用程式的裝置。客戶端（筆電、手機）與伺服器（常放在資料中心）。', hl: ['筆電', '手機', '公司電腦', '伺服器'], extra: tag(330, 360, '邊緣：真正產生與使用資料的地方', { to: [95, 330] }) },
      ],
      access: [
        { note: '<b>接取網路 (access network)</b> 把主機接到第一台<b>邊緣路由器</b>。可能是有線或無線。', hl: ['筆電-家用路由', '手機-家用路由', '家用路由-地區ISP', '公司電腦-交換器', '交換器-地區ISP', '機房路由-伺服器'], extra: tag(230, 40, 'WiFi（無線）', { to: [120, 105] }) + tag(330, 360, '乙太網路 / 光纖（有線）', { to: [200, 280] }) },
        { note: '<b>通訊鏈路</b>：光纖、銅線、無線電、衛星。每條鏈路有自己的<b>傳輸速率（頻寬 bandwidth）</b>。', hl: ['地區ISP-R1', 'R1-全球ISP', '全球ISP-機房路由'], extra: tag(440, 40, '每條鏈路速率可以不同', { to: [500, 148] }) },
      ],
      core: [
        { note: '<b>封包交換器 (packet switch)</b>：<b>路由器</b>與<b>鏈結層交換器</b>，負責把封包（一塊塊資料）往目的地轉送。', hl: ['家用路由', '交換器', '地區ISP', 'R1', 'R2', '全球ISP', '機房路由'], extra: tag(440, 355, '核心 = 互相連接的路由器', { to: [440, 285] }) },
        { note: '<b>網路 (network)</b> 是由某個組織管理的一群裝置、路由器與鏈路；Internet 就是「<b>網路的網路</b>」。', extra: tag(440, 360, '各 ISP、企業、內容商各管各的，再互相連接') },
      ],
      send: [
        { note: '筆電要把資料給伺服器。資料先切成<b>封包</b>。', hl: ['筆電', '伺服器'] },
        { note: '① 經接取網路到第一台路由器。', move: [{ path: ['筆電', '家用路由'], label: '封包' }] },
        { note: '② 進 ISP。路由器看封包標頭的目的位址，決定下一條鏈路。', move: [{ path: ['家用路由', '地區ISP'], label: '封包' }], hl: ['地區ISP'] },
        { note: '③ 一站一站轉送 (store-and-forward)。', move: [{ path: ['地區ISP', 'R1', '全球ISP'], label: '封包' }] },
        { note: '④ 抵達資料中心的伺服器。整個過程由<b>協定</b>（IP、TCP、HTTP…）規範；標準文件叫 <b>RFC</b>，由 <b>IETF</b> 制定。', move: [{ path: ['全球ISP', '機房路由', '伺服器'], label: '封包', color: C.green }] },
      ],
    };
    return { ...model, steps: views[view] };
  },
};

/* ── 協定 ── */
const protocol = {
  h: 310,
  controls: [ctl('who', '看哪一種協定', [['human', '人類協定'], ['net', '網路協定']])],
  build({ who }) {
    const n = who === 'net';
    const msgs = n ? ['TCP 連線請求', 'TCP 連線回應', 'GET /kurose_ross', '<檔案內容>'] : ['嗨', '嗨', '請問幾點？', '2:00'];
    const notes = n
      ? ['客戶端先送出<b>連線請求</b>。', '伺服器收到後回覆<b>同意</b>。', '連線建立後才送<b>要求</b>：格式固定 (GET + URL)。', '伺服器回傳檔案。<b>協定 = 訊息格式 + 傳送順序 + 收送時要做的動作</b>。']
      : ['先打招呼，確認對方有空。', '對方回應。（如果對方回「別煩我」，後面就不會發生）', '提出問題。', '得到答案。每個訊息都有固定意義，順序不能亂。'];
    return ladder([{ x: 220, label: n ? '客戶端 (電腦)' : '甲' }, { x: 540, label: n ? '伺服器' : '乙' }],
      msgs.map((label, k) => ({ note: notes[k], msgs: [{ a: k % 2, b: 1 - (k % 2), y: 50 + k * 56, label, color: k % 2 ? C.green : C.blue }] })), { h: 310 });
  },
};

/* ── 接取網路 ── */
const access = {
  h: 330,
  controls: [ctl('t', '接取方式', [['cable', '有線電視纜線 (HFC)'], ['dsl', 'DSL 電話線'], ['home', '家庭網路'], ['wireless', '無線接取'], ['ent', '企業 / 學校網路']])],
  build({ t }) {
    if (t === 'cable') {
      const names = ['影', '影', '影', '影', '影', '影', '資料', '資料', '控制'];
      const fdm = T(380, 262, '同一條纜線上的頻率分割 (FDM)：每個頻道一段頻率', { bold: true })
        + names.map((n, k) => R(150 + k * 52, 275, 50, 34, n, { fill: k < 6 ? C.blue : k < 8 ? C.green : C.amber, color: '#fff' })).join('') + T(150, 324, '低頻') + T(618, 324, '高頻');
      const nodes = [H('家1', 60, 60), H('家2', 180, 60), H('家3', 300, 60), B('分歧點', 360, 170, 76), B('CMTS', 560, 170, 80, { sub: '纜線頭端' }), Rt('ISP', 700, 170)];
      const ls = links([['家1', '分歧點'], ['家2', '分歧點'], ['家3', '分歧點'], ['分歧點', 'CMTS'], ['CMTS', 'ISP']]);
      return { nodes, links: ls, steps: [
        { note: '<b>HFC (hybrid fiber coax)</b>：光纖 + 同軸電纜，把多戶接到纜線頭端 (cable headend)。電視與資料用<b>不同頻率</b>走同一條線。', extra: fdm },
        { note: '<b>共享 (shared)</b> 接取網路：下行資料其實送到<b>每一戶</b>，各家的數據機只收自己的。', extra: fdm + tag(560, 60, '下行最高 40 Mbps–1.2 Gbps'), move: ['家1', '家2', '家3'].map((h) => ({ path: ['CMTS', '分歧點', h], label: '給家2', color: h === '家2' ? C.green : C.gray })) },
        { note: '上行時大家搶同一段頻道，所以速率<b>非對稱</b>：上行 30–100 Mbps，且尖峰時段會互相影響。', extra: fdm + tag(560, 60, '鄰居越多人用，你分到越少'), hl: ['分歧點-CMTS'], move: ['家1', '家2', '家3'].map((h, k) => ({ path: [h, '分歧點', 'CMTS'], label: `家${k + 1}`, delay: k * 0.2 })) },
      ] };
    }
    if (t === 'dsl') {
      const nodes = [H('電腦', 70, 80), B('電話', 70, 230, 70), B('分離器', 230, 155, 70), B('DSLAM', 460, 155, 80, { sub: '電信機房' }), Rt('ISP', 680, 80), B('電話網', 680, 240, 80)];
      const ls = links([['電腦', '分離器'], ['電話', '分離器'], ['分離器', 'DSLAM'], ['DSLAM', 'ISP'], ['DSLAM', '電話網']]);
      return { nodes, links: ls, steps: [
        { note: '<b>DSL</b> 沿用<b>既有電話線</b>接到電信機房的 <b>DSLAM</b>（DSL 接取多工器）。', hl: ['分離器-DSLAM'], extra: tag(345, 80, '這條線是你家「專用」的', { to: [345, 150] }) },
        { note: '語音與資料用<b>不同頻率</b>，同時走同一條線，互不干擾。', move: [{ path: ['電腦', '分離器', 'DSLAM'], label: '資料(高頻)', dy: -12 }, { path: ['電話', '分離器', 'DSLAM'], label: '語音(低頻)', color: C.green, dy: 12 }] },
        { note: 'DSLAM 把兩者分開：資料 → Internet，語音 → 電話網路。下行 24–52 Mbps、上行 3.5–16 Mbps，<b>專線不共享</b>（但速率受與機房距離限制）。', move: [{ path: ['DSLAM', 'ISP'], label: '資料' }, { path: ['DSLAM', '電話網'], label: '語音', color: C.green }] },
      ] };
    }
    if (t === 'home') {
      const nodes = [H('筆電', 70, 60), H('手機', 70, 170), H('桌機', 70, 280), B('WiFi AP', 250, 110, 84), B('路由器', 420, 165, 90, { sub: '防火牆 / NAT' }), B('數據機', 560, 165, 76, { sub: 'Cable / DSL' }), Rt('ISP', 700, 165)];
      const ls = [...links([['筆電', 'WiFi AP'], ['手機', 'WiFi AP']], { dash: true }), ...links([['WiFi AP', '路由器'], ['桌機', '路由器'], ['路由器', '數據機'], ['數據機', 'ISP']])];
      const box = R(195, 70, 425, 165, '', { fill: 'none', stroke: C.amber }) + T(408, 62, '家用「分享器」常把這三個做成一台', { color: C.amber });
      return { nodes, links: ls, steps: [
        { note: '典型家庭網路：<b>無線基地台 (AP)</b>、<b>路由器/防火牆/NAT</b>、<b>數據機</b>。', extra: box },
        { note: '無線裝置走 WiFi (54 / 450 Mbps)，桌機走有線 Ethernet (1 Gbps)，匯到路由器後經數據機出去。', extra: box, move: [{ path: ['手機', 'WiFi AP', '路由器', '數據機', 'ISP'], label: '手機' }, { path: ['桌機', '路由器', '數據機', 'ISP'], label: '桌機', color: C.green }] },
      ] };
    }
    if (t === 'wireless') {
      const nodes = [H('A', 70, 80), H('B', 70, 230), B('AP', 240, 155, 60, { sub: 'WLAN 約 30 m' }), H('C', 450, 80), H('D', 450, 250), B('基地台', 600, 165, 70, { sub: '行動網路 數十 km' }), Rt('Internet', 700, 60)];
      const ls = [...links([['A', 'AP'], ['B', 'AP'], ['C', '基地台'], ['D', '基地台']], { dash: true }), ...links([['AP', 'Internet'], ['基地台', 'Internet']])];
      return { nodes, links: ls, steps: [
        { note: '<b>共享的無線</b>接取網路，透過<b>基地台 (base station / access point)</b> 接到路由器。' },
        { note: '<b>WLAN (WiFi, 802.11b/g/n)</b>：建築物內約 30 公尺，11 / 54 / 450 Mbps。', hl: ['AP'], move: ['A', 'B'].map((h, k) => ({ path: [h, 'AP', 'Internet'], label: h, delay: k * 0.3 })) },
        { note: '<b>廣域行動網路 (4G/5G)</b>：電信業者經營，涵蓋數十公里，速率約數十 Mbps。', hl: ['基地台'], move: ['C', 'D'].map((h, k) => ({ path: [h, '基地台', 'Internet'], label: h, color: C.green, delay: k * 0.3 })) },
      ] };
    }
    const nodes = [H('PC1', 60, 50), H('PC2', 60, 150), B('AP', 60, 265, 60), Sw('SW1', 220, 100), Sw('SW2', 220, 250), Sv('郵件/網頁', 380, 290), Rt('機構路由', 470, 165), Rt('ISP', 690, 165)];
    const ls = links([['PC1', 'SW1'], ['PC2', 'SW1'], ['AP', 'SW2'], ['SW1', '機構路由'], ['SW2', '機構路由'], ['郵件/網頁', '機構路由'], ['機構路由', 'ISP']]);
    return { nodes, links: ls, steps: [
      { note: '公司、大學的網路混合<b>有線與無線</b>、多台<b>交換器與路由器</b>。' , extra: tag(580, 115, '對外連到 ISP 的企業鏈路', { to: [580, 160] }) },
      { note: 'Ethernet 有線接取 100 Mbps / 1 Gbps / 10 Gbps；WiFi 11 / 54 / 450 Mbps。', move: [{ path: ['PC1', 'SW1', '機構路由', 'ISP'], label: 'PC1' }, { path: ['AP', 'SW2', '機構路由', '郵件/網頁'], label: '收信', color: C.green }] },
    ] };
  },
};

/* ── 實體媒介 ── */
const media = {
  h: 230,
  controls: [ctl('m', '媒介', [['tp', '雙絞線 Twisted pair'], ['coax', '同軸電纜 Coaxial'], ['fiber', '光纖 Fiber'], ['radio', '無線電 Radio'], ['sat', '衛星 Satellite']])],
  build({ m }) {
    const info = {
      tp: ['兩條絕緣銅線互相纏繞（降低干擾）。Cat 5：100 Mbps / 1 Gbps；Cat 6：10 Gbps。', 'guided（導引式）：訊號在實體中傳', '電訊號'],
      coax: ['兩個<b>同心</b>銅導體，可雙向；寬頻：一條纜線上多個頻道，每頻道數百 Mbps。', 'guided：有線電視就是它', '電訊號'],
      fiber: ['玻璃纖維傳<b>光脈衝</b>，一個脈衝一個 bit。10–100 Gbps；錯誤率低、中繼器可相隔很遠、<b>不受電磁干擾</b>。', 'guided：骨幹網路主力', '光脈衝'],
      radio: ['沒有實體線路，用電磁頻譜，<b>廣播</b>性質；會受反射、遮蔽、干擾影響。地面微波 ≤45 Mbps、WiFi 數百 Mbps、4G 約數十 Mbps。', 'unguided（非導引式）', '電磁波'],
      sat: ['每頻道 ≤45 Mbps；<b>端到端延遲約 270 ms</b>（同步軌道 GEO）。低軌道 LEO 距離近、延遲低很多。', 'unguided', '上行'],
    }[m];
    const guided = ['tp', 'coax', 'fiber'].includes(m);
    const nodes = m === 'sat' ? [H('送端', 100, 185), B('衛星', 380, 45, 80), H('收端', 660, 185)] : [H('送端', 100, 110), H('收端', 660, 110)];
    let extra = '';
    if (m === 'tp') { let a = 'M135,110', b = 'M135,110'; for (let x = 135, k = 0; x < 620; x += 30, k++) { a += ` q15,${k % 2 ? 18 : -18} 30,0`; b += ` q15,${k % 2 ? -18 : 18} 30,0`; } extra = `<path d="${a}" style="fill:none;stroke:${C.blue};stroke-width:2"/><path d="${b}" style="fill:none;stroke:${C.amber};stroke-width:2"/>`; }
    if (m === 'coax') extra = R(135, 90, 495, 40, '', { rx: 18, stroke: C.gray }) + R(135, 100, 495, 20, '', { rx: 10, stroke: C.amber }) + L(135, 110, 630, 110, { color: C.amber, width: 4 });
    if (m === 'fiber') { let p = 'M140,110'; for (let x = 140, k = 0; x < 620; x += 60, k++) p += ` L${x + 60},${k % 2 ? 98 : 122}`; extra = R(135, 92, 495, 36, '', { rx: 16, stroke: C.teal }) + `<path d="${p}" style="fill:none;stroke:${C.teal};stroke-width:1.5;stroke-dasharray:4 3"/>` + tag(380, 160, '光在玻璃內全反射前進'); }
    if (m === 'radio') extra = [40, 75, 110].map((r) => `<path d="M${100 + r},${110 - r * 0.6} q${r * 0.45},${r * 0.6} 0,${r * 1.2}" style="fill:none;stroke:${C.purple};stroke-width:1.5"/>`).join('') + R(360, 70, 24, 80, '', { fill: C.gray }) + tag(372, 180, '障礙物：反射、遮蔽');
    const paths = m === 'sat' ? ['送端', '衛星', '收端'] : ['送端', '收端'];
    return { nodes, links: m === 'sat' ? links([['送端', '衛星'], ['衛星', '收端']], { dash: true }) : [], steps: [
      { note: info[0], extra: extra + T(380, 215, info[1], { bold: true }), dur: m === 'sat' ? 3500 : m === 'fiber' ? 900 : 1800, move: [0, 0.18, 0.36].map((d, k) => ({ path: paths, label: m === 'radio' || m === 'sat' ? info[2] : `bit ${k + 1}`, delay: d, end: d + 0.64, color: m === 'fiber' ? C.teal : C.blue, dy: m === 'radio' ? (k - 1) * 30 : 0 })) },
    ] };
  },
};

/* ── 儲存後轉送 ── */
const store = {
  h: 250,
  controls: [range('n', '鏈路數 N', 1, 4, 2), range('p', '封包數 P', 1, 4, 3), range('L', '封包長度 L (kbit)', 10, 100, 10, 10), ctl('R', '速率 R', [['100', '100 Mbps'], ['10', '10 Mbps'], ['1', '1 Mbps']])],
  build({ n, p, L: len, R: rate }) {
    const N = +n, P = +p, d = +len / +rate; /* ms */
    const xs = Array.from({ length: N + 1 }, (_, k) => 70 + (620 / N) * k);
    const nodes = xs.map((x, k) => (k === 0 ? H('來源', x, 110) : k === N ? H('目的', x, 110) : Rt(`R${k}`, x, 110)));
    const ls = chain(nodes.map((x) => x.id));
    const col = [C.blue, C.green, C.purple, C.teal];
    const steps = [];
    for (let t = 0; t <= N + P - 1; t++) {
      /* 第 i 個封包在第 t 個時槽走第 t−i 段鏈路 */
      let extra = '';
      const at = xs.map(() => []);
      for (let i = 0; i < P; i++) {
        const done = Math.max(0, Math.min(N, t - i));
        if (t - i < 0 || t === N + P - 1) at[t === N + P - 1 ? N : 0].push(i);
        else if (t - i >= N) at[N].push(i);
        else at[done].push(-1 - i);
      }
      at.forEach((list, k) => list.filter((i) => i >= 0).forEach((i, j) => { extra += R(xs[k] - 13, 148 + j * 20, 26, 17, i + 1, { fill: col[i], color: '#fff' }); }));
      const move = [];
      if (t < N + P - 1) for (let i = 0; i < P; i++) { const h = t - i; if (h >= 0 && h < N) move.push({ path: [nodes[h].id, nodes[h + 1].id], label: i + 1, color: col[i] }); }
      extra += T(380, 26, `時間 ${fmtT(t * d)} ${t < N + P - 1 ? `→ ${fmtT((t + 1) * d)}` : '（全部到齊）'}`, { bold: true, size: 14 })
        + tag(380, 58, `每段傳輸延遲 L/R = ${len} kbit / ${rate} Mbps = ${fmtT(d)}`);
      steps.push({
        note: t === N + P - 1
          ? `全部 ${P} 個封包到達：端到端延遲 = (N + P − 1) × L/R = (${N} + ${P} − 1) × ${fmtT(d)} = <b>${fmtT((N + P - 1) * d)}</b>（忽略傳播與排隊延遲）。只有 1 個封包時就是 N·L/R。`
          : `第 ${t + 1} 個時槽：${move.map((m) => `封包 ${m.label} 在 ${m.path[0]}→${m.path[1]}`).join('、')}。路由器必須<b>收完整個封包</b>才能往下送（store-and-forward）。`,
        extra, move, hold: 500,
      });
    }
    return { nodes, links: ls, steps };
  },
};

/* ── 排隊與掉包 ── */
const queue = {
  h: 290,
  controls: [range('rate', 'A、B 合計每單位時間送來幾個封包', 1, 4, 3), range('cap', '緩衝區大小', 2, 8, 4)],
  build({ rate, cap }) {
    const nodes = [H('A', 60, 60), H('B', 60, 220), Rt('R', 230, 140), Rt('R2', 610, 140), H('C', 710, 60), H('D', 710, 220)];
    const ls = links([['A', 'R'], ['B', 'R'], ['R', 'R2'], ['R2', 'C'], ['R2', 'D']]);
    const q = [], steps = [];
    let id = 0, total = 0;
    const view = () => R(290, 118, +cap * 30 + 8, 44, '', { fill: 'var(--card)' }) + q.map((n, k) => R(290 + +cap * 30 - 24 - k * 30 + 4, 124, 24, 32, n, { fill: C.blue, color: '#fff' })).join('')
      + T(294 + +cap * 15, 108, `輸出佇列 ${q.length}/${cap}`) + T(130, 130, '100 Mb/s', { cls: 'sub' }) + T(560, 165, '1.5 Mb/s ← 瓶頸', { color: C.red });
    for (let t = 1; t <= 6; t++) {
      const arr = Array.from({ length: +rate }, () => ++id);
      const lost = [];
      arr.forEach((n) => (q.length < +cap ? q.push(n) : lost.push(n)));
      const out = q.shift();
      total += lost.length;
      steps.push({
        note: `時間 ${t}：到達 <b>${rate}</b> 個、只送得出 <b>1</b> 個。${lost.length ? `<b>緩衝區滿了，封包 ${lost.join(', ')} 被丟棄 (packet loss)</b>` : q.length ? `有 ${q.length} 個在<b>排隊</b>（queueing delay）。` : '到多少送多少，不用排隊。'}（累計丟 ${total} 個）`,
        extra: view() + (lost.length ? tag(230, 250, `丟棄 ${lost.join(', ')}：可能由上一站或來源重傳，也可能就沒了`, { color: C.red }) : ''),
        move: [...arr.map((n, k) => ({ path: [k % 2 ? 'B' : 'A', 'R'], label: n, end: 0.55, delay: k * 0.05, color: lost.includes(n) ? C.red : C.blue })),
          { path: ['R', 'R2', n2(out)], label: out, color: C.green, delay: 0.5 }],
      });
    }
    function n2(n) { return n % 2 ? 'C' : 'D'; }
    return { nodes, links: ls, steps };
  },
};

/* ── 轉送與路由 ── */
const fwdroute = {
  h: 300,
  build() {
    const nodes = [H('來源', 50, 150), Rt('R1', 190, 150), Rt('R2', 390, 60), Rt('R3', 390, 240), Rt('R4', 570, 150), H('目的', 710, 150)];
    const ls = links([['來源', 'R1'], ['R1', 'R2'], ['R1', 'R3'], ['R2', 'R4'], ['R3', 'R4'], ['R4', '目的']]);
    const fib = (hl) => table('R1 的本地轉送表', ['標頭中的目的位址', '輸出鏈路'], [['0100', '1 (往 R2)'], ['0101', '2 (往 R3)'], ['0111', '2 (往 R3)'], ['1001', '1 (往 R2)']], hl);
    return { nodes, links: ls, steps: [
      { note: '<b>Routing（路由）</b>＝全域動作：用<b>路由演算法</b>決定封包從來源到目的走哪條路。', move: [['R1', 'R2'], ['R2', 'R4'], ['R4', 'R3'], ['R3', 'R1']].map((p) => ({ path: p, label: '路由訊息', color: C.purple })), extra: tag(390, 150, '整張網路一起算路徑') },
      { note: '算出的結果寫進每台路由器的<b>轉送表</b>。', tables: [fib([])], hl: ['R1'] },
      { note: '封包到達 R1，標頭目的位址 = 0111。', move: [{ path: ['來源', 'R1'], label: '0111' }], tables: [fib([])] },
      { note: '<b>Forwarding（轉送）</b>＝區域動作：R1 只查自己的表，把封包從輸入鏈路搬到輸出鏈路 2。', tables: [fib([2])], hl: ['R1-R3'], move: [{ path: ['R1', 'R3'], label: '0111', color: C.green }], extra: tag(190, 240, '只看自己的表\n不用知道全網', { to: [190, 180] }) },
      { note: '下一台路由器重複同樣的事，直到目的地。', move: [{ path: ['R3', 'R4', '目的'], label: '0111', color: C.green }] },
    ] };
  },
};

/* ── 電路交換 ── */
const circuit = {
  h: 320,
  controls: [ctl('s', '情境', [['ok', '撥打成功'], ['full', '鏈路已滿（被拒絕）']])],
  build({ s }) {
    const full = s === 'full';
    const nodes = [H('甲', 60, 70), Rt('S1', 220, 70), Rt('S2', 540, 70), Rt('S3', 540, 250), Rt('S4', 220, 250), H('乙', 700, 250)];
    const ls = links([['甲', 'S1'], ['S3', '乙']]);
    const trunk = (x1, y1, x2, y2, used) => [-12, -4, 4, 12].map((o, k) => L(x1 + (y1 === y2 ? 0 : o), y1 + (y1 === y2 ? o : 0), x2 + (y1 === y2 ? 0 : o), y2 + (y1 === y2 ? o : 0), { color: used.includes(k) ? (used.mine === k ? C.green : C.red) : 'var(--line)', width: used.includes(k) ? 3.5 : 1.3 })).join('');
    const use = (arr, mine) => Object.assign([...arr, ...(mine === undefined ? [] : [mine])], { mine });
    const draw = (top, right) => trunk(248, 70, 512, 70, top) + trunk(540, 92, 540, 228, right) + L(220, 92, 220, 228) + L(248, 250, 512, 250)
      + T(380, 40, '每條幹線切成 4 個電路');
    const busy = full ? use([0, 1, 2, 3]) : use([0]);
    const busyR = use([1, 2]);
    const steps = full ? [
      { note: 'S1–S2 的 4 個電路都被別人佔著（紅）。', extra: draw(busy, busyR) },
      { note: '甲想撥電話給乙，向網路要求保留資源。', move: [{ path: ['甲', 'S1'], label: '建立連線?' }], extra: draw(busy, busyR) },
      { note: '沒有空電路 → <b>通話被阻擋 (blocked)</b>。即使那 4 個通話此刻都沒人說話，也不能借用。', move: [{ path: ['S1', '甲'], label: '忙線', color: C.red }], extra: draw(busy, busyR) + tag(380, 140, '電路交換：不共享、滿了就拒絕', { color: C.red }) },
    ] : [
      { note: '紅色是別人佔用中的電路。甲要撥給乙。', extra: draw(use([0]), busyR), move: [{ path: ['甲', 'S1'], label: '建立連線?' }] },
      { note: '<b>呼叫建立 (call setup)</b>：沿路替這通電話<b>保留</b>資源：上方幹線的第 2 個電路、右側的第 1 個電路。', extra: draw(use([0], 1), use([1, 2], 0)), move: [{ path: ['S1', 'S2', 'S3', '乙'], label: '保留', color: C.green }] },
      { note: '傳送資料：走專屬電路，<b>保證速率</b>，交換器內沒有排隊延遲。', extra: draw(use([0], 1), use([1, 2], 0)), move: [{ path: ['甲', 'S1', 'S2', 'S3', '乙'], label: '語音', color: C.green }] },
      { note: '甲沉默時，這段電路<b>閒置浪費</b>，別人也不能用。傳統電話網路就是這樣。', extra: draw(use([0], 1), use([1, 2], 0)) + tag(380, 140, '保留 ≠ 有在用') },
    ];
    return { nodes, links: ls, steps };
  },
};

/* ── FDM / TDM ── */
const mux = {
  h: 260,
  controls: [ctl('t', '多工方式', [['fdm', 'FDM 分頻多工'], ['tdm', 'TDM 分時多工']])],
  build({ t }) {
    const col = [C.blue, C.green, C.amber, C.pink];
    const axis = arrow(90, 220, 720, 220, { color: C.gray }) + arrow(90, 220, 90, 20, { color: C.gray }) + T(720, 240, '時間', { anchor: 'end' }) + T(80, 20, '頻率', { anchor: 'end' });
    const block = (n) => {
      if (t === 'fdm') return col.map((c, u) => R(95, 40 + u * 45, n * 37, 41, n > 2 ? `使用者 ${u + 1}` : '', { fill: c, stroke: c, color: '#fff' })).join('');
      return Array.from({ length: n }, (_, k) => R(95 + k * 37, 40, 35, 176, (k % 4) + 1, { fill: col[k % 4], stroke: col[k % 4], color: '#fff' })).join('');
    };
    const notes = t === 'fdm'
      ? ['把頻寬切成窄<b>頻帶</b>，每通電話<b>整段時間</b>獨佔一個頻帶。', '使用者各自以該窄頻帶的最大速率傳，彼此不影響。', '<b>FDM：分「頻率」，時間全拿。</b>（廣播電台、有線電視也是）']
      : ['把時間切成<b>時槽 (slot)</b>，每通電話週期性分到固定時槽。', '輪到你時可使用<b>整個頻寬</b>，但只限自己的時槽。', '<b>TDM：分「時間」，頻率全拿。</b>速率 = 鏈路速率 ÷ 使用者數。'];
    return { nodes: [], links: [], steps: [4, 8, 16].map((n, k) => ({ note: notes[k], extra: axis + block(n) })) };
  },
};

/* ── 統計多工 ── */
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const over = (n) => { let s = 0; for (let k = 11; k <= n; k++) s += choose(n, k) * 0.1 ** k * 0.9 ** (n - k); return s; };
const statmux = {
  h: 300,
  controls: [range('n', '使用者人數 N', 10, 120, 35), { key: 'seed', label: '🎲 下一個瞬間', type: 'button' }],
  build({ n, seed }) {
    const N = +n, r = rng(seed * 131 + N);
    for (let i = 0; i < 5; i++) r();
    const on = Array.from({ length: N }, () => r() < 0.1);
    const act = on.filter(Boolean).length;
    const dots = on.map((a, i) => `<circle cx="${30 + (i % 20) * 24}" cy="${40 + Math.floor(i / 20) * 24}" r="9" style="fill:${a ? C.green : 'var(--node)'};stroke:var(--line)"/>`).join('');
    const p = over(N);
    return { nodes: [], links: [], steps: [{
      note: `每人活躍時用 100 Mbps、只有 10% 時間活躍，鏈路 1 Gbps。<br>電路交換：最多 <b>10</b> 人。封包交換 N = ${N}：「超過 10 人同時活躍」的機率 = Σ<sub>k=11</sub><sup>N</sup> C(N,k)·0.1<sup>k</sup>·0.9<sup>N−k</sup> = <b>${p < 0.0001 ? p.toExponential(1) : p.toFixed(4)}</b>。${N === 35 ? '這就是講義的 0.0004 來源。' : ''}`,
      extra: dots + T(260, 18, '● 綠 = 這個瞬間正在傳') + meter(520, 60, 210, (act * 100) / 1000, `目前需求 ${act * 100} / 1000 Mbps`, act > 10 ? C.red : C.green)
        + meter(520, 120, 210, Math.min(1, p * 20), `塞車機率 ${(p * 100).toFixed(p < 0.01 ? 3 : 1)}%`, C.amber)
        + tag(625, 180, act > 10 ? '超過 10 人：封包排隊、可能掉包' : '沒超過 10 人：人人順暢', { color: act > 10 ? C.red : C.green }),
    }] };
  },
};

/* ── ISP 結構 ── */
const isp = {
  h: 380,
  controls: [ctl('s', '演進步驟', [['1', '1. 兩兩直接相連'], ['2', '2. 一家全球 ISP'], ['3', '3. 多家 ISP + IXP'], ['4', '4. 區域 ISP'], ['5', '5. 內容供應商網路']])],
  build({ s }) {
    const k = +s;
    const acc = Array.from({ length: 8 }, (_, i) => B(`a${i}`, 50 + i * 94, 340, 62, { label: `接取${i + 1}` }));
    const nodes = [...acc];
    let ls = [];
    if (k === 1) acc.forEach((a, i) => acc.slice(i + 1).forEach((b) => ls.push({ a: a.id, b: b.id })));
    if (k === 1) acc.forEach((a, i) => { a.y = 190 + Math.sin((i / 8) * 6.28) * 130; a.x = 380 + Math.cos((i / 8) * 6.28) * 280; });
    if (k === 2) { nodes.push(B('全球', 380, 120, 220, { h: 60, label: '全球轉接 ISP' })); ls = acc.map((a) => ({ a: a.id, b: '全球' })); }
    if (k >= 3) {
      nodes.push(B('A', 200, 70, 120, { label: 'ISP A (Tier-1)' }), B('Bx', 560, 70, 120, { label: 'ISP B (Tier-1)' }), B('IXP', 380, 130, 60));
      ls.push({ a: 'A', b: 'IXP' }, { a: 'Bx', b: 'IXP' }, { a: 'A', b: 'Bx' });
      if (k === 3) acc.forEach((a, i) => ls.push({ a: a.id, b: i < 4 ? 'A' : 'Bx' }));
    }
    if (k >= 4) {
      nodes.push(B('R1', 190, 230, 90, { label: '區域 ISP' }), B('R2', 570, 230, 90, { label: '區域 ISP' }));
      ls.push({ a: 'R1', b: 'A' }, { a: 'R2', b: 'Bx' });
      acc.forEach((a, i) => ls.push({ a: a.id, b: i < 4 ? 'R1' : 'R2' }));
    }
    if (k === 5) {
      nodes.push(B('G', 380, 230, 130, { label: '內容商 (Google)', color: C.amber }));
      ls.push(...links([['G', 'IXP'], ['G', 'R1'], ['G', 'R2'], ['G', 'a3'], ['G', 'a4']]));
    }
    const model = { nodes, links: ls };
    const go = (path, label = '封包', color) => [{ path, label, color }];
    const info = {
      1: ['每個接取 ISP 兩兩直接相連 → 需要 <b>O(N²)</b> 條鏈路，<b>無法擴充</b>。', go(['a0', 'a5']), `${8 * 7 / 2} 條鏈路（N=8）；百萬個 ISP 就完全不可能`],
      2: ['全部接到一家<b>全球轉接 ISP</b>。接取 ISP 是<b>客戶</b>，付錢給<b>供應者</b>。', go(['a0', '全球', 'a7']), '只要 N 條鏈路'],
      3: ['這生意賺錢就會有<b>競爭者</b>。多家大 ISP 之間要互連：<b>對等鏈路 (peering)</b> 或經 <b>IXP（網際網路交換點）</b>。', go(['a0', 'A', 'IXP', 'Bx', 'a7']), 'peering：同級互連，通常不互相收費'],
      4: ['出現<b>區域 ISP</b>，幫接取 ISP 接上大 ISP，形成階層。', go(['a0', 'R1', 'A', 'IXP', 'Bx', 'R2', 'a7']), '接取 → 區域 → Tier-1'],
      5: ['<b>內容供應商網路</b>（Google、Microsoft、Akamai）自建專網連接資料中心，常<b>繞過</b> Tier-1 與區域 ISP，把內容送到使用者附近。', go(['a4', 'G'], '搜尋', C.green).concat(go(['G', 'a3'], '影片', C.green)), '中心：少數連接良好的大型網路'],
    }[k];
    return { ...model, steps: [{ note: info[0], move: info[1], extra: tag(380, 22, info[2]) }] };
  },
};

/* ── 四種延遲 ── */
const delay = {
  h: 300,
  controls: [ctl('L', '封包長度 L', [['8000', '1000 bytes'], ['80000', '10 kB'], ['800', '100 bytes']]), ctl('R', '傳輸速率 R', [['1', '1 Mbps'], ['10', '10 Mbps'], ['100', '100 Mbps'], ['1000', '1 Gbps']]), ctl('d', '鏈路長度 d', [['1', '1 km'], ['100', '100 km'], ['1000', '1000 km'], ['36000', '36000 km (衛星)']]), range('q', '前面排隊的封包數', 0, 5, 2)],
  build({ L: len, R: rate, d, q }) {
    const dproc = 0.002, dtrans = +len / (+rate * 1000), dprop = +d / 200, dq = +q * dtrans;
    const total = dproc + dq + dtrans + dprop;
    const nodes = [H('A', 40, 100), Rt('路由器', 180, 100), Rt('下一站', 710, 100)];
    const ls = links([['A', '路由器'], ['路由器', '下一站']]);
    const qbox = R(222, 78, 110, 44, '', { fill: 'var(--card)' }) + Array.from({ length: +q }, (_, k) => R(312 - k * 20, 84, 16, 32, '', { fill: C.gray })).join('') + T(277, 70, '輸出佇列');
    const parts = [['d_proc', dproc, C.purple], ['d_queue', dq, C.amber], ['d_trans', dtrans, C.blue], ['d_prop', dprop, C.green]];
    let x = 60;
    const bar = (upto) => { x = 60; return parts.slice(0, upto).map(([n, v, c]) => { const w = Math.max(2, (v / total) * 640); const out = R(x, 220, w, 26, w > 60 ? n : '', { fill: c, stroke: c, color: '#fff' }); x += w; return out; }).join('') + parts.map(([n, v, c], i) => R(60 + i * 165, 262, 12, 12, '', { fill: c, stroke: c }) + T(78 + i * 165, 272, `${n} ${fmtT(v)}`, { anchor: 'start' })).join('') + T(380, 208, '延遲比例（寬度按實際比例）'); };
    const s = (upto, note, extra, move, dur) => ({ note, extra: qbox + extra + bar(upto), move, dur });
    return { nodes, links: ls, steps: [
      s(1, `① <b>處理延遲 d<sub>proc</sub></b>：檢查位元錯誤、查表決定輸出鏈路。通常 &lt; 毫秒（這裡取 2 µs）。`, tag(180, 170, '檢查錯誤 + 查表', { to: [180, 118] }), [{ path: ['A', '路由器'], label: '封包' }]),
      s(2, `② <b>排隊延遲 d<sub>queue</sub></b>：在輸出鏈路前等待，取決於壅塞程度。前面有 ${q} 個封包 → ${q} × L/R = <b>${fmtT(dq)}</b>。`, tag(277, 165, '等前面的送完', { to: [277, 122] }), []),
      s(3, `③ <b>傳輸延遲 d<sub>trans</sub> = L/R</b> = ${len} bit / ${rate} Mbps = <b>${fmtT(dtrans)}</b>：把整個封包的 bit <b>推上</b>鏈路的時間。與距離無關！`, tag(360, 165, '把所有 bit 推出去', { to: [345, 105] }), [{ path: [[335, 100], [380, 100]], label: 'bit bit bit' }]),
      s(4, `④ <b>傳播延遲 d<sub>prop</sub> = d/s</b> = ${d} km / 2×10<sup>8</sup> m/s = <b>${fmtT(dprop)}</b>：一個 bit 在線上飛到對面的時間。與封包長度、R 無關！<br>總和 d<sub>nodal</sub> = <b>${fmtT(total)}</b>，最大宗是 <b>${parts.reduce((a, b) => (b[1] > a[1] ? b : a))[0]}</b>。`, tag(530, 165, 'bit 在介質中傳播 (≈2×10⁸ m/s)', { to: [530, 105] }), [{ path: [[345, 100], [680, 100]], label: '最後一個 bit', color: C.green }], 2600),
    ] };
  },
};

/* ── 車隊比喻 ── */
const caravan = {
  h: 230,
  controls: [ctl('s', '情境', [['slow', '車速 100 km/h、收費站每車 12 秒'], ['fast', '車速 1000 km/h、收費站每車 1 分鐘']])],
  build({ s }) {
    const fast = s === 'fast';
    const svc = fast ? 1 : 0.2, v = fast ? 1000 / 60 : 100 / 60; /* 分, km/分 */
    const times = fast ? [0, 3, 7, 10, 16] : [0, 1, 2, 32, 62];
    const X = (km) => 190 + (km / 100) * 450;
    const car = (x, y, i) => R(x - 9, y, 18, 12, i + 1, { fill: C.blue, stroke: C.blue, color: '#fff', size: 9 });
    const steps = times.map((t) => {
      let out = L(20, 120, 740, 120, { color: 'var(--line)', width: 3 }) + R(170, 78, 30, 60, '', { stroke: C.amber, sw: 2.5 }) + R(640, 78, 30, 60, '', { stroke: C.amber, sw: 2.5 })
        + T(185, 160, '收費站 1（路由器）') + T(655, 160, '收費站 2') + T(420, 140, '100 km（鏈路）') + T(380, 24, `t = ${t} 分鐘`, { bold: true, size: 15 });
      let wait = 0, arrived = 0;
      const gone = Math.min(10, Math.floor(t / svc + 1e-9));
      for (let i = 0; i < 10; i++) {
        const left = (i + 1) * svc;
        if (t < left) { out += car(160 - wait * 15, 100 + (wait % 2) * 14, i); wait++; }
        else {
          const km = Math.min(100, (t - left) * v);
          if (km >= 100) { out += car(665 + (arrived % 5) * 19, 40 + Math.floor(arrived / 5) * 15, i); arrived++; }
          else out += car(Math.max(Math.min(X(km), X(Math.min(100, (t - svc) * v)) - i * 20), 214 + (gone - 1 - i) * 20), 100, i);
        }
      }
      const note = fast
        ? { 0: '車 = bit，車隊 = 10 bit 的封包。收費站服務時間 = 每 bit 傳輸時間。', 3: '已有 3 輛出站並高速前進。', 7: '<b>第 1 輛已抵達收費站 2，但還有 3 輛卡在收費站 1！</b>傳播快、傳輸慢時，第一個 bit 到了下一站，封包尾巴可能還沒送出。', 10: '10 分鐘：最後一輛才離開收費站 1。', 16: '全部到齊：10 分（傳輸）+ 6 分（傳播）= <b>16 分</b>。' }[t]
        : { 0: '車 = bit，車隊 = 10 bit 的封包。Q：整隊多久後會排在收費站 2 前面？', 1: '收費站 1 一次服務一輛車（推一個 bit 上鏈路）。', 2: '整隊通過收費站 1 花 12 秒 × 10 = <b>120 秒</b>（傳輸延遲 L/R）。', 32: '在高速公路上行駛中（傳播）。', 62: '最後一輛到達：2 分 + 100 km ÷ 100 km/h = 2 + 60 = <b>62 分鐘</b>。' }[t];
      return { note, extra: out };
    });
    return { nodes: [], links: [], steps };
  },
};

/* ── 流量強度 ── */
const intensity = {
  h: 300,
  controls: [range('rho', '流量強度 La/R', 0.05, 1.2, 0.5, 0.05), ctl('p', '到達型態', [['random', '隨機 / 突發'], ['regular', '固定間隔']])],
  build({ rho, p }) {
    const x = +rho;
    const delayOf = (v) => (p === 'regular' ? (v <= 1 ? 0 : 10) : v >= 1 ? 10 : v / (1 - v));
    const pts = [];
    for (let v = 0; v <= 1.2001; v += 0.01) pts.push([v, delayOf(v)]);
    const c = chart(60, 40, 400, 200, { xmax: 1.2, ymax: 10, xlabel: '流量強度 La/R', ylabel: '平均排隊延遲', series: [{ pts, color: C.red }], xticks: [[0], [0.5], [1]], dots: [{ x, y: delayOf(x), label: `La/R = ${x.toFixed(2)}` }] });
    const n = Math.min(10, Math.round(delayOf(x)));
    const q = R(520, 110, 210, 44, '', { fill: 'none' }) + Array.from({ length: n }, (_, k) => R(710 - k * 20, 116, 16, 32, '', { fill: x >= 1 ? C.red : C.blue })).join('') + T(625, 100, '路由器佇列（示意）');
    const msg = x > 1 ? '到得比送得快：佇列無限增長，<b>平均延遲 → ∞</b>（實際上緩衝區滿了開始掉包）。' : x > 0.8 ? 'La/R → 1：延遲<b>急遽上升</b>。設計原則：流量強度不可超過 1。' : x < 0.3 ? 'La/R ≈ 0：幾乎不用排隊。' : '中等負載：偶爾排隊。';
    return { nodes: [], links: [], steps: [{ note: `L = 封包長度、a = 平均到達率（封包/秒）、R = 頻寬。${msg}${p === 'regular' ? '<br>固定間隔到達時，只要 La/R ≤ 1 就<b>不用排隊</b>——排隊延遲也取決於流量型態。' : ''}`, extra: c.svg + q }] };
  },
};

/* ── traceroute ── */
const traceroute = {
  h: 390,
  build() {
    const lanes = [{ x: 110, label: '來源' }, { x: 300, label: '路由器 1' }, { x: 490, label: '路由器 2' }, { x: 670, label: '目的' }];
    const go = (hop, y) => Array.from({ length: hop }, (_, k) => ({ a: k, b: k + 1, y: y + k * 12, label: k === 0 ? `TTL=${hop}` : '', dy: 12 }));
    const back = (hop, y) => [{ a: hop, b: 0, y: y + hop * 12, label: '回覆', color: C.green, dy: hop * 12 }];
    const steps = [];
    let y = 46;
    for (const [hop, ms] of [[1, '1 ms  1 ms  2 ms'], [2, '6 ms  5 ms  5 ms'], [3, '22 ms  18 ms  22 ms']]) {
      steps.push({ note: `送出 TTL = ${hop} 的探測封包（實際上送 <b>3 個</b>）。每經一台路由器 TTL 減 1。`, msgs: go(hop, y) });
      steps.push({ note: `${hop === 3 ? '目的主機' : `第 ${hop} 台路由器（TTL 變 0）`}回覆來源；來源量出<b>往返時間</b>。`, msgs: back(hop, y), marks: [{ lane: 0, y: y + hop * 24, text: ms.split('  ')[0] + ' …' }], tables: [table('traceroute 輸出（每列 3 次量測）', ['跳數', '節點', '延遲'], [['1', '路由器 1', '1 ms 1 ms 2 ms'], ['2', '路由器 2', '6 ms 5 ms 5 ms'], ['3', '目的', '22 ms 18 ms 22 ms']].slice(0, hop), [hop - 1])] });
      y += hop * 24 + 30;
    }
    steps.push({ note: '讀結果要注意：跨洋鏈路會讓延遲<b>突然跳高</b>；後面的跳數延遲偶爾<b>反而較小</b>（排隊延遲每次不同）；<code>* * *</code> 代表沒回應。Windows 指令：<code>tracert www.google.com</code>。' });
    return ladder(lanes, steps, { h: 390 });
  },
};

/* ── 吞吐量 ── */
const throughput = {
  h: 320,
  controls: [ctl('m', '情境', [['one', '一條連線'], ['ten', '10 條連線共用骨幹 R']]), range('rs', 'Rs 伺服器端 (Mbps)', 1, 20, 4), range('rc', 'Rc 客戶端 (Mbps)', 1, 20, 8), range('r', '骨幹 R (Mbps)', 10, 200, 50, 10)],
  build({ m, rs, rc, r }) {
    const s = +rs, c = +rc, R0 = +r;
    const pipe = (x1, x2, y, rate, label, hot) => R(x1, y - 6 - rate * 1.4, x2 - x1, 12 + rate * 2.8, '', { rx: 8, stroke: hot ? C.red : 'var(--line)', sw: hot ? 3 : 1.2 }) + T((x1 + x2) / 2, y + 4, label, { color: hot ? C.red : undefined, bold: hot });
    if (m === 'one') {
      const t = Math.min(s, c);
      const nodes = [Sv('伺服器', 60, 160), Rt('路由器', 380, 160), H('客戶端', 700, 160)];
      const extra = pipe(90, 350, 160, s, `Rs = ${s}`, s <= c) + pipe(410, 670, 160, c, `Rc = ${c}`, c <= s) + tag(s <= c ? 220 : 540, 80, '瓶頸鏈路 bottleneck', { color: C.red });
      return { nodes, links: [], steps: [{ note: `把鏈路想成水管：端到端吞吐量 = min(Rs, Rc) = <b>${t} Mbps</b>。傳 100 MB 檔案約需 ${(800 / t).toFixed(1)} 秒。<br><b>瞬時</b>吞吐量是某一刻的速率，<b>平均</b>吞吐量是一段時間的總量 ÷ 時間。`, extra, dur: 3200 - t * 100, move: [0, 0.2, 0.4].map((d) => ({ path: ['伺服器', '路由器', '客戶端'], label: 'bit', delay: d, end: d + 0.6 })) }] };
    }
    const share = R0 / 10, t = Math.min(s, c, share);
    const nodes = [Sv('S1', 60, 60), Sv('S2', 60, 160), Sv('S10', 60, 260), Rt('左', 260, 160), Rt('右', 500, 160), H('C1', 700, 60), H('C2', 700, 160), H('C10', 700, 260)];
    const ls = links([['S1', '左'], ['S2', '左'], ['S10', '左'], ['右', 'C1'], ['右', 'C2'], ['右', 'C10']]);
    const hot = t === share;
    const extra = R(290, 140, 180, 40, '', { rx: 10, stroke: hot ? C.red : 'var(--line)', sw: hot ? 3 : 1 }) + T(380, 165, `R = ${R0} → 每條 ${share}`, { bold: true }) + T(60, 310, `每條 Rs = ${s}`) + T(700, 310, `每條 Rc = ${c}`) + T(380, 210, '…共 10 條連線公平分享');
    return { nodes, links: ls, steps: [{ note: `每條連線吞吐量 = min(Rc, Rs, R/10) = min(${c}, ${s}, ${share}) = <b>${t} Mbps</b>。瓶頸在<b>${t === share ? '共用骨幹' : t === s ? '伺服器端接取鏈路' : '客戶端接取鏈路'}</b>。實務上瓶頸常在 Rc 或 Rs。`, extra, move: [['S1', 'C1'], ['S2', 'C2'], ['S10', 'C10']].map(([a, b]) => ({ path: [a, '左', '右', b], label: 'bit' })) }] };
  },
};

/* ── 安全威脅 ── */
const attack = {
  h: 330,
  controls: [ctl('t', '攻擊類型', [['dos', 'DoS / DDoS 阻斷服務'], ['sniff', '封包竊聽 sniffing'], ['spoof', 'IP 偽造 spoofing'], ['mal', '惡意軟體：病毒 vs 蠕蟲']])],
  build({ t }) {
    if (t === 'dos') {
      const bots = [1, 2, 3, 4, 5].map((i) => H(`bot${i}`, 260 + (i % 2) * 90, 40 + (i - 1) * 62));
      const nodes = [H('攻擊者', 60, 165, { color: C.red }), ...bots, Sv('目標', 690, 165), H('正常人', 560, 290)];
      const ls = [...links(bots.map((b) => ['攻擊者', b.id]), { dash: true }), ...links(bots.map((b) => [b.id, '目標'])), { a: '正常人', b: '目標' }];
      return { nodes, links: ls, steps: [
        { note: '① <b>選定目標</b>。', hl: ['目標'] },
        { note: '② 入侵網路上的主機組成 <b>botnet（殭屍網路）</b>。', move: bots.map((b) => ({ path: ['攻擊者', b.id], label: '惡意程式', color: C.red })) },
        { note: '③ 所有殭屍同時送大量假流量，耗盡伺服器或頻寬 → 正常使用者無法服務。這就是 <b>DDoS</b>。', move: [...bots.flatMap((b) => [0, 0.25].map((d) => ({ path: [b.id, '目標'], label: '垃圾', color: C.red, delay: d, end: d + 0.6 }))), { path: ['正常人', '目標'], label: '正常請求', drop: true, delay: 0.5 }], extra: tag(640, 70, '資源被假流量塞爆', { color: C.red, to: [680, 140] }) },
      ] };
    }
    if (t === 'sniff' || t === 'spoof') {
      const nodes = [Sv('A', 90, 80), H('C', 600, 80, { color: C.red }), H('B', 670, 270), Rt('R', 260, 270)];
      const bus = L(90, 180, 690, 180, { width: 4, color: C.gray }) + L(90, 100, 90, 180) + L(600, 95, 600, 180) + L(670, 260, 670, 180) + L(260, 250, 260, 180) + T(380, 200, '廣播介質（共享乙太網路 / 無線）');
      return t === 'sniff' ? { nodes, links: [], steps: [
        { note: 'B 送封包給 A。在廣播介質上，<b>每個人的網卡都收得到訊號</b>。', extra: bus, move: [{ path: [[670, 250], [670, 180], [90, 180], [90, 100]], label: 'src:B dst:A 密碼' }] },
        { note: 'C 把網卡設成<b>混雜模式 (promiscuous)</b>，照單全收並記錄——連明文密碼都看得到。Wireshark 就是這類工具。', extra: bus + tag(600, 30, '複製一份起來看', { color: C.red }), move: [{ path: [[670, 250], [670, 180], [90, 180], [90, 100]], label: 'src:B dst:A 密碼' }, { path: [[600, 180], [600, 100]], label: '複本', color: C.red, delay: 0.3 }] },
        { note: '防禦：<b>加密</b>（TLS，見第 2 章）讓竊聽到也看不懂。', extra: bus },
      ] } : { nodes, links: [], steps: [
        { note: '<b>IP spoofing</b>：C 送出的封包把<b>來源位址假填成 B</b>。', extra: bus + tag(520, 30, '實際是 C 送的', { color: C.red }), move: [{ path: [[600, 100], [600, 180], [90, 180], [90, 100]], label: 'src:B dst:A', color: C.red }] },
        { note: 'A 以為是 B 送的，回覆送到了 B。IP 本身<b>不驗證來源</b>，要靠更上層的認證。', extra: bus + tag(90, 30, 'A：這是 B 傳的吧？'), move: [{ path: [[90, 100], [90, 180], [670, 180], [670, 250]], label: 'src:A dst:B' }] },
      ] };
    }
    const nodes = [H('感染源', 80, 150, { color: C.red }), H('X', 340, 60), H('Y', 340, 250), H('Z', 600, 60), H('W', 600, 250)];
    const ls = links([['感染源', 'X'], ['感染源', 'Y'], ['Y', 'W'], ['Y', 'Z'], ['X', 'Z']]);
    return { nodes, links: ls, steps: [
      { note: '<b>病毒 (virus)</b>：需要使用者<b>接收並執行</b>某個物件（例如打開 email 附件）才會感染、再自我複製。', move: [{ path: ['感染源', 'X'], label: '附件.exe', color: C.red }], extra: tag(340, 110, '使用者點開 → 中毒', { to: [340, 80] }) },
      { note: '<b>蠕蟲 (worm)</b>：<b>被動收到</b>就能讓自己被執行（利用漏洞），不需要使用者動作，會自己擴散。', move: [{ path: ['感染源', 'Y', 'W'], label: '蠕蟲', color: C.purple }, { path: ['感染源', 'Y', 'Z'], label: '蠕蟲', color: C.purple }], extra: tag(470, 160, '沒人點任何東西也擴散') },
      { note: '<b>間諜軟體 (spyware)</b> 記錄按鍵、瀏覽紀錄並上傳；受感染主機可能被納入 botnet 發垃圾信或 DDoS。', move: ['X', 'Y'].map((h) => ({ path: [h, '感染源'], label: '按鍵紀錄', color: C.amber })) },
    ] };
  },
};

/* ── 分層：航空比喻 ── */
const airline = {
  h: 310,
  build() {
    const rows = [['票務服務', '購票', '客訴'], ['行李服務', '托運行李', '提領行李'], ['登機門服務', '登機', '下機'], ['跑道服務', '起飛', '降落'], ['航線服務', '航線飛行', '航線飛行']];
    const draw = (hl) => T(130, 26, '出發地', { bold: true }) + T(630, 26, '目的地', { bold: true }) + rows.map(([s, a, b], i) => R(70, 40 + i * 50, 620, 40, '', { fill: hl === i ? '#e0a80033' : 'none' }) + R(80, 45 + i * 50, 100, 30, a) + R(580, 45 + i * 50, 100, 30, b) + T(380, 65 + i * 50, s, { bold: true })).join('');
    const pathAt = [[130, 60], [130, 260], [630, 260], [630, 60]];
    return { nodes: [], links: [], steps: [
      { note: '搭飛機是一連串步驟。把<b>出發與抵達的對應步驟</b>看成同一層，每一層提供一種服務。', extra: draw() },
      { note: '旅客（資料）在出發地由上往下經過每層、飛到目的地、再由下往上。', extra: draw(), dur: 4200, move: [{ path: pathAt, label: '旅客' }] },
      { note: '每層<b>靠自己的內部動作</b>實作服務，並<b>依賴下一層</b>提供的服務。', extra: draw(2) },
      { note: '分層的好處：結構清楚、<b>模組化</b>——改登機流程不影響其他層。缺點：可能重複功能、跨層資訊不易利用。', extra: draw(2) + tag(380, 292, '只要介面不變，內部怎麼改都行') },
    ] };
  },
};

/* ── 封裝與解封裝 ── */
const HDR = { M: [C.gray, 'M'], Ht: [C.green, 'Ht'], Hn: [C.blue, 'Hn'], Hl: [C.amber, 'Hl'] };
const pdu = (x, y, parts) => parts.map((p, i) => R(x + i * 34, y, 32, 24, HDR[p][1], { fill: HDR[p][0], stroke: HDR[p][0], color: '#fff' })).join('');
const encap = {
  h: 380,
  build() {
    const LN = ['應用 application', '傳輸 transport', '網路 network', '鏈結 link', '實體 physical'];
    const Y = [70, 120, 170, 220, 270];
    const cols = [{ x: 90, n: '來源主機', layers: [0, 1, 2, 3, 4] }, { x: 290, n: '交換器', layers: [3, 4] }, { x: 470, n: '路由器', layers: [2, 3, 4] }, { x: 660, n: '目的主機', layers: [0, 1, 2, 3, 4] }];
    const base = (hl) => cols.map((c, k) => T(c.x, 30, c.n, { bold: true }) + c.layers.map((i) => R(c.x - 66, Y[i], 132, 42, LN[i], { fill: hl && hl[0] === k && hl[1] === i ? '#e0a80044' : 'var(--node)', size: 11 })).join('')).join('');
    const show = (col, layer, parts, name) => pdu(Math.min(600, cols[col].x - parts.length * 17), 325, parts) + T(cols[col].x, 366, name, { bold: true });
    const s = (col, layer, parts, name, note) => ({ note, extra: base([col, layer]) + show(col, layer, parts, name) });
    const run = (path, label) => [{ path, label }];
    return { nodes: [], links: [], steps: [
      s(0, 0, ['M'], 'message 訊息', '應用層產生<b>訊息 (message)</b> M。'),
      s(0, 1, ['Ht', 'M'], 'segment 區段', '傳輸層加上傳輸標頭 H<sub>t</sub> → <b>segment</b>。'),
      s(0, 2, ['Hn', 'Ht', 'M'], 'datagram 資料報', '網路層加上 H<sub>n</sub>（含來源/目的 IP）→ <b>datagram</b>。'),
      s(0, 3, ['Hl', 'Hn', 'Ht', 'M'], 'frame 訊框', '鏈結層加上 H<sub>l</sub> → <b>frame</b>。這一層層包起來就是<b>封裝 (encapsulation)</b>。'),
      { note: '實體層把 bit 送上線，到達<b>鏈結層交換器</b>。', extra: base([1, 4]) + show(1, 4, ['Hl', 'Hn', 'Ht', 'M'], 'bit 流'), move: run([[90, 291], [90, 318], [290, 318], [290, 291]], 'bits') },
      s(1, 3, ['Hl', 'Hn', 'Ht', 'M'], 'frame', '<b>交換器只到第 2 層</b>：看鏈結標頭決定從哪個埠送出，不看 IP。'),
      { note: '送往路由器。', extra: base([2, 4]) + show(2, 4, ['Hl', 'Hn', 'Ht', 'M'], 'bit 流'), move: run([[290, 291], [290, 318], [470, 318], [470, 291]], 'bits') },
      s(2, 2, ['Hn', 'Ht', 'M'], 'datagram', '<b>路由器到第 3 層</b>：拆掉舊的 H<sub>l</sub>，看 IP 決定下一跳，再包上<b>新的</b> H<sub>l</sub>。'),
      { note: '送到目的主機。', extra: base([3, 4]) + show(3, 4, ['Hl', 'Hn', 'Ht', 'M'], 'bit 流'), move: run([[470, 291], [470, 318], [660, 318], [660, 291]], 'bits') },
      s(3, 2, ['Hn', 'Ht', 'M'], 'datagram', '目的主機由下往上<b>解封裝</b>：鏈結層去掉 H<sub>l</sub>…'),
      s(3, 1, ['Ht', 'M'], 'segment', '…網路層去掉 H<sub>n</sub>…'),
      s(3, 0, ['M'], 'message', '…傳輸層去掉 H<sub>t</sub>，應用層拿回原本的訊息 M。'),
    ] };
  },
};

/* ── OSI vs Internet ── */
const osi = {
  h: 330,
  controls: [],
  state: () => ({ pick: 'a' }),
  click(v, k) { v.pick = k; },
  build({ pick }) {
    const info = {
      a: ['應用層', '支援網路應用。協定：HTTP、SMTP、IMAP、DNS。資料單位：message。'],
      p: ['表現層（OSI 才有）', '讓應用理解資料意義：加密、壓縮、機器格式轉換。Internet 若需要，由應用層自己做。'],
      s: ['會議層（OSI 才有）', '資料交換的同步、檢查點、復原。Internet 若需要，由應用層自己做。'],
      t: ['傳輸層', '行程到行程 (process-to-process) 的資料傳送：TCP、UDP。資料單位：segment。'],
      n: ['網路層', '把 datagram 從來源送到目的：IP、路由協定。資料單位：datagram。'],
      l: ['鏈結層', '相鄰網路元件之間傳資料：Ethernet、WiFi (802.11)、PPP。資料單位：frame。'],
      y: ['實體層', '線路上的 bit。'],
    };
    const stack = (x, keys, title) => T(x + 80, 22, title, { bold: true }) + keys.map((k, i) => R(x, 34 + i * 40, 160, 36, info[k][0].replace('（OSI 才有）', ''), { key: k, fill: pick === k ? '#e0a80055' : k === 'p' || k === 's' ? '#8b5cf633' : 'var(--node)' })).join('');
    return { nodes: [], links: [], steps: [{ note: `<b>${info[pick][0]}</b>：${info[pick][1]}<br>👆 點任一層看說明。`, extra: stack(120, ['a', 't', 'n', 'l', 'y'], 'Internet 協定堆疊（5 層）') + stack(470, ['a', 'p', 's', 't', 'n', 'l', 'y'], 'ISO/OSI 參考模型（7 層）') }] };
  },
};

/* ── 歷史 ── */
const history = {
  h: 170,
  controls: [],
  state: () => ({ era: 0 }),
  click(v, k) { v.era = +k; },
  build({ era }) {
    const E = [
      ['1961–72', '封包交換原理', 'Kleinrock 排隊理論 (1961)、Baran (1964)、ARPAnet 構想 (1967) 與第一個節點 (1969)、NCP 協定與第一個 email 程式 (1972)。'],
      ['1972–80', '網路互連', 'ALOHAnet (1970)、Cerf & Kahn 互連架構 (1974)：極簡、自治、best-effort、無狀態路由、分散控制；Ethernet (1976)。'],
      ['1980–90', '新協定', 'SMTP (1982)、TCP/IP 部署與 DNS (1983)、FTP (1985)、TCP 壅塞控制 (1988)。'],
      ['1990–2000s', '商業化與 Web', 'ARPAnet 除役、NSF 開放商用 (1991)、Web：HTML/HTTP (Berners-Lee)、Mosaic (1994)、即時通訊與 P2P。'],
      ['2005–至今', '無所不在', '智慧型手機 (2007)、寬頻與 4G/5G/WiFi、社群網路、內容商自建網路、雲端運算。'],
    ];
    const extra = L(40, 70, 720, 70, { width: 3 }) + E.map(([y, n], i) => `<g data-k="${i}" class="click"><circle cx="${80 + i * 150}" cy="70" r="${+era === i ? 16 : 11}" style="fill:${+era === i ? C.amber : 'var(--card)'};stroke:${C.amber};stroke-width:3"/>${T(80 + i * 150, 40, y, { bold: true })}${T(80 + i * 150, 108, n)}</g>`).join('');
    return { nodes: [], links: [], steps: [{ note: `<b>${E[era][0]} ${E[era][1]}</b>：${E[era][2]}<br>👆 點時間軸上的節點。`, extra }] };
  },
};

export default {
  'ch1-internet': internet, 'ch1-protocol': protocol, 'ch1-access': access, 'ch1-media': media, 'ch1-store': store, 'ch1-queue': queue,
  'ch1-fwdroute': fwdroute, 'ch1-circuit': circuit, 'ch1-mux': mux, 'ch1-statmux': statmux, 'ch1-isp': isp, 'ch1-delay': delay,
  'ch1-caravan': caravan, 'ch1-intensity': intensity, 'ch1-traceroute': traceroute, 'ch1-throughput': throughput, 'ch1-attack': attack,
  'ch1-airline': airline, 'ch1-osi': osi, 'ch1-encap': encap, 'ch1-history': history,
};
