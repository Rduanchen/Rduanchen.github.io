/* 4.5 Pipeline Register：沒有暫存器會怎樣、每個 clock 暫存器裡存什麼、逐個暫存器的內容 */
import { C, T, table } from '../engine.js';
import { PL, stagePath } from './pipe.js';
import { buildSteps, draw, badge } from './draw.js';
import { demoTrace, pcHex, hex } from './mips.js';

const INS = [
  { n: 'lw $t0, 8($t1)', c: C.blue, short: 'lw' },
  { n: 'add $t3, $t1, $t2', c: C.green, short: 'add' },
  { n: 'sw $t2, 12($t1)', c: C.amber, short: 'sw' },
  { n: 'beq $t1, $t2, 3', c: C.pink, short: 'beq' },
];
const ST = ['IF', 'ID', 'EX', 'MEM', 'WB'];
const SX = [60, 235, 410, 585, 760];           /* 階段方塊 x */
const SW = 130, SY = 80, SH = 90;
const REG = ['IF/ID', 'ID/EX', 'EX/MEM', 'MEM/WB'];

/* clk：目前第幾個 clock（1-based）。模式 'none' = 沒有暫存器，'reg' = 有 */
function pipeSchematic(cc, mode) {
  let s = '';
  /* clock */
  let d = `M60,36`;
  for (let i = 0; i < 9; i++) { const x = 60 + i * 80; d += ` L${x},36 L${x},12 L${x + 40},12 L${x + 40},36`; }
  s += `<path d="${d} L780,36" fill="none" style="stroke:var(--ink2);stroke-width:1.5"/>` + T(50, 30, 'Clock', { anchor: 'end', bold: true, size: 12 });
  for (let i = 0; i < 9; i++) s += T(60 + i * 80 + 40, 8, `${i + 1}`, { size: 10, cls: 'sub' });
  if (cc >= 1) s += `<rect x="${60 + (cc - 1) * 80}" y="2" width="80" height="40" rx="4" style="fill:${C.amber};opacity:.25"/>`;
  /* 階段：第 3 行顯示「這個階段實際收到誰的資料」 */
  ST.forEach((st, k) => {
    const x = SX[k];
    const idx = cc - 1 - k;           /* 這個階段「應該」處理第幾條指令 */
    const ins = INS[idx];
    /* 沒有暫存器：輸入導線上是前一階段「現在」的輸出 = 較新的那條指令 */
    const got = mode === 'reg' ? ins : INS[idx + 1];
    const bad = k > 0 && ins && got !== ins;
    s += `<rect x="${x}" y="${SY}" width="${SW}" height="${SH}" rx="10" style="fill:${bad ? 'color-mix(in srgb, #d64545 14%, var(--node))' : 'var(--node)'};stroke:${bad ? '#d64545' : ins ? ins.c : 'var(--line)'};stroke-width:${ins ? 3 : 1.4}${bad ? ';stroke-dasharray:6 3' : ''}"/>`;
    s += T(x + SW / 2, SY + 22, st, { bold: true, size: 15 });
    s += T(x + SW / 2, SY + 46, ins ? ins.short : '—', { bold: true, size: 14, color: ins ? ins.c : 'var(--ink2)' });
    if (k > 0 && ins) s += bad
      ? T(x + SW / 2, SY + 72, `✗ 收到 ${got ? got.short : '空'} 的資料`, { bold: true, size: 11, color: '#d64545' })
      : T(x + SW / 2, SY + 72, `✓ 收到 ${ins.short} 的資料`, { bold: true, size: 11, color: C.green });
  });
  /* 暫存器 / 導線 */
  REG.forEach((r, k) => {
    const x1 = SX[k] + SW, x2 = SX[k + 1], mid = (x1 + x2) / 2;
    if (mode === 'reg') {
      s += `<rect x="${x1 + 6}" y="${SY - 6}" width="${x2 - x1 - 12}" height="${SH + 12}" rx="5" style="fill:color-mix(in srgb, var(--ctrl) 16%, var(--card));stroke:var(--ctrl);stroke-width:2"/>`;
      s += T(mid, SY + SH / 2 + 4, r, { size: 12, bold: true, color: 'var(--ctrl)' });
      const prev = INS[cc - 1 - k];            /* 剛從左邊階段存進來的指令 */
      if (prev) s += badge(mid, SY + SH + 24, `存著 ${prev.short} 的資料`, prev.c, 10.5);
    } else {
      const flow = INS[cc - 1 - k];            /* 左邊階段此刻正在輸出的資料 */
      const y = SY + SH / 2;
      s += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" style="stroke:${flow ? flow.c : 'var(--line)'};stroke-width:4"/>`;
      if (flow) {
        s += `<path d="M${x2 - 9},${y - 6} L${x2},${y} L${x2 - 9},${y + 6}" fill="none" style="stroke:${flow.c};stroke-width:3"/>`;
        s += badge(mid, SY + SH + 24, `導線上：${flow.short} 的資料`, flow.c, 10.5);
      }
    }
  });
  return s;
}

/* 1. 沒有 / 有 Pipeline Register */
const why = {
  w: 900, h: 290, minW: 760,
  controls: [{ key: 'mode', label: '階段之間', type: 'select', options: [['none', '沒有 Pipeline Register'], ['reg', '有 Pipeline Register']] }],
  build({ mode }) {
    const none = mode === 'none';
    const steps = [];
    steps.push({ extra: pipeSchematic(0, mode), note: none
      ? '<b>假設五個運算階段之間「只用導線」直接連起來</b>（沒有 Pipeline Register）。導線上的值只跟「現在輸出的那個階段」有關，沒有人幫忙記住。'
      : '<b>在每兩個階段之間放一個「Pipeline Register」</b>：clock 上升緣一到，整排暫存器<b>同時</b>把左邊階段的輸出存起來，下個週期再供右邊階段使用。' });
    for (let cc = 1; cc <= 5; cc++) {
      const cur = INS.slice(Math.max(0, cc - 5), cc).length;
      let note;
      if (none) {
        note = cc === 1 ? '<b>CC1</b>：lw 在 IF。Instruction memory 輸出 lw 的 32 bit。'
          : cc === 2 ? '<b>CC2</b>：IF 去抓 add，<b>Instruction memory 的輸出馬上變成 add</b>。但是 lw 才剛進入 ID，ID 階段看到的卻是<span style="color:#d64545"><b>導線上 add 的內容</b></span> —— lw 的資訊被蓋掉了！'
            : cc === 3 ? '<b>CC3</b>：IF 輸出 sw，ID 看到 sw，EX 想算 lw 的位址卻拿不到 lw 的暫存器值（導線上已經是別條指令的值）。<span style="color:#d64545"><b>結果全亂</b></span>。'
              : '<b>結論</b>：沒有暫存器，後面階段的輸入會隨前面階段的新指令而立刻改變，同一時間<b>只能有一條指令有效</b>，根本無法重疊執行。';
      } else {
        note = cc === 1 ? '<b>CC1</b>：lw 在 IF。clock 上升緣時，<b>lw 與它的 PC+4 被存進 IF/ID</b>。'
          : cc === 2 ? '<b>CC2</b>：IF 抓 add 的同時，ID 從 <b>IF/ID</b> 拿到 lw —— 它沒有被覆蓋。上升緣時 add 存進 IF/ID，lw 讀出的暫存器值等存進 ID/EX。'
            : cc === 3 ? '<b>CC3</b>：三條指令各用各的暫存器：IF/ID 存 sw、ID/EX 存 add、EX/MEM 存 lw 的位址……每條指令的資料都「搭著」自己的暫存器往右走。'
              : cc === 4 ? '<b>CC4</b>：四條指令同時在 pipeline 中，四個 Pipeline Register 各存著不同指令的資料，互不干擾。'
                : '<b>CC5</b>：pipeline 滿載，五個運算階段各有一條指令。<b>Pipeline Register = 把每條指令在各階段需要的資料「隨身行李」打包，跟著它往右走</b>。';
      }
      steps.push({ extra: pipeSchematic(cc, mode), note, tables: [] });
    }
    return { steps };
  },
};

/* 2. 逐個暫存器看內容（沿用 pipeline datapath） */
const contents = {
  w: 1120, h: 656, minW: 1000,
  build() {
    const t = demoTrace('lw');
    const t2 = demoTrace('add');
    const sw = demoTrace('sw');
    const R = (n) => '$' + ['zero', 'at', 'v0', 'v1', 'a0', 'a1', 'a2', 'a3', 't0', 't1', 't2'][n];
    const defs = [
      { o: {}, now: [], comps: {},
        note: '<b>範例指令：<code>lw $t0, 8($t1)</code></b>（$t1 = 20，Mem[28] = 99）。四個 Pipeline Register 就是圖中四條直條，按「下一步」看這條 lw 走到每一格時，暫存器裡存了什麼。完整欄位清單與位元數見下方 5.2 表格。' },
      { o: { stage: 'IF' }, now: ['p_pc4', 'p_inst'], comps: { ifid: 'now', pc: 'on', im: 'on', add4: 'on' },
        vals: { p_pc4: `PC+4=${pcHex(t.pc4)}`, p_inst: hex(t.word) },
        move: [{ path: stagePath('p_pc4'), label: pcHex(t.pc4), color: C.green }, { path: stagePath('p_inst'), label: hex(t.word), color: C.purple, delay: 0.1 }],
        note: `<b>lw 在 IF → 存進 IF/ID</b>：指令 ${hex(t.word)}、PC+4 = ${pcHex(t.pc4)}。PC+4 現在就要存，因為之後算分支目標時，PC 早已是別條指令的了。` },
      { o: { stage: 'ID' }, now: ['p_rd1', 'p_rd2', 'p_sx', 'p_rt2', 'p_rd', 'p_pc4b'], comps: { idex: 'now', rf: 'on', sext: 'on' },
        vals: { p_rd1: `${t.rd1}`, p_rd2: `${t.rd2}`, p_sx: `${t.imm}`, p_rt2: `rt=${R(t.rt)}`, p_rd: `rd=${R(t.rd)}`, p_pc4b: pcHex(t.pc4) },
        note: `<b>lw 在 ID → 存進 ID/EX</b>：Read data 1 = ${t.rd1}（$t1）、Read data 2 = ${t.rd2}（$t0 原本的值，lw 用不到）、immediate = ${t.imm}、rt = ${R(t.rt)}，再加上 PC+4 與 rd 編號。<b>不管這條指令用不用得到，整排欄位都照存</b>。` },
      { o: { stage: 'EX' }, now: ['p_res', 'p_zero', 'p_badd', 'p_sd_nf', 'p_dest'], comps: { exmem: 'now', alu: 'on', badd: 'on', regdst: 'on' },
        vals: { p_res: `ALU=${t.aluRes}`, p_zero: `Zero=${t.zero}`, p_badd: pcHex(t.brTarget), p_sd_nf: `存值=${t.rd2}`, p_dest: R(t.wreg) },
        note: `<b>lw 在 EX → 存進 EX/MEM</b>：ALU 結果 = ${t.rd1} + ${t.imm} = <b>${t.aluRes}</b>（要讀的記憶體位址）、Zero = ${t.zero}、目的暫存器 = ${R(t.wreg)}（RegDst 選了 rt）。分支目標 ${pcHex(t.brTarget)} 與 Read data 2 也被存下，但 lw 用不到。` },
      { o: { stage: 'MEM' }, now: ['p_mrd', 'p_res3', 'p_dest2'], comps: { memwb: 'now', dmem: 'on' },
        vals: { p_mrd: `Mem=${t.memData}`, p_res3: `${t.aluRes}`, p_dest2: R(t.wreg) },
        note: `<b>lw 在 MEM → 存進 MEM/WB</b>：用位址 ${t.aluRes} 讀出 <b>${t.memData}</b>，連同 ALU 結果 ${t.aluRes}（lw 用不到，R-type 才會用）與目的暫存器 ${R(t.wreg)} 一起存。` },
      { o: { stage: 'WB' }, now: ['p_m2w', 'p_wb', 'p_wbreg'], comps: { memtoreg: 'now', rf: 'now' },
        sel: { memtoreg: 1 }, vals: { p_wb: `WB=${t.wbData}`, p_wbreg: `寫入 ${R(t.wreg)}` },
        note: `<b>lw 在 WB</b>：MemtoReg 選記憶體資料 ${t.wbData}，連同目的暫存器 ${R(t.wreg)} 繞一大圈送回 Register File。重點：<b>目的暫存器編號要跟著指令一路走到 WB</b>，不能直接用 ID 階段的 rt／rd（那時 ID 早就在處理別條指令了）。` },
    ];
    void t2; void sw;
    return { steps: buildSteps(PL, defs, {}) };
  },
};

/* 3. Pipeline Control：控制訊號在 ID 產生，逐級往後傳 */
const GROUPS = [
  { g: 'EX', c: '#1d9a6c', sigs: ['RegDst', 'ALUOp', 'ALUSrc'] },
  { g: 'MEM', c: '#c98a0a', sigs: ['Branch', 'MemRead', 'MemWrite'] },
  { g: 'WB', c: '#d0478f', sigs: ['RegWrite', 'MemtoReg'] },
];
const CTL_REGS = [   /* 暫存器 x、帶哪些組 */
  { name: 'ID/EX', x: 250, groups: ['EX', 'MEM', 'WB'] },
  { name: 'EX/MEM', x: 520, groups: ['MEM', 'WB'] },
  { name: 'MEM/WB', x: 770, groups: ['WB'] },
];
const CTL_STAGES = [{ n: 'ID', x: 80 }, { n: 'EX', x: 370 }, { n: 'MEM', x: 640 }, { n: 'WB', x: 890 }];
const RW = 130, RY = 120, RH = 22;

/* regs: { 'ID/EX': sig 或 null, ... }；filled：哪些暫存器已存入；used：哪些組在這一步被「用掉」；who：暫存器標示屬於誰 */
function ctlSchematic({ stage, sig, filled = [], used = {}, who = {}, produce = false, opcode = '' }) {
  let s = '';
  /* 階段方塊 */
  CTL_STAGES.forEach((st) => {
    const on = st.n === stage;
    const w = st.n === 'WB' ? 80 : 110;
    s += `<rect x="${st.x}" y="62" width="${w}" height="38" rx="8" style="fill:var(--node);stroke:${on ? C.amber : 'var(--line)'};stroke-width:${on ? 3 : 1.4}"/>` + T(st.x + w / 2, 86, st.n, { bold: true, size: 14 });
  });
  /* IF/ID + Control Unit */
  s += `<rect x="10" y="${RY}" width="60" height="${RH * 2 + 10}" rx="6" style="fill:color-mix(in srgb, var(--ctrl) 14%, var(--card));stroke:var(--ctrl);stroke-width:2"/>` + T(40, RY + 20, 'IF/ID', { size: 11, bold: true, color: 'var(--ctrl)' }) + T(40, RY + 40, '指令', { size: 11 });
  s += `<rect x="80" y="8" width="130" height="36" rx="8" style="fill:var(--node);stroke:${produce ? C.amber : 'var(--line)'};stroke-width:${produce ? 3 : 1.6}"/>` + T(145, 31, 'Control Unit', { bold: true, size: 13 });
  s += `<path d="M40,${RY} L40,26 L78,26" fill="none" style="stroke:${produce ? C.amber : 'var(--line)'};stroke-width:2"/>` + (opcode ? T(44, 74 + 0, '', {}) : '') + (produce ? badge(40, 56, opcode, C.amber, 10.5) : '');
  s += `<path d="M145,44 L145,62" fill="none" style="stroke:var(--line);stroke-width:2"/>`;
  /* 暫存器 */
  CTL_REGS.forEach((r) => {
    const rows = GROUPS.filter((g) => r.groups.includes(g.g)).flatMap((g) => g.sigs.map((n) => ({ n, c: g.c, g: g.g })));
    const has = filled.includes(r.name), h = 28 + rows.length * RH;
    s += `<rect x="${r.x}" y="${RY - 28}" width="${RW}" height="${h}" rx="6" style="fill:color-mix(in srgb, var(--ctrl) 12%, var(--card));stroke:var(--ctrl);stroke-width:2"/>`;
    s += T(r.x + RW / 2, RY - 10, r.name, { size: 12, bold: true, color: 'var(--ctrl)' });
    rows.forEach((row, i) => {
      const y = RY + i * RH, isUsed = used[r.name]?.includes(row.g);
      const v = has && sig ? sig[row.n] : '';
      s += `<rect x="${r.x + 6}" y="${y}" width="${RW - 12}" height="${RH - 3}" rx="3" style="fill:${has ? row.c : 'none'};opacity:${isUsed ? 0.25 : has ? 0.9 : 0.5};stroke:${row.c};stroke-width:1;${has ? '' : 'stroke-dasharray:3 3'}"/>`;
      s += T(r.x + 12, y + 14, row.n, { anchor: 'start', size: 10.5, bold: true, color: has && !isUsed ? '#fff' : 'var(--ink2)' });
      s += T(r.x + RW - 12, y + 14, has ? (v === undefined ? '' : v) : '', { anchor: 'end', size: 11, bold: true, color: has && !isUsed ? '#fff' : 'var(--ink2)' });
    });
    if (has && who[r.name]) s += badge(r.x + RW / 2, RY - 40 + 0, who[r.name].t, who[r.name].c, 10.5);
  });
  /* ID → ID/EX 匯流排 */
  const bus = (x1, y1, x2, y2, c, on) => `<path d="M${x1},${y1} L${x2},${y2}" fill="none" style="stroke:${on ? c : 'var(--line)'};stroke-width:${on ? 3.5 : 1.6}"/>`;
  s += `<path d="M145,100 L145,${RY - 28 - 8} L250,${RY - 28 - 8} L250,${RY - 28}" fill="none" style="stroke:${stage === 'ID' ? C.amber : 'var(--line)'};stroke-width:${stage === 'ID' ? 3.5 : 1.6}"/>`;
  s += `<path d="M380,${RY + 30} L520,${RY + 30}" fill="none" style="stroke:${stage === 'EX' ? C.amber : 'var(--line)'};stroke-width:${stage === 'EX' ? 3.5 : 1.6}"/>`;
  s += `<path d="M650,${RY + 30} L770,${RY + 30}" fill="none" style="stroke:${stage === 'MEM' ? C.amber : 'var(--line)'};stroke-width:${stage === 'MEM' ? 3.5 : 1.6}"/>`;
  /* 各階段「用掉」的標示 */
  const note = (x, w, text, c) => badge(x + w / 2, 118 - 0, text, c, 10.5);
  if (stage === 'EX') s += note(370, 110, '用掉 EX 組', '#1d9a6c');
  if (stage === 'MEM') s += note(640, 100, '用掉 MEM 組', '#c98a0a');
  if (stage === 'WB') s += note(890, 80, '用掉 WB 組', '#d0478f');
  if (stage === 'ID') s += note(80, 110, '產生全部訊號', C.amber);
  return s;
}

const ctlInst = { add: 'add', lw: 'lw', sw: 'sw', beq: 'beq' };
const OPC = { add: 'opcode=000000', lw: 'opcode=100011', sw: 'opcode=101011', beq: 'opcode=000100' };
const ctrl = {
  w: 1000, h: 330, minW: 860,
  controls: [{ key: 'ins', label: '指令', type: 'select', options: [['lw', 'lw $t0, 8($t1)'], ['sw', 'sw $t2, 12($t1)'], ['add', 'add $t0, $t1, $t2'], ['beq', 'beq $t1, $t2, 3']] }],
  build({ ins }) {
    const t = demoTrace(ins), sig = t.sig, nm = ins;
    const sg = (ks) => ks.map((k) => `${k} = <b>${sig[k]}</b>`).join('、');
    const left = (n) => (n === 'MEM' ? '剩下的 5 bit' : '剩下的 2 bit');
    const tag = { t: `屬於 ${nm}`, c: C.blue };
    const steps = [
      { extra: ctlSchematic({ stage: '' }), note: `<b>範例指令：<code>${t.text}</code></b>。控制訊號有 8 個欄位（ALUOp 是 2 bit，共 9 bit），依「用到的階段」分三組：<span style="color:#1d9a6c"><b>EX 組</b></span>、<span style="color:#c98a0a"><b>MEM 組</b></span>、<span style="color:#d0478f"><b>WB 組</b></span>。按「下一步」看它們怎麼從 ID 一路傳到 WB。` },
      { extra: ctlSchematic({ stage: 'ID', produce: true, opcode: OPC[ins] }), note: `<b>ID 階段：Control Unit 一次產生全部控制訊號</b>。它只看指令的 opcode（${OPC[ins].slice(7)}），不管這些訊號要到哪個階段才用得到。<br>${sg(['RegDst', 'ALUOp', 'ALUSrc'])}（EX 組）；${sg(['Branch', 'MemRead', 'MemWrite'])}（MEM 組）；${sg(['RegWrite', 'MemtoReg'])}（WB 組）。` },
      { extra: ctlSchematic({ stage: 'ID', sig, filled: ['ID/EX'], who: { 'ID/EX': tag } }), note: `<b>clock 上升緣：9 bit 全部存進 ID/EX</b>。從此這些訊號跟著 <code>${nm}</code>，而 ID 階段與 Control Unit 已經可以去處理下一條指令。` },
      { extra: ctlSchematic({ stage: 'EX', sig, filled: ['ID/EX'], used: { 'ID/EX': ['EX'] }, who: { 'ID/EX': tag } }), note: `<b>EX 階段：用掉 EX 組</b>。${sg(['RegDst', 'ALUOp', 'ALUSrc'])}，分別控制 RegDst MUX、ALU control、ALUSrc MUX。MEM、WB 這兩組還用不到，要<b>原封不動</b>往後傳。` },
      { extra: ctlSchematic({ stage: 'EX', sig, filled: ['ID/EX', 'EX/MEM'], used: { 'ID/EX': ['EX'] }, who: { 'ID/EX': tag, 'EX/MEM': tag } }), note: `<b>clock 上升緣：剩下的 5 bit 存進 EX/MEM</b>（MEM 組 3 + WB 組 2）。EX 組已經用完，<b>不再往後傳</b>，所以暫存器變小了。` },
      { extra: ctlSchematic({ stage: 'MEM', sig, filled: ['EX/MEM'], used: { 'EX/MEM': ['MEM'] }, who: { 'EX/MEM': tag } }), note: `<b>MEM 階段：用掉 MEM 組</b>。${sg(['Branch', 'MemRead', 'MemWrite'])}。${ins === 'lw' ? 'MemRead = 1，所以真的去讀 Data memory。' : ins === 'sw' ? 'MemWrite = 1，所以把值寫進 Data memory。' : ins === 'beq' ? 'Branch = 1，要和 Zero 做 AND 決定是否跳。' : '三個都是 0，這一階段什麼都不做。'}` },
      { extra: ctlSchematic({ stage: 'MEM', sig, filled: ['EX/MEM', 'MEM/WB'], used: { 'EX/MEM': ['MEM'] }, who: { 'EX/MEM': tag, 'MEM/WB': tag } }), note: `<b>clock 上升緣：剩下的 2 bit 存進 MEM/WB</b>（只剩 WB 組）。` },
      { extra: ctlSchematic({ stage: 'WB', sig, filled: ['MEM/WB'], used: { 'MEM/WB': ['WB'] }, who: { 'MEM/WB': tag } }), note: `<b>WB 階段：用掉最後一組</b>。${sg(['RegWrite', 'MemtoReg'])}。${sig.RegWrite === '1' ? `RegWrite = 1，MemtoReg 選${sig.MemtoReg === '1' ? '記憶體資料' : 'ALU 結果'}寫回暫存器。` : 'RegWrite = 0，不寫回暫存器。'}控制訊號到此用完，一條指令的旅程結束。`,
        tables: [table('控制訊號還剩幾 bit', ['暫存器', '帶著的訊號', 'bit 數'], [['ID/EX', 'EX + MEM + WB 組', 9], ['EX/MEM', 'MEM + WB 組', 5], ['MEM/WB', 'WB 組', 2]])] },
    ];
    void left;
    return { steps };
  },
};

export default { 'reg-why': why, 'reg-contents': contents, 'reg-ctrl': ctrl };
