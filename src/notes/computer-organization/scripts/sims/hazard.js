/* 4.6 Hazard：結構 / 資料 / 控制 */
import { C, T, table } from '../engine.js';
import { PL, stagePath } from './pipe.js';
import { buildSteps, draw, badge, textW } from './draw.js';
import { schedule, gantt, STAGE } from './timeline.js';

const PAL = [C.blue, C.green, C.amber, C.pink, C.teal, C.purple, C.red];
const tok = (path, label, color = C.blue, extra = {}) => ({ path, label, color, ...extra });
const ins = (label, extra = {}) => ({ label, ...extra });
const RW = { h: 0 };

/* 每個 clock 一步的時序圖 */
function timeSteps(rows, { cols, noteAt, arrows = [], marks = [], tablesAt, hl, cw = 78 }) {
  return Array.from({ length: cols }, (_, i) => {
    const cc = i + 1;
    const g = gantt(rows, { cols, now: cc, show: cc, arrows, marks, hl: hl?.(cc), cw });
    return { extra: g.svg, h: g.h, note: noteAt(cc), tables: tablesAt?.(cc) || [] };
  });
}

/* 某個 clock 時，各階段裡是哪一條指令 */
function chipsAt(rows, cc, { idle = true } = {}) {
  const chips = {};
  for (const st of ['IF', 'ID', 'EX', 'MEM', 'WB']) {
    let hit = null;
    rows.forEach((r, i) => { const cell = r.cells.find((x) => x.s === st && x.c === cc); if (cell) hit = { t: `${r.label.split(' ')[0]}${cell.kind === 'stall' ? ' (stall)' : cell.kind === 'flush' ? ' ✕' : ''}`, k: cell.kind === 'bubble' ? 'bubble' : cell.kind, c: PAL[i % PAL.length] }; });
    if (hit) chips[st] = hit; else if (idle && cc >= 3) chips[st] = { t: 'bubble', k: 'bubble' };
  }
  return chips;
}

/* ================= 結構 hazard ================= */
const struct = {
  w: 1000, h: 300, minW: 860,
  controls: [{ key: 'mem', label: '記憶體', type: 'select', options: [['one', '只有一個記憶體'], ['two', '指令 / Data memory 分開']] }],
  build({ mem }) {
    const one = mem === 'one';
    const L = ['lw $t0, 0($t1)', 'add $t2, $t3, $t4', 'sub $t5, $t6, $t7', 'or  $t8, $t9, $s0'];
    const rows = schedule(L.map((l) => ins(l)), one ? { delay: { 3: 4 } } : {});
    if (one) rows[3].cells.unshift({ s: 'IF', c: 4, kind: 'bubble' });
    const marks = [{ row: 0, c: 4, text: '讀 Data memory', color: C.amber }, { row: 3, c: one ? 5 : 4, text: '讀 Instruction memory', color: C.blue }];
    const steps = timeSteps(rows, {
      cols: 8, marks: [],
      noteAt: (cc) => cc < 4 ? `<b>CC${cc}</b>：指令依序進入 pipeline，目前沒有衝突。` : cc === 4
        ? (one ? '<b>CC4：衝突！</b>lw 在 <b>MEM</b> 要<b>讀 Data memory</b>，第 4 條指令 or 在 <b>IF</b> 要<b>讀 Instruction memory</b>。只有一個記憶體 → 同一個 clock 只能做一件事。解法之一：讓 or 這一個週期<b>不要取指令（bubble）</b>，等一拍。'
          : '<b>CC4：沒有衝突</b>。lw 在 MEM 用的是<b>Data memory</b>，or 在 IF 用的是<b>Instruction memory</b>，兩個不同的硬體，可以同時進行。這就是 datapath 一開始就把兩個記憶體分開的原因（實務上是分開的 I-cache 與 D-cache）。')
        : cc === 5 && one ? '<b>CC5</b>：or 終於可以取指令，但整條 pipeline 多等了一個週期 —— <b>stall</b> 會拉低效能。' : `<b>CC${cc}</b>：${cc === 8 ? '全部完成。' : '繼續執行。'}`,
      tablesAt: (cc) => cc === 4 ? [table('結構 hazard 的兩種解法', ['做法', '說明'], [['分開資源', '指令 / Data memory 分開（I-cache、D-cache）；Register File「前半週期寫、後半週期讀」'], ['stall 一拍', '讓後面的指令晚一個週期再取指令，產生一個 bubble（效能下降）']])] : [],
    });
    /* 在 CC4 以後補上衝突標記 */
    return { steps: steps.map((s, i) => (i + 1 >= 4 ? { ...s, extra: s.extra + (one && i + 1 === 4 ? marks.map((m) => '').join('') : '') + conflict(rows, i + 1, one) } : s)) };
  },
};
function conflict(rows, cc, one) {
  if (cc < 4) return '';
  const x0 = 196, cw = 78, rh = 40, y0 = 44;
  const x = x0 + 3 * cw + cw / 2;
  return one && cc === 4 ? badge(x, y0 + 4 * rh + 12, '⚠ 同時要用記憶體', C.red, 11) : '';
}

/* ================= RAW / WAR / WAW ================= */
const types = {
  w: 1000, h: 240, minW: 860,
  controls: [{ key: 'kind', label: '種類', type: 'select', options: [['raw', 'RAW（寫後讀）'], ['war', 'WAR（讀後寫）'], ['waw', 'WAW（寫後寫）']] }],
  build({ kind }) {
    const set = {
      raw: { L: ['sub $2, $1, $3', 'and $12, $2, $5'], marks: [{ row: 0, c: 5, text: '寫 $2', color: C.pink }, { row: 1, c: 3, text: '讀 $2', color: C.purple }], arrows: [{ from: [0, 'WB'], to: [1, 'ID'], color: C.red, label: '來不及！' }],
        notes: ['<b>RAW (Read After Write)</b>：I2 要<b>讀</b> I1 還沒<b>寫</b>好的值。<code>sub $2,…</code> 要到 <b>CC5 的 WB</b> 才把結果寫進 $2。', '<b>CC3</b>：<code>and</code> 在 ID 讀 $2 —— 這時 sub 還在 EX，讀到的是<b>舊的值</b>。', '<b>CC5</b>：sub 才寫入 $2。箭頭往「過去」指，代表<b>時間上來不及</b> → <b>這是 MIPS pipeline 真正會發生的資料 hazard</b>，需要 stall 或 forwarding。'], real: true },
      war: { L: ['sub $12, $1, $3', 'and $1, $2, $5'], marks: [{ row: 0, c: 2, text: '讀 $1', color: C.purple }, { row: 1, c: 6, text: '寫 $1', color: C.pink }], arrows: [{ from: [0, 'ID'], to: [1, 'WB'], color: C.green, label: '順序正確' }],
        notes: ['<b>WAR (Write After Read)</b>：I2 在 I1 還沒<b>讀</b>之前就把它要讀的暫存器<b>寫掉</b>。', '<b>sub 在 CC2 的 ID 就讀了 $1</b>。', '<b>and 要到 CC6 的 WB 才寫 $1</b>。讀永遠在 ID、寫永遠在 WB → 讀一定發生在後面指令的寫之前。<b>MIPS 五階段 pipeline 不會發生 WAR</b>（亂序執行的處理器才會）。'], real: false },
      waw: { L: ['sub $12, $1, $3', 'and $12, $2, $5'], marks: [{ row: 0, c: 5, text: '寫 $12', color: C.pink }, { row: 1, c: 6, text: '寫 $12', color: C.pink }], arrows: [{ from: [0, 'WB'], to: [1, 'WB'], color: C.green, label: '順序正確', dx: 38 }],
        notes: ['<b>WAW (Write After Write)</b>：兩條指令寫同一個暫存器，後面的指令<b>先</b>寫，結果被前面的蓋掉。', '<b>sub 在 CC5 寫 $12</b>。', '<b>and 在 CC6 寫 $12</b>。所有寫入都在 WB，而且依程式順序 → 最後留下的一定是 and 的值。<b>MIPS 五階段 pipeline 不會發生 WAW</b>。'], real: false },
    }[kind];
    const rows = schedule(set.L.map((l) => ins(l)));
    const mk = (cc) => set.marks.filter((m) => m.c <= cc);
    const make = (cc, i) => {
      const g = gantt(rows, { cols: 7, now: cc, show: cc, marks: mk(cc), arrows: cc >= (kind === 'raw' ? 5 : 6) ? set.arrows : [] });
      return { extra: g.svg, h: g.h, note: set.notes[i] };
    };
    const ccs = kind === 'raw' ? [1, 3, 5] : kind === 'war' ? [1, 2, 6] : [1, 5, 6];
    const steps = ccs.map((cc, i) => make(cc, i));
    steps.push({ ...make(7, 2), note: `<b>整理</b>：三種資料 hazard 中，<b>只有 RAW 會在 MIPS 五階段 pipeline 中實際發生</b>，也是這章要處理的重點。${set.real ? '' : '（目前看的 ' + kind.toUpperCase() + ' 不會發生。）'}`, tables: [table('三種資料 hazard', ['種類', '意思', '五階段 MIPS 會發生嗎？'], [['RAW', '後面的指令讀前面指令還沒寫好的值', '<b>會</b>（需要處理）'], ['WAR', '後面的指令寫掉前面指令還沒讀的值', '不會：讀在 ID、寫在 WB'], ['WAW', '兩條指令寫同一個暫存器，順序顛倒', '不會：寫都在 WB 且依序']], [0])] });
    return { steps };
  },
};

/* ================= RAW 的長例子：$2 的值隨時間變化 ================= */
const RAW5 = ['sub $2, $1, $3', 'and $12, $2, $5', 'or  $13, $6, $2', 'add $14, $2, $2', 'sw  $15, 100($2)'];
const v2 = (cc) => (cc < 5 ? '10' : '−20');

/* RAW 例子：在「讀 $2 的 ID 格」標出對錯 */
function rawFlags(cc) {
  /* row, 該列 ID 所在 clock, 好壞, 說明 */
  const list = [[1, 3, false, '⚠ 舊值 10'], [2, 4, false, '⚠ 舊值 10'], [3, 5, true, '✓ 新值 −20'], [4, 6, true, '✓ 新值 −20']];
  let o = '';
  for (const [row, c, ok, text] of list) {
    if (c > cc) continue;
    const col = ok ? C.green : C.red, x = 196 + (c - 1) * 78 + 3, y = 44 + row * 40 + 4;
    o += `<rect x="${x - 2}" y="${y - 2}" width="${72 + 4}" height="${32 + 4}" rx="8" style="fill:none;stroke:${col};stroke-width:3"/>`;
    const w = textW(text, 11) + 16, firstX = 196 + row * 78 + 3;   /* 這一列第一格（IF）的 x */
    o += badge(firstX - 6 - w / 2, y + 16, text, col, 11);
  }
  return o;
}
const raw5 = {
  w: 1000, h: 330, minW: 860,
  build() {
    const rows = schedule(RAW5.map((l) => ins(l)));
    const cols = 9;
    const marks = (cc) => Array.from({ length: cc }, (_, i) => ({ row: 5, c: i + 1, text: `$2=${i + 1 < 5 ? '10' : i + 1 === 5 ? '10→−20' : '−20'}`, color: i + 1 < 5 ? C.gray : C.green }));
    const notes = {
      1: '起點：$1 = 10、$3 = 30，所以 sub $2,$1,$3 的結果是 <b>−20</b>。下面一列是「暫存器 $2 在每個 clock 的值」。',
      3: '<b>CC3：hazard 發生！</b>and 在 ID <b>讀 $2</b>，但 sub 還在 EX，$2 仍是 <b>10</b> → and 拿到<span style="color:#d64545"><b>錯的值</b></span>（RAW hazard）。',
      4: '<b>CC4</b>：or 在 ID 讀 $2，sub 才剛進 MEM，$2 還是 10 → or 也拿到<span style="color:#d64545"><b>錯的值</b></span>。',
      5: '<b>CC5</b>：sub 在 WB 寫入 $2 = −20。<b>add 同一個週期在 ID 讀 $2：</b>Register File「前半週期寫、後半週期讀」，所以 add 讀到的是<b>新值 −20</b>，沒有問題。',
      6: '<b>CC6</b>：sw 在 ID 讀 $2 = −20，正確。',
    };
    return { steps: timeSteps(rows, { cols, noteAt: (cc) => notes[cc] || `<b>CC${cc}</b>：${cc === 9 ? '全部完成。' : '繼續執行。'}`, marks: [], hl: (cc) => (cc === 3 ? [1] : cc === 4 ? [2] : []) })
      .map((s, i) => ({ ...s, extra: s.extra + rawFlags(i + 1) + marks(i + 1).map((m) => badge(196 + (m.c - 1) * 78 + 39, 44 + 5 * 40 + 16, m.text, m.color, 10.5)).join(''), h: s.h + 30 })) };
  },
};

/* ================= Stall（軟體 nop / 硬體 stall） ================= */
const stall = {
  w: 1000, h: 330, minW: 860,
  controls: [{ key: 'how', label: '怎麼 stall', type: 'select', options: [['hw', '硬體 stall（bubble）'], ['sw', '編譯器插入 nop']] }],
  build({ how }) {
    const hw = how === 'hw';
    const L = hw ? ['sub $2, $1, $3', 'and $12, $2, $5', 'or  $13, $6, $2', 'add $14, $2, $2'] : ['sub $2, $1, $3', 'nop', 'nop', 'and $12, $2, $5', 'or  $13, $6, $2', 'add $14, $2, $2'];
    const rows = schedule(L.map((l) => ins(l)), hw ? { stall: { 1: 2 } } : {});
    const cols = hw ? 9 : 10;
    const notes = hw ? {
      3: '<b>CC3</b>：硬體偵測到 and 要讀的 $2 正是 sub 要寫的 → <b>and 停在 ID</b>，後面的 or 也卡在 IF（凍結 PC 與 IF/ID）。',
      4: '<b>CC4</b>：and 仍停在 ID（stall），EX 階段是個 <b>bubble</b>（相當於 nop）。sub 在 MEM，$2 還沒寫。',
      5: '<b>CC5</b>：sub 在 WB 寫入 $2；and 這個週期在 ID 的後半拍讀到 −20。',
      6: '<b>CC6</b>：and 進入 EX。總共讓 and 晚了 <b>2 個週期</b>。',
    } : {
      1: '<b>軟體方式</b>：編譯器知道 and 會讀 sub 的結果，就在中間<b>插入 2 個 nop</b>（什麼都不做的指令 <code>sll $0,$0,0</code>）。硬體什麼都不用改，但程式變長。',
      6: '<b>CC6</b>：and 在 ID 讀 $2。此時 sub 已在 CC5 寫完，讀到 −20，正確。',
    };
    return { steps: timeSteps(rows, { cols, noteAt: (cc) => notes[cc] || `<b>CC${cc}</b>：${cc === cols ? '全部完成。多花了 2 個週期。' : '繼續。'}`, hl: (cc) => (hw ? [1] : []) }).map((s, i) => (i + 1 === cols ? { ...s, tables: [table('兩種 stall 比較', ['方式', '誰處理', '缺點'], [['編譯器插 nop', '軟體', '程式變大；要知道 pipeline 細節；換 CPU 要重編'], ['硬體 stall', '硬體偵測', '需要 Hazard detection unit；一樣浪費時間']], [hw ? 1 : 0])] } : s)) };
  },
};

/* stall 的 datapath 版 */
const stallDp = {
  w: 1120, h: 656, minW: 1000,
  build() {
    const rows = schedule([ins('sub'), ins('and'), ins('or'), ins('add')], { stall: { 1: 2 } });
    const chips = (cc) => chipsAt(rows, cc);
    const defs = [
      { reset: true, o: { chips: chips(2) }, now: [], comps: {}, note: '<b>用 datapath 看 stall</b>：程式 <code>sub $2,$1,$3</code>；<code>and $12,$2,$5</code>；<code>or $13,$6,$2</code>；<code>add $14,$2,$2</code>。圖下方彩色標籤是「這個週期各階段裡是哪一條指令」。' },
      { reset: true, o: { chips: chips(3), stage: 'ID' }, now: ['p_rs', 'p_rd1'], comps: { rf: 'now', exmem: 'on', alu: 'on' }, vals: { p_rs: 'and 讀 rs=$2', rf: '$2 = 10（舊值）' },
        note: '<b>CC3</b>：<code>and</code> 在 ID 想讀 $2，但 <code>sub</code> 還在 EX，結果要等到 <b>CC5 的 WB</b> 才寫進 $2。偵測到衝突 → <b>stall</b>。' },
      { reset: true, o: { chips: chips(4), stage: 'EX' }, now: [], comps: { alu: 'now', ifid: 'now' }, vals: { pc: 'PC 不更新', ifid: '' },
        note: '<b>CC4</b>：<b>PC 與 IF/ID 暫存器都不更新</b>（凍結），所以 <code>and</code> 留在 ID、<code>or</code> 留在 IF；而 EX 階段收到的是 <b>bubble</b>（控制訊號全 0 = nop），不會改變任何東西。sub 進了 MEM。' },
      { reset: true, o: { chips: chips(5), stage: 'WB' }, now: ['p_a2w', 'p_wb', 'p_wbreg'], comps: { rf: 'now', memtoreg: 'now' }, vals: { p_wb: 'WB=−20', p_wbreg: '寫入 $2', rf: '$2 ← −20' },
        note: '<b>CC5</b>：<code>sub</code> 在 WB 把 −20 寫進 $2；<code>and</code> 仍在 ID，這個週期的<b>後半拍</b>讀到新值 −20。' },
      { reset: true, o: { chips: chips(6), stage: 'EX' }, now: ['p_a_nf', 'p_res'], comps: { alu: 'now' }, vals: { p_a_nf: 'A=−20' },
        note: '<b>CC6</b>：<code>and</code> 帶著正確的 −20 進入 EX，pipeline 恢復流動。代價：整條 pipeline 被卡住了 2 個週期（CPI 變大）。' },
    ];
    return { steps: buildSteps(PL, defs, {}) };
  },
};

/* ================= Forwarding（時序圖） ================= */
const fwdT = {
  w: 1000, h: 330, minW: 860,
  build() {
    const rows = schedule(RAW5.map((l) => ins(l)));
    const arrows = [{ from: [0, 'EX'], to: [1, 'EX'], color: C.red, label: 'EX/MEM → ALU', dx: 22 }, { from: [0, 'MEM'], to: [2, 'EX'], color: C.teal, label: 'MEM/WB → ALU', dx: 30 }];
    const notes = {
      3: '<b>CC3</b>：sub 在 EX 算出 −20（還沒存進暫存器）。and 在 ID。',
      4: '<b>CC4</b>：sub 的結果已經在 <b>EX/MEM Pipeline Register</b>裡。and 此時進入 EX，<b>直接從 EX/MEM 把 −20 拿來當 ALU 輸入</b>（紅色箭頭），不用等 WB。',
      5: '<b>CC5</b>：sub 的結果在 <b>MEM/WB</b>。or 在 EX，從 MEM/WB 取 −20（藍綠箭頭）。add 在 ID，靠Register File「前半寫、後半讀」拿到 −20，不用 forwarding。',
      6: '<b>CC6</b>：sw 在 ID 讀 $2，sub 早已寫完，正常。<b>整段程式完全沒有 stall。</b>',
    };
    return { steps: timeSteps(rows, { cols: 9, arrows, noteAt: (cc) => notes[cc] || (cc === 1 ? '<b>Forwarding (Bypassing)</b>：結果一算出來，就從 Pipeline Register 直接送給下一條指令的 ALU，<b>不必等到寫回暫存器</b>。' : `<b>CC${cc}</b>：${cc === 9 ? '完成。' : '繼續。'}`), hl: (cc) => (cc === 4 ? [1] : cc === 5 ? [2] : []) }) };
  },
};

/* ================= Forwarding（datapath） ================= */
const fwdDp = {
  w: 1120, h: 656, minW: 1000,
  build() {
    const rows = schedule([ins('sub'), ins('and'), ins('or'), ins('add'), ins('sw')]);
    const o = (cc, x = {}) => ({ chips: chipsAt(rows, cc), fwd: true, ...x });
    const defs = [
      { reset: true, o: o(2), now: [], comps: {}, note: '<b>Forwarding 硬體</b>：在 ALU 的兩個輸入前各加一個<b>三選一 MUX</b>（muxA、muxB），再加一個 <b>Forwarding unit</b> 比較暫存器編號、決定 ForwardA / ForwardB。範例：<code>sub $2,$1,$3</code>；<code>and $12,$2,$5</code>；<code>or $13,$6,$2</code>。',
        tables: [table('MUX 選擇線的意義', ['ForwardA / B', '來源', '說明'], [['00', 'ID/EX', '運算元來自Register File（沒有 hazard）'], ['10', 'EX/MEM', '運算元用前一條指令的 ALU 結果'], ['01', 'MEM/WB', '運算元用前前一條的結果（ALU 或記憶體資料）']])] },
      { reset: true, o: o(3), now: ['p_a_f', 'p_fa', 'p_b_f', 'p_fb'], comps: { alu: 'now', muxA: 'on', muxB: 'on' }, sel: { muxA: 0, muxB: 0 }, vals: { p_a_f: '', p_fa: 'A = $1 = 10', p_fb: 'B = $3 = 30' },
        note: '<b>CC3</b>：sub 在 EX 算 10 − 30 = −20。此時沒有前面的指令會寫它的運算元，ForwardA = ForwardB = <b>00</b>，用 ID/EX 的值。' },
      { reset: true, o: o(4, { stage: 'EX' }), now: ['p_fwex', 'p_fwexb', 'c_fa', 'p_fa', 'f_id', 'f_ex'], comps: { fwdu: 'now', muxA: 'now', exmem: 'on', alu: 'now' }, sel: { muxA: 2, muxB: 0 }, vals: { f_ex: 'EX/MEM.Rd=$2', f_id: 'ID/EX.Rs=$2', p_fwex: 'EX/MEM = −20', c_fa: 'ForwardA=10', p_fa: 'A = −20' },
        move: [tok(stagePath('p_fwex'), '−20', C.red, { dur: 2200 }), tok(stagePath('c_fa'), '10', C.purple, { delay: 0.1 })],
        note: '<b>CC4</b>：<code>and</code> 進入 EX，它的 rs = $2。Forwarding unit 發現 <b>EX/MEM.Rd = $2 = ID/EX.Rs</b>，於是 <b>ForwardA = 10</b>：muxA 選 <b>EX/MEM</b> 的 ALU 結果 −20，而不是 ID/EX 裡那個過時的 10。' },
      { reset: true, o: o(5, { stage: 'EX' }), now: ['p_fwwb', 'p_fwwbb', 'c_fb', 'p_fb', 'f_id', 'f_wb', 'p_a_f', 'p_fa'], comps: { fwdu: 'now', muxB: 'now', memwb: 'on', alu: 'now' }, sel: { muxA: 0, muxB: 1 }, vals: { f_wb: 'MEM/WB.Rd=$2', f_id: 'ID/EX.Rt=$2', c_fb: 'ForwardB=01', p_fb: 'B = −20', p_fwwb: '−20 (WB data)' },
        move: [tok(stagePath('p_fwwb'), '−20', C.teal, { dur: 2400 }), tok(stagePath('c_fb'), '01', C.purple, { delay: 0.1 })],
        note: '<b>CC5</b>：<code>or $13,$6,$2</code> 在 EX，它的 rt = $2。此時 sub 在 WB，<b>MEM/WB.Rd = $2 = ID/EX.Rt</b> → <b>ForwardB = 01</b>：muxB 選 <b>MEM/WB</b>（寫回的資料）−20。注意：前一條 and 的 Rd 是 $12，不是 $2，所以不會搶走這個 forward。' },
      { reset: true, o: o(6), now: [], comps: {}, note: '<b>整理</b>：Forwarding 把「寫回暫存器」這個動作拆開，<b>結果一算出來就送回 ALU 輸入</b>。硬體成本：兩個 3-to-1 MUX、一個 Forwarding unit、以及兩條從 EX/MEM、MEM/WB 拉回來的線。',
        tables: [table('Forwarding unit 的輸出', ['Mux 控制', '來源', '說明'], [['ForwardA = 00', 'ID/EX', '第一個運算元來自Register File'], ['ForwardA = 10', 'EX/MEM', '第一個運算元用前一條 ALU 結果'], ['ForwardA = 01', 'MEM/WB', '第一個運算元用前前一條的結果'], ['ForwardB = 00 / 10 / 01', '同上', '第二個運算元']])] },
    ];
    return { steps: buildSteps(PL, defs, {}) };
  },
};

/* ================= Forwarding Detection（比較暫存器編號） ================= */
const SCEN = {
  ex: { name: 'EX hazard', prog: 'sub $2,$1,$3 → and $12,$2,$5', idex: { rs: 2, rt: 5 }, exmem: { rd: 2, w: 1 }, memwb: { rd: 7, w: 1 } },
  mem: { name: 'MEM hazard', prog: 'sub $2,$1,$3 ; (其他) → or $13,$6,$2', idex: { rs: 6, rt: 2 }, exmem: { rd: 9, w: 1 }, memwb: { rd: 2, w: 1 } },
  dbl: { name: '雙重 hazard', prog: 'add $1,$2,$3 ; add $1,$1,$4 → add $1,$1,$5', idex: { rs: 1, rt: 5 }, exmem: { rd: 1, w: 1 }, memwb: { rd: 1, w: 1 } },
  zero: { name: 'Rd = $0', prog: 'add $0,$1,$2 → and $3,$0,$4', idex: { rs: 0, rt: 4 }, exmem: { rd: 0, w: 1 }, memwb: { rd: 8, w: 1 } },
};
function decide(s) {
  const e = s.exmem, m = s.memwb, i = s.idex;
  const exA = e.w && e.rd !== 0 && e.rd === i.rs, exB = e.w && e.rd !== 0 && e.rd === i.rt;
  const memA = m.w && m.rd !== 0 && m.rd === i.rs && !exA, memB = m.w && m.rd !== 0 && m.rd === i.rt && !exB;
  return { exA, exB, memA, memB, fa: exA ? '10' : memA ? '01' : '00', fb: exB ? '10' : memB ? '01' : '00' };
}
const detect = {
  w: 1120, h: 656, minW: 1000,
  controls: [{ key: 'sc', label: '情境', type: 'select', options: Object.entries(SCEN).map(([k, v]) => [k, v.name]) }],
  build({ sc }) {
    const s = SCEN[sc], d = decide(s), e = s.exmem, m = s.memwb, i = s.idex;
    const reg = (n) => '$' + n;
    const yes = (b) => (b ? '<b style="color:#1d9a6c">成立</b>' : '不成立');
    const base = { fwd: true, stage: 'EX' };
    const sel = { muxA: d.fa === '00' ? 0 : d.fa === '10' ? 2 : 1, muxB: d.fb === '00' ? 0 : d.fb === '10' ? 2 : 1 };
    const defs = [
      { reset: true, o: base, now: [], comps: {}, note: `<b>情境：${s.name}</b>（${s.prog}）。Forwarding unit 的工作，是在每個週期比較<b>Pipeline Register 裡的暫存器編號</b>。圖中三個標籤就是它的輸入。` },
      { reset: true, o: base, now: ['f_id', 'f_ex', 'f_wb'], comps: { fwdu: 'now', idex: 'on', exmem: 'on', memwb: 'on' }, vals: { f_id: `ID/EX.Rs=${reg(i.rs)}、Rt=${reg(i.rt)}`, f_ex: `EX/MEM.Rd=${reg(e.rd)}`, f_wb: `MEM/WB.Rd=${reg(m.rd)}` },
        note: '<b>① 取出編號</b>：EX 階段這條指令要讀的 <b>ID/EX.RegisterRs、ID/EX.RegisterRt</b>；前一條指令要寫的 <b>EX/MEM.RegisterRd</b>；前前一條要寫的 <b>MEM/WB.RegisterRd</b>。' },
      { reset: true, o: base, now: ['f_id', 'f_ex', 'f_wb'], comps: { fwdu: 'now' }, vals: { f_id: `Rs=${reg(i.rs)}、Rt=${reg(i.rt)}`, f_ex: `EX/MEM.Rd=${reg(e.rd)}`, f_wb: `MEM/WB.Rd=${reg(m.rd)}` },
        note: '<b>② 比對編號（四個條件）</b>：<code>1a: EX/MEM.Rd = ID/EX.Rs</code>、<code>1b: EX/MEM.Rd = ID/EX.Rt</code>（EX hazard：從前一條指令 forward）；<code>2a: MEM/WB.Rd = ID/EX.Rs</code>、<code>2b: MEM/WB.Rd = ID/EX.Rt</code>（MEM hazard：從前前一條指令 forward）。',
        tables: [table('編號比對', ['條件', '比較', '結果'], [['1a EX hazard (A)', `${reg(e.rd)} = ${reg(i.rs)}`, yes(e.rd === i.rs)], ['1b EX hazard (B)', `${reg(e.rd)} = ${reg(i.rt)}`, yes(e.rd === i.rt)], ['2a MEM hazard (A)', `${reg(m.rd)} = ${reg(i.rs)}`, yes(m.rd === i.rs)], ['2b MEM hazard (B)', `${reg(m.rd)} = ${reg(i.rt)}`, yes(m.rd === i.rt)]])] },
      { reset: true, o: base, now: ['f_id', 'f_ex', 'f_wb'], comps: { fwdu: 'now' }, vals: { f_ex: `RegWrite=${e.w}、Rd≠0 ? ${e.rd !== 0 ? '是' : '否'}`, f_wb: `RegWrite=${m.w}、Rd≠0 ? ${m.rd !== 0 ? '是' : '否'}` },
        note: `<b>③ 還要確認「前面的指令真的會寫暫存器」</b>：編號相同還不夠，必須 <b>RegWrite = 1</b>（例如 sw、beq 不會寫）且 <b>Rd ≠ $0</b>（$0 永遠是 0，不能被 forward）。${sc === 'dbl' ? '<br><b>雙重 hazard</b>：EX/MEM 與 MEM/WB 都寫 $1，要用<b>最新</b>的（EX/MEM）。所以 MEM hazard 的條件要加上「<b>且 EX hazard 不成立</b>」。' : ''}${sc === 'zero' ? '<br>Rd = $0：即使編號相同也<b>不 forward</b>，因為 $0 的值永遠是 0。' : ''}`,
        tables: [table('完整條件', ['種類', '條件', '成立？'], [['EX hazard (A)', 'EX/MEM.RegWrite ∧ EX/MEM.Rd≠0 ∧ EX/MEM.Rd = ID/EX.Rs', yes(d.exA)], ['EX hazard (B)', 'EX/MEM.RegWrite ∧ EX/MEM.Rd≠0 ∧ EX/MEM.Rd = ID/EX.Rt', yes(d.exB)], ['MEM hazard (A)', 'MEM/WB.RegWrite ∧ Rd≠0 ∧ MEM/WB.Rd = ID/EX.Rs ∧ ¬(EX hazard A)', yes(d.memA)], ['MEM hazard (B)', 'MEM/WB.RegWrite ∧ Rd≠0 ∧ MEM/WB.Rd = ID/EX.Rt ∧ ¬(EX hazard B)', yes(d.memB)]])] },
      { reset: true, o: base, sel, now: ['c_fa', 'c_fb', ...(d.fa === '10' ? ['p_fwex'] : d.fa === '01' ? ['p_fwwb'] : ['p_a_f']), ...(d.fb === '10' ? ['p_fwexb', 'p_fwex'] : d.fb === '01' ? ['p_fwwbb', 'p_fwwb'] : ['p_b_f']), 'p_fa', 'p_fb'], comps: { fwdu: 'now', muxA: 'now', muxB: 'now' }, vals: { c_fa: `ForwardA=${d.fa}`, c_fb: `ForwardB=${d.fb}` },
        note: `<b>④ 輸出</b>：<b>ForwardA = ${d.fa}</b>（${d.fa === '10' ? '用 EX/MEM' : d.fa === '01' ? '用 MEM/WB' : '用Register File，沒有 hazard'}）、<b>ForwardB = ${d.fb}</b>（${d.fb === '10' ? '用 EX/MEM' : d.fb === '01' ? '用 MEM/WB' : '用Register File，沒有 hazard'}）。`,
        tables: [table('Forwarding unit 的輸出', ['訊號', '值'], [['ForwardA', d.fa], ['ForwardB', d.fb]])] },
    ];
    return { steps: buildSteps(PL, defs, {}) };
  },
};

/* ================= Load-use：Hazard detection + Stall + Forwarding ================= */
const LU = ['lw $2, 20($1)', 'and $4, $2, $5', 'or $8, $2, $6', 'add $9, $4, $2', 'slt $1, $6, $7'];
const loaduse = {
  w: 1120, h: 656, minW: 1000,
  build() {
    const rows = schedule(LU.map((l) => ins(l)), { stall: { 1: 1 } });
    const o = (cc, x = {}) => ({ chips: chipsAt(rows, cc), fwd: true, haz: true, ...x });
    const defs = [
      { reset: true, o: o(2), now: [], comps: {}, note: '<b>Load-use hazard</b>：<code>lw $2,20($1)</code> 之後<b>緊接著</b>用 $2 的 <code>and $4,$2,$5</code>。lw 的資料要到 <b>MEM 階段結束</b>才拿得到，但 and 在<b>同一時間（EX 開始）</b>就需要 → 光靠 forwarding 來不及（forward 路徑得「往回」走）。',
        tables: [table('為什麼 forwarding 救不了 load-use', ['', 'ALU 指令後接 ALU 指令', 'lw 後接用到 lw 結果的指令'], [['結果何時產生', 'EX 結束', 'MEM 結束'], ['下一條何時需要', 'EX 開始（下一個週期）', 'EX 開始（下一個週期，太早）'], ['能否 forward', '可以', '<b>不行，必須先 stall 1 個週期</b>']])] },
      { reset: true, o: o(3, { stage: 'ID' }), now: ['h_id', 'h_ex', 'h_pcw', 'h_ifid', 'h_bub'], comps: { haz: 'now', idex: 'on', ifid: 'on' }, vals: { h_id: 'IF/ID.Rs=$2', h_ex: 'ID/EX.MemRead=1, Rt=$2', h_pcw: 'PCWrite=0', h_ifid: 'IF/ID.Write=0', h_bub: '控制=0' },
        note: '<b>CC3：Hazard detection unit 偵測</b>。條件：<code>ID/EX.MemRead = 1</code>（EX 裡的是 lw）<b>且</b> <code>ID/EX.RegisterRt = IF/ID.RegisterRs 或 Rt</code>（ID 裡的 and 要用 lw 的目的暫存器 $2）。成立 → <b>stall</b>：<br>① <b>PCWrite = 0</b>：PC 不更新（or 繼續留在 IF）；<br>② <b>IF/ID.Write = 0</b>：IF/ID 不更新（and 留在 ID）；<br>③ <b>ID/EX 的控制訊號清成 0</b>：送出一個 bubble（nop）進 EX。' ,
        tables: [table('偵測條件', ['項目', '本例'], [['ID/EX.MemRead', '1（lw）'], ['ID/EX.RegisterRt', '$2（lw 的目的暫存器）'], ['IF/ID.RegisterRs', '$2（and 的來源）'], ['結果', '<b>match → stall 一個週期</b>']])] },
      { reset: true, o: o(4, { stage: 'MEM' }), now: ['p_res2', 'p_mrd'], comps: { dmem: 'now', exmem: 'on', haz: 'on' }, vals: { p_mrd: 'Mem=讀出 lw 資料', pc: 'PC 凍結' },
        note: '<b>CC4</b>：lw 在 MEM 讀出資料。and 仍在 ID（重複一次），or 仍在 IF；<b>EX 階段是 bubble</b>。lw 的資料在這個週期結束時進入 MEM/WB。' },
      { reset: true, o: o(5, { stage: 'EX' }), now: ['p_fwwb', 'c_fa', 'p_fa', 'f_wb', 'f_id', 'p_m2w'], comps: { fwdu: 'now', muxA: 'now', memwb: 'on', alu: 'now' }, sel: { muxA: 1, muxB: 0 }, vals: { c_fa: 'ForwardA=01', f_wb: 'MEM/WB.Rd=$2', f_id: 'ID/EX.Rs=$2', p_fa: 'A = lw 的資料' },
        move: [tok(stagePath('p_fwwb'), 'lw data', C.teal, { dur: 2400 })],
        note: '<b>CC5：Forwarding 接手</b>。and 進入 EX，lw 在 WB。<b>MEM/WB.Rd = $2 = ID/EX.Rs</b> → ForwardA = <b>01</b>，muxA 選 MEM/WB 裡剛從記憶體讀出的資料。<b>stall 一個週期 + forwarding</b>，and 就拿到正確的值。' },
      { reset: true, o: o(6), now: [], comps: {}, note: '<b>整合：Detection + Forwarding + Stall</b>：一般 ALU 的 RAW 靠 <b>Forwarding unit</b>（不 stall）；只有 <b>load-use</b> 這個特殊情況，用 <b>Hazard detection unit</b> 先 stall 一個週期，再用 forwarding 補上。',
        tables: [table('兩個偵測單元分工', ['單元', '位置', '偵測什麼', '動作'], [['Forwarding unit', 'EX 階段', 'EX/MEM.Rd 或 MEM/WB.Rd 等於 ID/EX 的 Rs/Rt', '設定 ForwardA/B，從 Pipeline Register forward'], ['Hazard detection unit', 'ID 階段', 'ID/EX.MemRead 且 ID/EX.Rt 等於 IF/ID 的 Rs/Rt（load-use）', 'PCWrite=0、IF/ID.Write=0、ID/EX 控制清 0（stall 一拍）']])] },
    ];
    return { steps: buildSteps(PL, defs, {}) };
  },
};

/* load-use + forwarding 的時序圖 */
const combined = {
  w: 1000, h: 330, minW: 860,
  build() {
    const rows = schedule(LU.map((l) => ins(l)), { stall: { 1: 1 } });
    const arrows = [{ from: [0, 'MEM'], to: [1, 'EX'], color: C.teal, label: 'MEM/WB → ALU', dx: 24 }, { from: [1, 'MEM'], to: [3, 'EX'], color: C.red, label: 'MEM/WB → ALU', dx: 30 }];
    const notes = {
      1: '<b>程式</b>：<code>lw $2,20($1)</code>；<code>and $4,$2,$5</code>（用 $2）；<code>or $8,$2,$6</code>（用 $2）；<code>add $9,$4,$2</code>（用 $4）；<code>slt $1,$6,$7</code>。',
      3: '<b>CC3</b>：Hazard detection 發現 <b>load-use</b>（lw 在 EX、and 在 ID 且要讀 $2）→ <b>stall</b>：and 停在 ID，or 停在 IF，EX 送 bubble。',
      4: '<b>CC4</b>：lw 在 MEM（資料在這拍結束時取得）；and 重複 ID（灰色）；EX 空了一格（bubble）。',
      5: '<b>CC5</b>：and 進入 EX，用 <b>forwarding 從 MEM/WB 取 lw 的資料</b>（藍綠箭頭）。or 在 ID（lw 同時在 WB 寫入 $2，or 在後半拍讀到新值，不用 forward）。',
      7: '<b>CC7</b>：add 在 EX，需要 and 的結果 $4；and 此時在 WB，<b>forward 從 MEM/WB</b>（紅箭頭）。',
    };
    return { steps: timeSteps(rows, { cols: 10, arrows, noteAt: (cc) => notes[cc] || `<b>CC${cc}</b>：${cc === 10 ? '完成：總共 10 個週期，比沒有 hazard 的 9 個多了 <b>1 個 stall</b>。' : '繼續。'}`, hl: (cc) => (cc === 3 || cc === 4 ? [1] : []), cw: 76 }) };
  },
};

/* ================= Control hazard ================= */
const CT = ['beq $1,$3,7', 'and $12,$2,$5', 'or $13,$2,$6', 'add $14,$4,$2', 'lw $4,50($7)'];
const ctrlT = {
  w: 1000, h: 330, minW: 860,
  controls: [{ key: 'how', label: '解法', type: 'select', options: [['wait', '等到 MEM 才知道（stall 3）'], ['early', '提早到 ID 判斷（stall 1）'], ['ok', '預測不跳：猜對'], ['bad', '預測不跳：猜錯 (flush)'], ['delay', 'Delayed branch']] }],
  build({ how }) {
    const [B, A, O, D, TG] = CT;
    let rows, cols = 8, notes = {}, tbl;
    if (how === 'wait') {
      rows = schedule([ins(B), ins(TG + '  (跳到這)')], { delay: { 1: 4 } });
      rows[1].cells.unshift(...[2, 3, 4].map((c) => ({ s: 'IF', c, kind: 'bubble' })));
      notes = { 1: '<b>最保守的做法：分支結果出來前，一律不取下一條指令。</b>beq 的判斷要到 <b>MEM 階段（CC4）</b>才完成。', 2: '<b>CC2～CC4</b>：beq 還沒決定，IF 只能等（3 個 bubble）。', 5: '<b>CC5</b>：知道要跳了，才從目標位址取 lw。<b>代價：每次分支 stall 3 個週期</b>，而分支約佔 15～20% 的指令，CPI 明顯變差。' };
    } else if (how === 'early') {
      rows = schedule([ins(B), ins(TG + '  (跳到這)')], { delay: { 1: 2 } });
      rows[1].cells.unshift({ s: 'IF', c: 2, kind: 'bubble' });
      notes = { 1: '<b>改良 1：把分支判斷提早到 ID 階段</b>。需要在 ID 加一個<b>專用比較器</b>（逐 bit XOR 再 OR，比 ALU 快）與<b>分支位址加法器</b>。', 2: '<b>CC2</b>：beq 在 ID 就判斷完了，所以 IF 只需要等 1 拍。', 3: '<b>CC3</b>：從目標位址取 lw。<b>代價降到 1 個週期</b>。', };
    } else if (how === 'ok') {
      rows = schedule([ins('beq $1,$3,7  (不跳)'), ins(A), ins(O), ins(D)]);
      cols = 8;
      notes = { 1: '<b>改良 2：預測「不跳」</b>，先繼續取下一條。', 2: '<b>CC2</b>：IF 繼續取 and（賭這個分支不會跳）。', 3: '<b>CC3</b>：beq 在 ID 判斷完 —— <b>不跳，猜對了</b>！and、or 已在 pipeline 中，一個週期都沒浪費。', 6: '<b>猜對：penalty = 0</b>。' };
    } else if (how === 'bad') {
      rows = schedule([ins(B), ins(A + ' (抓錯了)'), ins(TG + '  (跳到這)')], { cut: { 1: 'IF' }, delay: { 2: 2 } });
      notes = { 1: '<b>預測不跳，但這次其實會跳。</b>', 2: '<b>CC2</b>：先取了 and（賭不跳）。beq 在 ID 判斷：<b>要跳！</b>', 3: '<b>CC3</b>：<b>flush</b>：把 IF/ID 裡的 and 清成 nop（紅色 ✕），同時從目標位址取 lw。<b>猜錯的代價：1 個週期</b>（若判斷在 MEM 則是 3 個）。', 6: '<b>Flush</b> 的做法與 load-use 的 stall 類似：把 Pipeline Register 裡錯誤指令的控制訊號清成 0，使它變成 nop。' };
    } else {
      rows = schedule([ins(B), ins('sub $10,$4,$8 (delay slot)'), ins(TG + '  (跳到這)')]);
      notes = { 1: '<b>延遲分支 (Delayed branch)</b>：不管跳不跳，<b>分支後面那一條指令（delay slot）一定會執行</b>。', 2: '<b>CC2</b>：delay slot 的指令正常取指。編譯器會把一條<b>和分支無關的指令</b>搬到這裡（例如 beq 前面的 sub）。', 3: '<b>CC3</b>：沒有 bubble，直接取目標 lw。<b>penalty = 0</b>（前提是找得到有用的指令；找不到就放 nop）。', 6: '<b>缺點</b>：需要編譯器支援；pipeline 更深時一個 delay slot 不夠用。MIPS 當初採用，現代處理器多改用動態預測。' };
    }
    const steps = timeSteps(rows, { cols, noteAt: (cc) => notes[cc] || `<b>CC${cc}</b>：${cc === cols ? '完成。' : '繼續。'}`, hl: (cc) => (how === 'bad' && cc === 3 ? [1] : []) });
    return { steps };
  },
};

/* 分支在 MEM 才決定：datapath 看 flush */
const ctrlDp = {
  w: 1120, h: 656, minW: 1000,
  build() {
    const rows = schedule(CT.map((l) => ins(l)), { cut: { 1: 'EX', 2: 'ID', 3: 'IF' }, delay: { 4: 4 } });
    const o = (cc, x = {}) => ({ chips: chipsAt(rows, cc), ...x });
    const defs = [
      { reset: true, o: o(2), now: [], comps: {}, note: '<b>Control hazard</b>：<code>beq</code> 的結果要到 <b>MEM 階段</b>才知道。在這之前，pipeline 不知道下一條該取哪裡，只好<b>先猜「不跳」繼續取後面三條</b>（and、or、add）。' },
      { reset: true, o: o(3), now: ['p_pc', 'p_pc4'], comps: { alu: 'now', pc: 'on' }, note: '<b>CC3</b>：beq 在 EX，ALU 做 $1 − $3、分支加法器算好目標。pipeline 裡已有 and（ID）與 or（IF），它們都是「猜不跳」才取的。' },
      { reset: true, o: o(4, { stage: 'MEM' }), now: ['p_zero2', 'p_and', 'p_btgt'], comps: { and: 'now', pcsrc: 'now', exmem: 'on' }, sel: { pcsrc: 1 }, vals: { p_zero2: 'Zero=1', p_and: 'PCSrc=1（要跳！）', p_btgt: '目標 = 0x1028' },
        move: [tok(stagePath('p_zero2'), 'Zero=1', C.red), tok(stagePath('p_btgt'), '0x1028', C.teal, { delay: 0.3, dur: 2400 })],
        note: '<b>CC4：終於知道要跳了</b>。EX/MEM 的 Zero = 1，Branch ∧ Zero → <b>PCSrc = 1</b>，PC 將改成分支目標。但此時 <b>and（EX）、or（ID）、add（IF）都是錯的指令</b>（紅色），必須<b>全部 flush</b>：把它們的控制訊號清成 0，變成 nop。' },
      { reset: true, o: o(5, { stage: 'IF' }), now: ['p_pc', 'p_inst'], comps: { pc: 'now', im: 'now' }, vals: { pc: 'PC = 目標' },
        note: '<b>CC5</b>：PC 已改成目標，IF 取出 <code>lw $4,50($7)</code>。其餘階段是 bubble。<b>白白浪費了 3 個週期</b>。所以才要把判斷提早到 ID（只浪費 1 個）或做 branch prediction。',
        tables: [table('Control hazard 的處理方式', ['方法', '分支判斷在哪', '預測錯的代價'], [['等結果（stall）', 'MEM', '3 個週期（每次分支）'], ['提早判斷', 'ID（專用比較器 + 加法器）', '1 個週期'], ['預測不跳', 'ID', '猜對 0；猜錯 1'], ['動態預測（BHT）', 'ID', '依預測準確率'], ['Delayed branch', '—', '0（delay slot 有用時）']])] },
    ];
    return { steps: buildSteps(PL, defs, {}) };
  },
};

/* 1-bit / 2-bit branch prediction */

/* 1-bit predictor：trace 一段巢狀迴圈 */
const mkBp = (two) => ({
  w: 1000, h: 400, minW: 860,
  build() {
    const NAMES = ['強烈不跳', '弱不跳', '弱跳', '強烈跳'];
    const lab = (v) => (two ? v.toString(2).padStart(2, '0') : String(v));
    const predOf = (v) => (two ? v >= 2 : !!v);
    const next = (v, out) => (two ? Math.max(0, Math.min(3, v + (out ? 1 : -1))) : (out ? 1 : 0));
    const KIND = two ? '2-bit' : '1-bit';
    const CODE = [
      ['0x00', '      addi $s0, $zero, 0', '# i = 0'],
      ['0x04', 'outer: addi $s1, $zero, 0', '# j = 0'],
      ['0x08', 'inner: lw   $t0, 0($a0)', '# 讀 a[i][j]'],
      ['0x0C', '      add  $s2, $s2, $t0', '# sum += a[i][j]'],
      ['0x10', '      addi $a0, $a0, 4', '# 指向下一個元素'],
      ['0x14', '      addi $s1, $s1, 1', '# j++'],
      ['0x18', '      bne  $s1, $t9, inner', '# 分支 B；$t9 = 4'],
      ['0x1C', '      addi $s0, $s0, 1', '# i++'],
      ['0x20', '      bne  $s0, $t8, outer', '# 分支 C；$t8 = 3'],
    ];
    const WHY = ['i = 0', 'j = 0', '讀 a[i][j]', 'sum += a[i][j]', '指向下一個元素', 'j++', '', 'i++', ''];
    const ex = [];
    {
      let i = 0, j = 0, pc = 0;
      while (pc < 9) {
        if (pc === 0) i = 0; else if (pc === 1) j = 0; else if (pc === 5) j++; else if (pc === 7) i++;
        if (pc === 6) { const out = j !== 4; ex.push({ line: 6, i, j, br: 'B', out }); pc = out ? 2 : 7; continue; }
        if (pc === 8) { const out = i !== 3; ex.push({ line: 8, i, j, br: 'C', out }); pc = out ? 1 : 9; continue; }
        ex.push({ line: pc, i, j, why: WHY[pc] });
        pc++;
      }
    }
    const bit = { B: 0, C: 0 };
    const rows = [];
    const mono = 'font-family:var(--mono)';
    const view = (cur, title, bits = bit) => {
      let g = T(20, 24, title, { anchor: 'start', bold: true, size: 14 });
      g += `<text x="20" y="48" style="font-size:12px;font-weight:700;fill:var(--ink2)">程式碼</text>`;
      CODE.forEach((c, k) => {
        const y = 62 + k * 27, on = cur && cur.line === k;
        g += `<rect x="14" y="${y}" width="490" height="24" rx="5" style="fill:${on ? 'color-mix(in srgb, #e0a800 26%, var(--node))' : 'var(--node)'};stroke:${on ? C.amber : 'var(--line)'};stroke-width:${on ? 2.5 : 1}"/>`;
        g += `<text x="20" y="${y + 17}" style="${mono};font-size:11.5px;fill:var(--ink2)">${c[0]}</text>`;
        g += `<text xml:space="preserve" x="62" y="${y + 17}" style="${mono};font-size:12px;font-weight:${on ? 700 : 400};fill:var(--ink)">${c[1]}</text>`;
        g += `<text x="300" y="${y + 17}" style="${mono};font-size:11px;fill:var(--ink2)">${c[2]}</text>`;
      });
      g += T(20, 322, cur ? `目前暫存器：$s0 (i) = ${cur.i}，$s1 (j) = ${cur.j}` : '目前暫存器：尚未開始', { anchor: 'start', bold: true, size: 13 });
      g += `<text x="520" y="48" style="font-size:12px;font-weight:700;fill:var(--ink2)">Branch History Table（每個分支 ${two ? '2 bit' : '1 bit'}）</text>`;
      ['B', 'C'].forEach((b, k) => {
        const y = 62 + k * 84, on = cur && cur.br === b;
        g += `<rect x="520" y="${y}" width="230" height="74" rx="8" style="fill:var(--node);stroke:${on ? C.amber : 'var(--line)'};stroke-width:${on ? 3 : 1.5}"/>`;
        g += T(536, y + 26, `${b === 'B' ? 'bne … inner' : 'bne … outer'}`, { anchor: 'start', bold: true, size: 12, cls: 'sub' });
        g += T(536, y + 48, `分支 ${b}（0x${b === 'B' ? '18' : '20'}）`, { anchor: 'start', bold: true, size: 13 });
        g += `<rect x="660" y="${y + 8}" width="40" height="30" rx="6" style="fill:${predOf(bits[b]) ? C.green : C.red};opacity:.9"/>` + T(680, y + 29, lab(bits[b]), { bold: true, size: 17, color: '#fff' });
        g += T(724, y + (two ? 22 : 28), two ? NAMES[bits[b]] : (predOf(bits[b]) ? '預測跳' : '預測不跳'), { size: 11, cls: 'sub' });
        if (two) g += T(724, y + 38, predOf(bits[b]) ? '預測跳' : '預測不跳', { size: 11, bold: true, cls: 'sub' });
        if (on) g += T(635, y + 64, `實際 ${cur.out ? '跳 (T)' : '不跳 (N)'} → 更新為 ${lab(next(bits[cur.br], cur.out))}`, { size: 11, bold: true, color: cur.ok ? C.green : C.red });
      });
      (two ? ['00 強烈不跳 ⇄ 01 弱不跳', '10 弱跳 ⇄ 11 強烈跳', '跳 +1、不跳 −1，到頂／底停住', '最高位 bit ＝ 預測'] : ['1 ＝ 上次有跳；0 ＝ 上次沒跳', '預測「這次跟上次一樣」', '猜錯就翻轉 bit']).forEach((t, k) => { g += T(520, 240 + k * 17, t, { anchor: 'start', size: 11.5, cls: 'sub' }); });
      const miss = rows.filter((r) => !r.ok).length;
      g += T(520, 322, `猜錯：${miss} / ${rows.length}`, { anchor: 'start', bold: true, size: 15, color: miss ? C.red : C.green });
      g += T(520, 342, `（分支 B：${rows.filter((r) => r.br === 'B' && !r.ok).length} 次錯；分支 C：${rows.filter((r) => r.br === 'C' && !r.ok).length} 次錯）`, { anchor: 'start', size: 12, cls: 'sub' });
      /* trace 表 */
      const X = 785;
      g += `<text x="${X}" y="48" style="font-size:12px;font-weight:700;fill:var(--ink2)">Trace</text>`;
      ['#', '分支', '預測', '實際', '結果', two ? '狀態' : 'bit'].forEach((h2, k) => { g += T(X + [8, 34, 72, 110, 148, 184][k], 66, h2, { size: 11, bold: true, cls: 'sub' }); });
      rows.forEach((r, k) => {
        const y = 72 + k * 19.5;
        g += `<rect x="${X - 4}" y="${y}" width="204" height="18" rx="3" style="fill:${r.ok ? 'color-mix(in srgb, #1d9a6c 14%, var(--node))' : 'color-mix(in srgb, #d64545 20%, var(--node))'}"/>`;
        [[8, k + 1], [34, r.br], [72, r.pred ? 'T' : 'N'], [110, r.out ? 'T' : 'N'], [148, r.ok ? '✓' : '✗'], [184, `${lab(r.before)}→${lab(r.after)}`]].forEach(([dx, t]) => { g += T(X + dx, y + 13, String(t), { size: 11.5, bold: true, color: dx === 148 ? (r.ok ? C.green : C.red) : undefined }); });
      });
      return g;
    };
    const steps = [{ h: 385, extra: view(null, `${KIND} predictor：trace 一段巢狀迴圈`), note: `<b>程式</b>：MIPS 巢狀迴圈，外層 $s0 (i) 跑 3 次、內層 $s1 (j) 跑 4 次（$t9 = 4、$t8 = 3）。共 3 × 4 = 12 次分支 B（<code>bne $s1, $t9, inner</code>），每個內層迴圈結束後再做 1 次分支 C（<code>bne $s0, $t8, outer</code>）。每個分支在 BHT 有自己的 ${two ? '2 bit 狀態，<b>初始都是 00（強烈不跳）</b>' : '1 bit，<b>初始都是 0（預測不跳）</b>'}。每按一次「下一步」執行<b>一條指令</b>（可用「自動播放」）；只有遇到 <code>bne</code> 才會查 BHT、預測並更新${two ? '狀態' : ' bit'}。` }];
    let nb = 0;
    ex.forEach((s, k) => {
      const label = CODE[s.line][1].trim();
      if (!s.br) {
        steps.push({ h: 385, extra: view(s, `第 ${k + 1} 條指令：${label}`, { ...bit }),
          note: `<b>第 ${k + 1} 條指令</b>：<code>${label}</code>（${s.why}）。不是分支，BHT 不會動。` });
        return;
      }
      nb++;
      const snap = { ...bit }, pred = predOf(bit[s.br]), ok = pred === s.out, before = bit[s.br];
      bit[s.br] = next(bit[s.br], s.out);
      rows.push({ ...s, pred, ok, before, after: bit[s.br] });
      const why = s.br === 'B' && s.j === 4 ? '<b>內層最後一次</b>：$s1 = $t9，bne 不跳，離開迴圈' : s.br === 'B' && s.j === 1 ? (s.i === 0 ? '第一次進內層' : '<b>下一輪外層重新進入內層</b>：$s1 又從 1 開始') : s.br === 'B' ? '內層迴圈中' : '外層迴圈';
      steps.push({ h: 385, extra: view(s, `第 ${k + 1} 條指令：${label}（第 ${nb} 次分支）→ ${ok ? '猜對' : '猜錯'}`, snap),
        note: `<b>第 ${k + 1} 條指令是分支 ${s.br}</b>（第 ${nb} 次分支；${why}）：BHT 的${two ? '狀態' : ' bit'} = <code>${lab(before)}</code>${two ? '（' + NAMES[before] + '）' : ''} → 預測<b>${pred ? '跳' : '不跳'}</b>；實際 <b>${s.out ? '跳 (T)' : '不跳 (N)'}</b> → <b>${ok ? '猜對' : '猜錯'}</b>。${two ? '狀態' : 'bit'} <code>${lab(before)}</code> → <code>${lab(bit[s.br])}</code>${two ? (bit[s.br] === before ? '（已到上／下限，不變）' : s.out ? '（跳：+1）' : '（不跳：−1）') : (ok ? '（沒變）' : '（翻轉）')}。` });
    });
    const bm = rows.filter((r) => r.br === 'B' && !r.ok).length;
    const per = [0, 1, 2].map((i) => rows.filter((r) => r.br === 'B' && r.i === i && !r.ok).length);
    const concl = two
      ? `<b>結論</b>：分支 B 共 12 次，猜錯 <b>${bm}</b> 次（三個內層迴圈各錯 ${per.join('、')} 次）。第一輪是 warm-up：狀態從 00 爬到 11 要連續猜錯幾次；<b>之後每個內層迴圈只錯 1 次</b>（離開迴圈那次）。離開時狀態只從 11 降到 10，仍然預測跳，所以<b>下一輪一進內層就猜對</b>。1-bit 每個內層迴圈錯 2 次，2-bit 只錯 1 次。`
      : `<b>結論</b>：分支 B 共 12 次，猜錯 <b>${bm}</b> 次，<b>每個內層迴圈都錯 2 次</b>：進入迴圈的第一次（bit 還是上次離開時的 0，預測不跳卻跳）、離開迴圈的那一次（bit 是 1，預測跳卻不跳）。<b>一個 bit 不夠</b>：離開迴圈那一次的「不跳」把 bit 洗掉了，下一輪一開始就又猜錯。`;
    steps.push({ h: 385, extra: view(null, '結論').replace(/目前暫存器：[^<]*/, ''), note: concl });
    return { steps };
  },
});
const bp1 = mkBp(false), bp2 = mkBp(true);

export default { 'hz-struct': struct, 'hz-types': types, 'hz-raw5': raw5, 'hz-stall': stall, 'hz-stall-dp': stallDp, 'hz-fwd-t': fwdT, 'hz-fwd-dp': fwdDp, 'hz-detect': detect, 'hz-loaduse': loaduse, 'hz-combined': combined, 'hz-ctrl-t': ctrlT, 'hz-ctrl-dp': ctrlDp, 'hz-bp1': bp1, 'hz-bp2': bp2 };
export { draw, STAGE, RW };
