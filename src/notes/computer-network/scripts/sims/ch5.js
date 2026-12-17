import { C, T, R, table } from '../engine.js';

const H = (id, x, y, extra = {}) => ({ id, type: 'host', x, y, ...extra });
const Rt = (id, x, y, extra = {}) => ({ id, type: 'router', x, y, ...extra });
const D = (id, x, y, extra = {}) => ({ id, type: 'dot', x, y, ...extra });
const links = (pairs, extra = {}) => pairs.map(([a, b]) => ({ a, b, ...extra }));
const chain = (ids) => ids.slice(1).map((b, k) => ({ a: ids[k], b }));
const inf = (v) => (v === Infinity ? '∞' : v);

/* ---------- 共用圖 ---------- */
const GRAPHS = {
  a: {
    name: '圖 1（u~z，投影片 14）',
    pos: { u: [90, 170], v: [240, 70], x: [240, 270], w: [500, 70], y: [500, 270], z: [660, 170] },
    edges: [['u', 'v', 2], ['u', 'x', 1], ['u', 'w', 5], ['v', 'x', 2], ['v', 'w', 3], ['x', 'w', 3], ['x', 'y', 1], ['w', 'y', 1], ['w', 'z', 5], ['y', 'z', 2]],
  },
  b: {
    name: '圖 2（投影片 16）',
    pos: { u: [70, 190], w: [280, 190], x: [350, 40], v: [350, 310], y: [500, 190], z: [690, 190] },
    edges: [['u', 'v', 7], ['u', 'w', 3], ['u', 'x', 5], ['w', 'v', 3], ['w', 'x', 4], ['w', 'y', 8], ['v', 'y', 4], ['x', 'y', 7], ['x', 'z', 9], ['y', 'z', 2]],
  },
};
/* 邊太擠時，把成本標籤移到不重疊的位置 */
const AT = { 'x-w': 0.68, 'v-x': 0.42, 'w-y': 0.45, 'u-w': 0.62 };

/* 網路抽象成圖 G = (N, E) */
const graph = {
  h: 340,
  build() {
    const G = GRAPHS.a;
    const nodes = Object.entries(G.pos).map(([n, [x, y]]) => D(n, x, y));
    const ls = G.edges.map(([a, b, c]) => ({ a, b, label: c, at: AT[`${a}-${b}`] }));
    return { nodes, links: ls, steps: [{ note: '<b>圓圈</b> = 路由器（N），<b>線</b> = 鏈路（E），<b>線上的數字</b> = 鏈路成本 c。路由演算法就是在這張圖上找最小成本路徑。', extra: T(380, 325, 'G = (N, E)　例：c(u,v) = 2、c(u,w) = 5', { bold: true }) }] };
  },
};

/* 1 Dijkstra */
const dijkstra = {
  h: 350,
  controls: [
    { key: 'g', label: '網路圖', type: 'select', options: [['a', GRAPHS.a.name], ['b', GRAPHS.b.name]] },
    { key: 's', label: '來源節點', type: 'select', options: ['u', 'v', 'w', 'x', 'y', 'z'].map((n) => [n, n]) },
  ],
  build({ g, s }) {
    const G = GRAPHS[g];
    const names = Object.keys(G.pos);
    const nb = Object.fromEntries(names.map((n) => [n, []]));
    G.edges.forEach(([a, b, c]) => { nb[a].push([b, c]); nb[b].push([a, c]); });
    const dist = Object.fromEntries(names.map((n) => [n, Infinity])), prev = {};
    dist[s] = 0;
    nb[s].forEach(([b, c]) => { dist[b] = c; prev[b] = s; });
    const done = [s], others = names.filter((n) => n !== s), rows = [], steps = [];
    const links_ = G.edges.map(([a, b, c]) => ({ a, b, label: c, at: AT[`${a}-${b}`] }));
    const snap = (note, extraHl = [], move = []) => {
      rows.push([rows.length, done.join(''), ...others.map((n) => (done.includes(n) ? '' : dist[n] === Infinity ? '∞' : `${dist[n]},${prev[n]}`))]);
      const nodes = names.map((n) => D(n, ...G.pos[n], { color: done.includes(n) ? C.green : undefined, sub: n === s ? '來源' : `D=${inf(dist[n])}${prev[n] ? `, p=${prev[n]}` : ''}` }));
      steps.push({ note, nodes, move, hl: [...done.filter((n) => n !== s).map((n) => `${prev[n]}-${n}`), ...extraHl], tables: [table('Dijkstra 計算表：D(v),p(v)', ['步驟', "N'", ...others.map((n) => `D(${n}),p(${n})`)], rows.map((r) => [...r]), [rows.length - 1])] });
    };
    snap(`<b>初始化</b>：N' = {${s}}。和 ${s} 直接相鄰的節點 D = 鏈路成本，其他 D = ∞。`, [s]);
    while (done.length < names.length) {
      const open = names.filter((n) => !done.includes(n));
      const w = open.reduce((a, b) => (dist[b] < dist[a] ? b : a));
      done.push(w);
      const changes = [], move = [];
      nb[w].forEach(([b, c]) => {
        if (done.includes(b)) return;
        const alt = dist[w] + c;
        move.push({ path: [w, b], label: `${dist[w]}+${c}`, color: alt < dist[b] ? C.green : C.gray });
        if (alt < dist[b]) { changes.push(`D(${b}) = min(${inf(dist[b])}, ${dist[w]}+${c}) = <b>${alt}</b>`); dist[b] = alt; prev[b] = w; }
        else changes.push(`D(${b}) 維持 ${dist[b]}（經 ${w} 要 ${alt}）`);
      });
      snap(`不在 N' 中 D 最小的是 <b>${w}</b> (D=${dist[w]}) → 加入 N'。更新它的鄰居：${changes.join('；') || '沒有需要更新的鄰居'}`, [w], move);
    }
    const hop = (n) => { while (prev[n] !== s) n = prev[n]; return n; };
    steps.push({ note: `完成！沿著 predecessor 往回追就得到<b>最短路徑樹</b>（黃線），再由樹得到 ${s} 的<b>轉送表</b>。`, nodes: steps.at(-1).nodes, hl: others.map((n) => `${prev[n]}-${n}`), tables: [table(`${s} 的轉送表`, ['目的', '輸出鏈路', '最小成本'], others.map((n) => [n, `(${s}, ${hop(n)})`, dist[n]]))] });
    return { nodes: steps[0].nodes, links: links_, steps };
  },
};

/* 2 震盪 */
const oscillation = {
  h: 320,
  build() {
    const pos = { a: [380, 45], d: [180, 160], b: [580, 160], c: [380, 275] };
    const nodes = Object.entries(pos).map(([id, p]) => D(id, ...p, { sub: { a: '目的地', d: '流量 1', c: '流量 e (<1)', b: '流量 1' }[id] }));
    const ls = links([['d', 'a'], ['a', 'b'], ['b', 'c'], ['c', 'd']]);
    const lbl = (ab, ba) => T(245, 92, `d→a: ${ab[0]}`) + T(515, 92, `b→a: ${ab[1]}`) + T(250, 232, `c↔d: ${ba[0]}`) + T(510, 232, `c↔b: ${ba[1]}`);
    const flow = (path, label) => ({ path, label, color: C.red });
    return { nodes, links: ls, steps: [
      { note: '鏈路成本 = <b>目前的流量</b>（有方向性）。d、c、b 要送到 a，流量 1、e、1。一開始 c 走左邊（經 d）還是右邊依成本決定。', extra: lbl(['1+e', '1'], ['e (c→d)', '0']), move: [flow(['d', 'a'], '1'), flow(['c', 'd', 'a'], 'e'), flow(['b', 'a'], '1')] },
      { note: '重新跑 LS：右邊（順時針）成本是 0 比較便宜 → d、c 全部改走<b>右邊</b>，右邊突然變塞。', extra: lbl(['0', '2+e'], ['1 (d→c)', '1+e (c→b)']), move: [flow(['d', 'c', 'b', 'a'], '1'), flow(['c', 'b', 'a'], 'e'), flow(['b', 'a'], '1')] },
      { note: '再算一次：現在左邊成本 0 → 大家又全部改走<b>左邊</b>。', extra: lbl(['2+e', '0'], ['1+e (c→d)', '1 (b→c)']), move: [flow(['b', 'c', 'd', 'a'], '1'), flow(['c', 'd', 'a'], 'e'), flow(['d', 'a'], '1')] },
      { note: '又翻回右邊……路由在兩邊之間來回跳：<b>oscillation 震盪</b>。原因是鏈路成本隨流量改變。', extra: lbl(['0', '2+e'], ['1 (d→c)', '1+e (c→b)']), move: [flow(['d', 'c', 'b', 'a'], '1'), flow(['c', 'b', 'a'], 'e'), flow(['b', 'a'], '1')] },
    ] };
  },
};

/* 3 距離向量：3x3 網格 */
const DVN = 'abcdefghi'.split('');
const DVE = [['a', 'b', 8], ['b', 'c', 1], ['a', 'd', 1], ['b', 'e', 1], ['d', 'e', 1], ['e', 'f', 1], ['d', 'g', 1], ['e', 'h', 1], ['f', 'i', 1], ['g', 'h', 1], ['h', 'i', 1]];
function dvRounds() {
  const nb = Object.fromEntries(DVN.map((n) => [n, {}]));
  DVE.forEach(([a, b, c]) => { nb[a][b] = c; nb[b][a] = c; });
  const vec = (f) => Object.fromEntries(DVN.map((n) => [n, f(n)]));
  const rounds = [vec((x) => vec((y) => (x === y ? { d: 0 } : y in nb[x] ? { d: nb[x][y], via: y } : { d: Infinity })))];
  for (;;) {
    const old = rounds.at(-1);
    let changed = false;
    const next = vec((x) => vec((y) => {
      if (x === y) return { d: 0 };
      let best = { d: Infinity };
      for (const [v, c] of Object.entries(nb[x])) if (c + old[v][y].d < best.d) best = { d: c + old[v][y].d, via: v };
      if (best.d !== old[x][y].d) changed = true;
      return best;
    }));
    if (!changed) return { nb, rounds };
    rounds.push(next);
  }
}
const dvgrid = {
  h: 390,
  state: () => ({ pick: 'b' }),
  click(v, k) { v.pick = k; return 'keep'; },
  controls: [{ key: 'dst', label: '節點下方顯示到哪個目的地的距離', type: 'select', options: DVN.map((n) => [n, n]), value: 'c', jump: 'keep' }],
  build({ pick, dst }) {
    const { nb, rounds } = dvRounds();
    const at = (n) => { const k = DVN.indexOf(n); return [130 + (k % 3) * 250, 50 + Math.floor(k / 3) * 135]; };
    const ls = DVE.map(([a, b, c]) => ({ a, b, label: c }));
    const all = DVE.flatMap(([a, b]) => [{ path: [a, b], label: 'DV', color: C.purple }, { path: [b, a], label: 'DV', color: C.purple }]);
    const steps = rounds.map((r, t) => {
      const old = rounds[t - 1];
      const changed = old ? DVN.filter((x) => DVN.some((y) => r[x][y].d !== old[x][y].d)) : [];
      const rows = DVN.map((y) => {
        const e = r[pick][y];
        let how = y === pick ? '自己' : t === 0 ? '只知道鄰居' : Object.entries(nb[pick]).map(([v, c]) => `${c}+${inf(old[v][y].d)}(${v})`).join(', ');
        return [y, inf(e.d), e.via ?? '—', how];
      });
      return {
        nodes: DVN.map((n) => D(n, ...at(n), { key: n, color: n === pick ? C.blue : changed.includes(n) ? C.amber : undefined, sub: `→${dst}: ${inf(r[n][dst].d)}` })),
        note: t === 0 ? '<b>t=0</b>：每個節點只知道到<b>直接鄰居</b>的成本，其他都是 ∞。接著把自己的距離向量送給鄰居。（<b>點任一節點</b>看它的 DV）' : `<b>t=${t}</b>：收到鄰居的 DV → 用 Bellman-Ford 重算 → 有變化才再通知鄰居。本輪有變化的節點（橘框）：${changed.join(', ')}${t === rounds.length - 1 ? '<br><b>下一輪沒有任何變化，演算法自行停止（收斂）。</b>' : ''}`,
        move: t === 0 ? [] : all,
        tables: [table(`節點 ${pick} 的距離向量 (t=${t})`, ['目的 y', `D${pick}(y)`, '下一跳', 'min 的候選：c(鄰居) + 鄰居到 y 的距離'], rows, DVN.map((y, k) => (old && r[pick][y].d !== old[pick][y].d ? k : -1)).filter((k) => k >= 0))],
      };
    });
    return { nodes: steps[0].nodes, links: ls, steps };
  },
};

/* 4 鏈路成本改變 */
const dvchange = {
  h: 230,
  controls: [
    { key: 'm', label: 'x–y 成本從 4 變成', type: 'select', options: [['1', '1（好消息）'], ['60', '60（壞消息）']] },
    { key: 'pr', label: 'Poisoned reverse（補充）', type: 'select', options: [['0', '關'], ['1', '開']] },
  ],
  build({ m, pr }) {
    const nodes = [D('x', 180, 170), D('y', 380, 50), D('z', 580, 170)];
    const cxy = +m, poison = pr === '1';
    let dy = 4, dz = 5, viaY = 'x', viaZ = 'y';
    const make = (note, move = []) => ({
      note, move,
      nodes: [D('x', 180, 170), D('y', 380, 50, { sub: `到 x: ${dy}（經 ${viaY}）`, subTop: false }), D('z', 580, 170, { sub: `到 x: ${dz}（經 ${viaZ}）` })],
      cost: { 'x-y': cxy },
    });
    const steps = [{ note: '穩定狀態：y 直接到 x 成本 4；z 經 y 到 x 成本 4+1 = 5。', nodes: [D('x', 180, 170), D('y', 380, 50, { sub: '到 x: 4（經 x）' }), D('z', 580, 170, { sub: '到 x: 5（經 y）' })], cost: { 'x-y': 4 } }];
    const calcY = () => { const fromZ = poison && viaZ === 'y' ? Infinity : dz; const d = Math.min(cxy, 1 + fromZ); return { d, via: d === cxy ? 'x' : 'z', fromZ }; };
    const calcZ = () => { const fromY = poison && viaY === 'z' ? Infinity : dy; const d = Math.min(50, 1 + fromY); return { d, via: d === 50 ? 'x' : 'y', fromY }; };
    let turn = 'y', count = 0, stable = 0;
    while (stable < 2 && count < 60) {
      if (turn === 'y') {
        const r = calcY();
        const same = r.d === dy && r.via === viaY;
        dy = r.d; viaY = r.via;
        stable = same ? stable + 1 : 0;
        const tell = poison && viaY === 'z' ? '∞' : dy;
        steps.push(make(`${count === 0 ? `y 偵測到鏈路成本變成 ${cxy}。` : ''}y 重算：min(直接 ${cxy}, 1 + z 說的 ${inf(r.fromZ)}) = <b>${dy}</b>${same ? '（沒變，不通知）' : `，通知 z：「我到 x 是 ${tell}」`}`, same ? [] : [{ path: ['y', 'z'], label: `Dy(x)=${tell}`, color: C.purple }]));
        turn = 'z';
      } else {
        const r = calcZ();
        const same = r.d === dz && r.via === viaZ;
        dz = r.d; viaZ = r.via;
        stable = same ? stable + 1 : 0;
        const tell = poison && viaZ === 'y' ? '∞' : dz;
        steps.push(make(`z 重算：min(直接 50, 1 + y 說的 ${inf(r.fromY)}) = <b>${dz}</b>${same ? '（沒變，不通知）' : `，通知 y：「我到 x 是 ${tell}」`}`, same ? [] : [{ path: ['z', 'y'], label: `Dz(x)=${tell}`, color: C.purple }]));
        turn = 'y';
      }
      count++;
    }
    const msgs = steps.filter((s) => s.move?.length).length;
    steps.push({ ...steps.at(-1), move: [], note: m === '1' ? `收斂！只交換了 ${msgs} 則訊息：<b>好消息傳得快</b>。` : poison ? `收斂！只交換了 ${msgs} 則訊息。z 走 y 時就告訴 y「我到 x 是 ∞」，y 不會誤以為可以繞回來（但更大的迴圈仍可能解不掉）。` : `收斂！但交換了 <b>${msgs}</b> 則訊息：y 和 z 互相以為可以靠對方，距離一步步往上爬：<b>壞消息傳得慢 (count-to-infinity)</b>，途中封包在 y↔z 間繞圈。` });
    return { nodes, links: [{ a: 'x', b: 'y', label: cxy }, { a: 'y', b: 'z', label: 1 }, { a: 'x', b: 'z', label: 50 }], steps };
  },
};

/* 5 AS 與 OSPF 階層 */
const ospf = {
  h: 340,
  build() {
    const nodes = [Rt('bd', 380, 35, { label: '邊界路由器', sub: '' }), Rt('bb', 380, 110, { label: '骨幹路由器' }),
      Rt('A1', 140, 160, { label: 'ABR 1' }), Rt('A2', 380, 185, { label: 'ABR 2' }), Rt('A3', 620, 160, { label: 'ABR 3' }),
      Rt('p', 70, 280, { label: '' }), Rt('q', 210, 280, { label: '' }), Rt('r', 310, 290, { label: '' }), Rt('s', 450, 290, { label: '' }), Rt('t', 550, 280, { label: '' }), Rt('u', 690, 280, { label: '' })];
    const ls = links([['bd', 'bb'], ['bb', 'A1'], ['bb', 'A2'], ['bb', 'A3'], ['A1', 'p'], ['A1', 'q'], ['p', 'q'], ['A2', 'r'], ['A2', 's'], ['r', 's'], ['A3', 't'], ['A3', 'u'], ['t', 'u']]);
    const regions = [{ x: 90, y: 5, w: 580, h: 205, label: '骨幹區域 backbone' }, { x: 15, y: 235, w: 250, h: 100, label: 'area 1', color: '#1d9a6c22' }, { x: 260, y: 235, w: 240, h: 100, label: 'area 2', color: '#c98a0a22' }, { x: 505, y: 235, w: 250, h: 100, label: 'area 3', color: '#8b5cf622' }];
    const fl = (pairs, label, color) => pairs.map(([a, b]) => ({ path: [a, b], label, color }));
    return { nodes, links: ls, regions, steps: [
      { note: 'OSPF 兩層階層：<b>local area</b> 與 <b>backbone</b>。整個圖是一個 AS。' },
      { note: '① <b>LSA 只在自己的區域內洪泛</b>。area 1 的路由器只知道 area 1 的詳細拓樸（同時其他區域各做各的）。', move: [...fl([['p', 'q'], ['q', 'A1'], ['p', 'A1']], 'LSA', C.green), ...fl([['r', 's'], ['s', 'A2']], 'LSA', C.amber), ...fl([['t', 'u'], ['u', 'A3']], 'LSA', C.purple)] },
      { note: '② <b>區域邊界路由器 (ABR)</b> 把區域內距離「摘要」後公告到骨幹。', move: fl([['A1', 'bb'], ['A2', 'bb'], ['A3', 'bb']], '摘要', C.blue) },
      { note: '③ 骨幹把摘要傳給其他 ABR；<b>邊界路由器</b>負責連到其他 AS。', move: fl([['bb', 'A1'], ['bb', 'A2'], ['bb', 'A3'], ['bb', 'bd']], '摘要', C.blue) },
      { note: '④ 跨區封包：區域內 → ABR → 骨幹 → 對方 ABR → 目的。內部路由器只需知道「往區外就交給 ABR」。', move: [{ path: ['p', 'A1', 'bb', 'A3', 'u'], label: '資料', color: C.red }], hl: ['p-A1', 'bb-A1', 'bb-A3', 'A3-u'] },
    ] };
  },
};

/* 6 BGP 公告 */
const asNodes = () => {
  const mk = (p, cx) => [D(`${p}a`, cx - 80, 150), D(`${p}b`, cx, 90), D(`${p}c`, cx + 80, 150), D(`${p}d`, cx, 215)];
  const nodes = [...mk(1, 120), ...mk(2, 380), ...mk(3, 620)];
  Object.assign(nodes.find((n) => n.id === '2a'), { x: 300 });
  const intra = [1, 2, 3].flatMap((p) => links([[`${p}a`, `${p}b`], [`${p}b`, `${p}c`], [`${p}c`, `${p}d`], [`${p}d`, `${p}a`]]));
  const inter = links([['1c', '2a'], ['2c', '3a'], ['1c', '3a']], { color: C.red });
  const regions = [{ x: 8, y: 55, w: 228, h: 200, label: 'AS1' }, { x: 268, y: 55, w: 224, h: 200, label: 'AS2' }, { x: 510, y: 55, w: 228, h: 200, label: 'AS3' }];
  return { nodes, links: [...intra, ...inter], regions };
};
const bgp = {
  h: 310,
  build() {
    const m = asNodes();
    m.nodes.push({ id: 'X', type: 'box', x: 620, y: 285, w: 110, h: 30, label: '子網路 X' });
    m.links.push({ a: '3d', b: 'X' });
    const adv = (a, b, label) => ({ path: [a, b], label, color: C.purple });
    const ib = (from, label) => ['a', 'b', 'd', 'c'].map((s) => `${from[0]}${s}`).filter((n) => n !== from).map((n) => adv(from, n, label));
    return { ...m, steps: [
      { note: '紅線是 AS 之間的鏈路。gateway router（1c、2a、2c、3a）同時跑 <b>eBGP</b> 與 <b>iBGP</b>。BGP session 建在半永久的 <b>TCP 連線</b>上。' },
      { note: '① 3a 用 <b>eBGP</b> 向 2c 公告路徑 <b>AS3,X</b>：這是 AS3 的<b>承諾</b>「往 X 的封包我幫你送」。', move: [adv('3a', '2c', 'AS3,X')], hl: ['2c-3a'] },
      { note: '② 2c 依 AS2 的政策決定接受，用 <b>iBGP</b> 告訴 AS2 內所有路由器（iBGP 是邏輯連線，不必是實體鄰居）。', move: ib('2c', 'AS3,X') },
      { note: '③ 2a 依政策用 eBGP 向 1c 公告 <b>AS2,AS3,X</b>（自己的 AS 號加在路徑前面：BGP 是 path vector）。', move: [adv('2a', '1c', 'AS2,AS3,X')], hl: ['1c-2a'] },
      { note: '④ 1c 同時從 3a 直接學到另一條路 <b>AS3,X</b>。一個目的地可能有多條路徑。', move: [adv('3a', '1c', 'AS3,X')], hl: ['1c-3a'] },
      { note: '⑤ 1c 依<b>政策</b>選擇 AS3,X，再用 iBGP 傳給 AS1 全部路由器。', move: ib('1c', 'AS3,X'), tables: [table('1c 學到的路由', ['AS path', '下一跳', '選用'], [['AS2, AS3, X', '2a', ''], ['AS3, X', '3a', '✔']], [1])] },
      { note: '⑥ 資料流向和公告方向<b>相反</b>：AS1 → AS3 → X。轉送表由 intra-AS（怎麼走到 1c）和 inter-AS（X 要從 1c 出去）共同決定。', move: [{ path: ['1a', '1b', '1c', '3a', '3d', 'X'], label: '往 X', color: C.red }] },
    ] };
  },
};

/* 7 Hot potato */
const hotpotato = {
  h: 290,
  controls: [
    { key: 'a', label: 'OSPF 成本 2d→2a', type: 'range', min: 50, max: 400, value: 201 },
    { key: 'c', label: 'OSPF 成本 2d→2c', type: 'range', min: 50, max: 400, value: 263 },
  ],
  build({ a, c }) {
    const m = asNodes();
    const pickA = +a <= +c;
    const g = pickA ? '2a' : '2c';
    const cost = T(318, 205, a, { bold: true }) + T(440, 205, c, { bold: true });
    const path = pickA ? ['2d', '2a', '1c', '3a', '3d'] : ['2d', '2c', '3a', '3d'];
    m.nodes.find((n) => n.id === '3d').sub = '通往 X';
    return { ...m, steps: [
      { note: '2d 經 iBGP 得知：去 X 可以走 2a（AS 路徑 <b>AS1,AS3,X</b>，較長）或走 2c（<b>AS3,X</b>，較短）。', extra: cost, move: [{ path: ['2a', '2d'], label: 'AS1,AS3,X', color: C.purple }, { path: ['2c', '2d'], label: 'AS3,X', color: C.purple }] },
      { note: `<b>Hot potato（燙手山芋）</b>：2d 只看<b>自己 AS 內</b>到 gateway 的成本：${a} ${pickA ? '≤' : '>'} ${c} → 選 <b>${g}</b>。不管後面要經過幾個 AS。`, extra: cost, hl: [`${g}-2d`] },
      { note: `封包盡快丟出 AS2：2d → ${g} → …${pickA ? '　注意：這條其實多繞了一個 AS！' : ''}`, extra: cost, move: [{ path, label: '往 X', color: C.red }] },
    ] };
  },
};

/* 8 BGP 政策 */
const policy = {
  h: 300,
  controls: [{ key: 'm', label: '情境', type: 'select', options: [['1', 'B 不幫別人做過境 (transit)'], ['2', '雙宿主客戶 x 不當跳板']] }],
  build({ m }) {
    const prov = (id, x, y) => ({ id, type: 'box', x, y, w: 80, h: 40, label: `ISP ${id}`, color: C.blue });
    const nodes = [D('w', 80, 150), prov('A', 230, 150), prov('B', 420, 60), prov('C', 420, 240), D('x', 620, 90), D('y', 620, 240)];
    const ls = links([['w', 'A'], ['A', 'B'], ['A', 'C'], ['B', 'C'], ['B', 'x'], ['C', 'x'], ['C', 'y']]);
    const ad = (path, label) => ({ path, label, color: C.purple });
    const legend = T(380, 290, 'A、B、C = provider 網路；w、x、y = 客戶網路', { cls: 'sub' });
    const steps = m === '1'
      ? [
        { note: '現實政策：ISP 只願意承載<b>來自或去往自己客戶</b>的流量，不做白工。' },
        { note: 'A 向 B、C 公告路徑 <b>Aw</b>（w 是 A 的客戶）。', move: [ad(['A', 'B'], 'Aw'), ad(['A', 'C'], 'Aw')] },
        { note: 'B <b>選擇不向 C 公告 BAw</b>：C→B→A→w 的流量裡沒有任何一端是 B 的客戶，B 賺不到錢。', move: [{ path: ['B', 'C'], label: 'BAw ✕', color: C.red, end: 0.5, drop: true }] },
        { note: 'C 因此根本不知道 CBAw 這條路 → 只能走 <b>CAw</b>。', move: [{ path: ['y', 'C', 'A', 'w'], label: '→w', color: C.green }], hl: ['C-y', 'A-C', 'w-A'] },
      ]
      : [
        { note: 'x 是<b>雙宿主 (dual-homed)</b> 客戶：同時接到 B 和 C。x 不想當 B↔C 的通道。' },
        { note: 'C 告訴 x 它能到哪裡。', move: [ad(['C', 'x'], 'Cy')] },
        { note: 'x <b>不向 B 公告任何到 C 的路徑</b>。控制公告就等於控制流量。', move: [{ path: ['x', 'B'], label: 'xC ✕', color: C.red, end: 0.5, drop: true }] },
        { note: '所以 B 要到 y，走 B→C 直接連線，不會穿過 x。', move: [{ path: ['B', 'C', 'y'], label: '→y', color: C.green }], hl: ['B-C', 'C-y'] },
      ];
    steps.forEach((s) => { s.extra = legend; });
    return { nodes, links: ls, steps };
  },
};

/* 9 流量工程 */
const te = {
  h: 350,
  controls: [{ key: 'q', label: '管理者想要…', type: 'select', options: [['1', 'u→z 改走 u-v-w-z'], ['2', 'u→z 分流到兩條路'], ['3', 'w 依流量種類走不同路']] }, { key: 'm', label: '用什麼', type: 'select', options: [['old', '傳統（目的式轉送 + LS/DV）'], ['sdn', 'SDN / 泛化轉送']] }],
  build({ q, m }) {
    const G = GRAPHS.a;
    const nodes = Object.entries(G.pos).map(([id, p]) => D(id, ...p));
    const ls = G.edges.map(([a, b, c]) => ({ a, b, label: c, at: AT[`${a}-${b}`] }));
    const go = (path, label, color) => ({ path: path.split(''), label, color });
    const sdn = m === 'sdn';
    const base = { note: '目前最短路徑是 u-x-y-z（成本 1+1+2 = 4）。', move: [go('uxyz', '流量', C.red)] };
    const cases = {
      1: sdn
        ? { note: '控制器直接在 u、v、w 安裝流量表：指定走 <b>u-v-w-z</b>，不用動任何鏈路成本。', move: [go('uvwz', '流量', C.green)], hl: ['u-v', 'v-w', 'w-z'] }
        : { note: '只能<b>改鏈路權重</b>讓演算法「剛好」算出 u-v-w-z（或換演算法）。權重是唯一旋鈕，還會影響其他流量。', move: [go('uxyz', '流量', C.red)] },
      2: sdn
        ? { note: '流量表可依欄位把一部分送 u-v-w-z、一部分送 u-x-y-z：<b>負載平衡</b>做得到。', move: [go('uvwz', '50%', C.green), go('uxyz', '50%', C.blue)] }
        : { note: '<b>做不到</b>（除非換路由演算法）：傳統方式每個目的地只有一條最短路徑。', move: [go('uxyz', '100%', C.red)] },
      3: sdn
        ? { note: 'w 依標頭欄位（match）區分紅藍流量：藍走 w-y-z，紅走 w-z。', move: [go('uwz', '紅', C.red), go('xwyz', '藍', C.blue)] }
        : { note: '<b>做不到</b>：目的位址都是 z，w 只能把兩種流量送往同一個下一跳。', move: [go('uwyz', '紅', C.red), go('xwyz', '藍', C.blue)] },
    };
    return { nodes, links: ls, steps: [base, cases[q]] };
  },
};

/* 10 SDN 鏈路故障 */
const sdnfail = {
  h: 390,
  build() {
    const box = (id, x, y, label, w = 170) => ({ id, type: 'box', x, y, w, label });
    const nodes = [box('app', 380, 30, 'Dijkstra 路由 App'), box('graph', 160, 110, '網路圖 / 鏈路狀態'), box('flow', 600, 110, '流量表計算'), box('of', 380, 180, 'OpenFlow 介面'),
      Rt('s1', 150, 290), Rt('s2', 330, 260), Rt('s3', 390, 350), Rt('s4', 600, 290)];
    const ls = [...links([['app', 'graph'], ['app', 'flow'], ['graph', 'of'], ['flow', 'of']]), ...links([['of', 's1'], ['of', 's2'], ['of', 's4']], { dash: true }), ...links([['s1', 's2'], ['s1', 's3'], ['s2', 's4'], ['s3', 's4']])];
    const regions = [{ x: 30, y: 60, w: 700, h: 145, label: 'SDN 控制器（網路作業系統）' }];
    const before = { down: [] }, down = ['s1-s2'];
    const s = (note, move, extra = {}) => ({ note, move, down, ...extra });
    return { nodes, links: ls, regions, steps: [
      { ...before, note: '正常時：流量 s1 → s2 → s4。', move: [{ path: ['s1', 's2', 's4'], label: '資料', color: C.green }] },
      s('① s1–s2 斷線。s1 用 OpenFlow <b>port-status 訊息</b>通知控制器。', [{ path: ['s1', 'of'], label: 'port-status', color: C.red }]),
      s('② 控制器收到訊息，更新<b>鏈路狀態資訊</b>。', [{ path: ['of', 'graph'], label: '狀態更新', color: C.amber }]),
      s('③ Dijkstra 路由 App 事先註冊了「鏈路狀態改變時叫我」→ 被呼叫。', [{ path: ['graph', 'app'], label: '呼叫', color: C.purple }]),
      s('④ App 向控制器讀取網路圖與鏈路狀態，<b>算出新路徑</b>。', [{ path: ['app', 'graph'], label: '讀取', color: C.purple }]),
      s('⑤ App 交給控制器的<b>流量表計算</b>元件，算出需要的新流量表。', [{ path: ['app', 'flow'], label: '新路徑', color: C.purple }]),
      s('⑥ 控制器用 OpenFlow 把新表安裝到<b>需要更新的交換器</b>。', [{ path: ['flow', 'of', 's1'], label: '新表', color: C.blue }, { path: ['flow', 'of', 's4'], label: '新表', color: C.blue }]),
      s('流量改走 s1 → s3 → s4，恢復通訊。', [{ path: ['s1', 's3', 's4'], label: '資料', color: C.green }], { hl: ['s1-s3', 's3-s4'] }),
    ] };
  },
};

/* 11 Traceroute */
const trace = {
  h: 200,
  build() {
    const ids = ['來源', 'R1', 'R2', 'R3', '目的'];
    const nodes = ids.map((id, k) => (k % 4 ? Rt(id, 60 + k * 160, 90) : H(id, 60 + k * 160, 90)));
    const rows = [];
    const steps = [];
    for (let n = 1; n <= 4; n++) {
      const to = ids[n];
      steps.push({ note: `送第 ${n} 組 UDP（每組 3 個），<b>TTL=${n}</b>。每經過一台路由器 TTL − 1。`, move: [0, 1, 2].map((k) => ({ path: ids.slice(0, n + 1), label: `TTL=${n}`, delay: k * 0.12, dy: (k - 1) * 4 })), tables: rows.length ? [table('來源端記錄', ['跳數', '回應者', 'ICMP'], [...rows])] : [] });
      const last = n === 4;
      rows.push([n, to, last ? 'type 3 code 3：port unreachable' : 'type 11 code 0：TTL expired']);
      steps.push({ note: last ? 'UDP 到達<b>目的主機</b>，目的端的那個 port 沒人收 → 回 <b>ICMP port unreachable (3,3)</b> → 來源知道到了，<b>停止</b>。' : `到 ${to} 時 TTL 歸 0 → 丟棄封包，回 <b>ICMP TTL expired (11,0)</b>（含路由器名稱與 IP）→ 來源量到 RTT。`, move: [{ path: ids.slice(0, n + 1).reverse(), label: last ? 'ICMP 3,3' : 'ICMP 11,0', color: C.red }], hl: [to], tables: [table('來源端記錄', ['跳數', '回應者', 'ICMP'], [...rows], [rows.length - 1])] });
    }
    return { nodes, links: chain(ids), steps };
  },
};

/* 12 網管：SNMP / NETCONF */
const manage = {
  h: 280,
  controls: [{ key: 'm', label: '模式', type: 'select', options: [['req', 'SNMP 請求/回應'], ['trap', 'SNMP trap'], ['nc', 'NETCONF 原子性設定']] }],
  build({ m }) {
    const nodes = [{ id: 'M', type: 'server', x: 120, y: 120, label: '管理伺服器', sub: '管理者在此' }, Rt('R1', 540, 55, { label: '受管裝置 1', sub: 'agent + data' }), Rt('R2', 540, 205, { label: '受管裝置 2', sub: 'agent + data' })];
    const mv = (a, b, label, color = C.blue) => ({ path: [a, b], label, color });
    const steps = {
      req: [
        { note: '元件：<b>管理伺服器</b>、<b>受管裝置</b>（含 agent）、<b>資料</b>（設定/運作/統計）、<b>管理協定</b>。SNMP 的資料庫叫 MIB。' },
        { note: '管理端<b>主動詢問或設定</b> MIB 裡的值。', move: [mv('M', 'R1', 'GetRequest'), mv('M', 'R2', 'SetRequest')] },
        { note: '裝置的 agent 回應。', move: [mv('R1', 'M', 'Response', C.green), mv('R2', 'M', 'Response', C.green)] },
      ],
      trap: [
        { note: 'trap 模式：裝置發生事件時<b>主動通知</b>，不用等人問。' },
        { note: '裝置 2 的介面壞了 → 立刻送 trap。', move: [mv('R2', 'M', 'trap!', C.red)], hl: ['R2'] },
      ],
      nc: [
        { note: 'NETCONF：以<b>全網</b>角度設定裝置。訊息用 XML 編碼、RPC 方式、走安全可靠的傳輸（如 TLS）。資料結構用 <b>YANG</b> 描述。' },
        { note: '送出 &lt;edit-config&gt; 給多台裝置。', move: [mv('M', 'R1', 'edit-config'), mv('M', 'R2', 'edit-config')] },
        { note: '各裝置檢查是否符合 YANG 的限制。', move: [mv('R1', 'M', 'ok', C.green), mv('R2', 'M', 'ok', C.green)] },
        { note: '<b>atomic commit</b>：多台一起生效，避免只改一半造成不一致。', move: [mv('M', 'R1', 'commit', C.purple), mv('M', 'R2', 'commit', C.purple)] },
      ],
    }[m];
    return { nodes, links: links([['M', 'R1'], ['M', 'R2']]), steps };
  },
};

export default { 'ch5-graph': graph, 'ch5-dijkstra': dijkstra, 'ch5-osc': oscillation, 'ch5-dv': dvgrid, 'ch5-dvchange': dvchange, 'ch5-ospf': ospf, 'ch5-bgp': bgp, 'ch5-hot': hotpotato, 'ch5-policy': policy, 'ch5-te': te, 'ch5-sdnfail': sdnfail, 'ch5-trace': trace, 'ch5-manage': manage };
