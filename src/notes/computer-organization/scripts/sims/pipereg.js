/* 4.5 管線暫存器：沒有暫存器會怎樣、每個 clock 暫存器裡存什麼、逐個暫存器的內容 */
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
const SW = 130, SY = 80, SH = 74;
const REG = ['IF/ID', 'ID/EX', 'EX/MEM', 'MEM/WB'];

/* clk：目前第幾個 clock（1-based）。模式 'none' = 沒有暫存器，'reg' = 有 */
function pipeSchematic(cc, mode) {
  let s = '';
  /* 時脈 */
  let d = `M60,36`;
  for (let i = 0; i < 9; i++) { const x = 60 + i * 80; d += ` L${x},36 L${x},12 L${x + 40},12 L${x + 40},36`; }
  s += `<path d="${d} L780,36" fill="none" style="stroke:var(--ink2);stroke-width:1.5"/>` + T(50, 30, 'Clock', { anchor: 'end', bold: true, size: 12 });
  for (let i = 0; i < 9; i++) s += T(60 + i * 80 + 40, 8, `${i + 1}`, { size: 10, cls: 'sub' });
  if (cc >= 1) s += `<rect x="${60 + (cc - 1) * 80}" y="2" width="80" height="40" rx="4" style="fill:${C.amber};opacity:.25"/>`;
  /* 階段 */
  ST.forEach((st, k) => {
    const x = SX[k];
    const idx = cc - 1 - k;           /* 這個階段裡的是第幾條指令 */
    const ins = INS[idx];
    s += `<rect x="${x}" y="${SY}" width="${SW}" height="${SH}" rx="10" style="fill:var(--node);stroke:${ins ? ins.c : 'var(--line)'};stroke-width:${ins ? 3 : 1.4}"/>`;
    s += T(x + SW / 2, SY + 22, st, { bold: true, size: 15 });
    s += T(x + SW / 2, SY + 48, ins ? ins.short : '—', { bold: true, size: 14, color: ins ? ins.c : 'var(--ink2)' });
  });
  /* 暫存器 / 導線 */
  REG.forEach((r, k) => {
    const x1 = SX[k] + SW, x2 = SX[k + 1];
    if (mode === 'reg') {
      s += `<rect x="${x1 + 6}" y="${SY - 6}" width="${x2 - x1 - 12}" height="${SH + 12}" rx="5" style="fill:color-mix(in srgb, var(--ctrl) 16%, var(--card));stroke:var(--ctrl);stroke-width:2"/>`;
      s += T((x1 + x2) / 2, SY + SH / 2 + 4, r, { size: 12, bold: true, color: 'var(--ctrl)' });
      const prev = INS[cc - 1 - k];            /* 剛從左邊階段存進來的指令 */
      if (prev) s += badge((x1 + x2) / 2, SY + SH + 24, `存著 ${prev.short} 的資料`, prev.c, 10.5);
    } else {
      s += `<line x1="${x1}" y1="${SY + SH / 2}" x2="${x2}" y2="${SY + SH / 2}" style="stroke:var(--line);stroke-width:3"/>` + T((x1 + x2) / 2, SY + SH / 2 - 8, '直接相連', { size: 10, cls: 'sub' });
    }
  });
  return s;
}

/* 1. 沒有 / 有 管線暫存器 */
const why = {
  w: 900, h: 270, minW: 760,
  controls: [{ key: 'mode', label: '階段之間', type: 'select', options: [['none', '沒有管線暫存器'], ['reg', '有管線暫存器']] }],
  build({ mode }) {
    const none = mode === 'none';
    const steps = [];
    steps.push({ extra: pipeSchematic(0, mode), note: none
      ? '<b>假設五個階段之間「只用導線」直接連起來</b>（沒有管線暫存器）。導線上的值只跟「現在輸出的那個階段」有關，沒有人幫忙記住。'
      : '<b>在每兩個階段之間放一個「管線暫存器」</b>：clock 上升緣一到，整排暫存器<b>同時</b>把左邊階段的輸出存起來，下個週期再供右邊階段使用。' });
    for (let cc = 1; cc <= 5; cc++) {
      const cur = INS.slice(Math.max(0, cc - 5), cc).length;
      let note;
      if (none) {
        note = cc === 1 ? '<b>CC1</b>：lw 在 IF。指令記憶體輸出 lw 的 32 bit。'
          : cc === 2 ? '<b>CC2</b>：IF 去抓 add，<b>指令記憶體的輸出馬上變成 add</b>。但是 lw 才剛進入 ID，ID 階段看到的卻是<span style="color:#d64545"><b>導線上 add 的內容</b></span> —— lw 的資訊被蓋掉了！'
            : cc === 3 ? '<b>CC3</b>：IF 輸出 sw，ID 看到 sw，EX 想算 lw 的位址卻拿不到 lw 的暫存器值（導線上已經是別條指令的值）。<span style="color:#d64545"><b>結果全亂</b></span>。'
              : '<b>結論</b>：沒有暫存器，後面階段的輸入會隨前面階段的新指令而立刻改變，同一時間<b>只能有一條指令有效</b>，根本無法重疊執行。';
      } else {
        note = cc === 1 ? '<b>CC1</b>：lw 在 IF。clock 上升緣時，<b>lw 與它的 PC+4 被存進 IF/ID</b>。'
          : cc === 2 ? '<b>CC2</b>：IF 抓 add 的同時，ID 從 <b>IF/ID</b> 拿到 lw —— 它沒有被覆蓋。上升緣時 add 存進 IF/ID，lw 讀出的暫存器值等存進 ID/EX。'
            : cc === 3 ? '<b>CC3</b>：三條指令各用各的暫存器：IF/ID 存 sw、ID/EX 存 add、EX/MEM 存 lw 的位址……每條指令的資料都「搭著」自己的暫存器往右走。'
              : cc === 4 ? '<b>CC4</b>：四條指令同時在管線中，四個管線暫存器各存著不同指令的資料，互不干擾。'
                : '<b>CC5</b>：管線滿載，五個階段各有一條指令。<b>管線暫存器 = 把每條指令在各階段需要的資料「隨身行李」打包，跟著它往右走</b>。';
      }
      steps.push({ extra: pipeSchematic(cc, mode), note, tables: [] });
    }
    return { steps };
  },
};

/* 2. 逐個暫存器看內容（沿用管線 datapath） */
const contents = {
  w: 1120, h: 656, minW: 1000,
  build() {
    const t = demoTrace('lw');
    const t2 = demoTrace('add');
    const sw = demoTrace('sw');
    const R = (n) => '$' + ['zero', 'at', 'v0', 'v1', 'a0', 'a1', 'a2', 'a3', 't0', 't1', 't2'][n];
    const defs = [
      { o: {}, now: [], comps: {},
        note: '<b>管線暫存器有 4 個</b>：IF/ID、ID/EX、EX/MEM、MEM/WB。它們就是圖中四條直條。這一頁先不談控制訊號與 forwarding，只看<b>資料欄位</b>。範例指令：<code>lw $t0, 8($t1)</code>，$t1 = 20。按「下一步」逐個暫存器看。',
        tables: [table('四個管線暫存器（講義 138 頁的位元數）', ['暫存器', '資料位元', '加上'], [['IF/ID', '64（32+32）', '—'], ['ID/EX', '128（32×4）', 'rt、rd 編號 (各 5 bit)'], ['EX/MEM', '97（32×3+1）', '目的暫存器編號 (5 bit)'], ['MEM/WB', '64（32+32）', '目的暫存器編號 (5 bit)']])] },
      { o: { stage: 'IF' }, now: ['p_pc4', 'p_inst'], comps: { ifid: 'now', pc: 'on', im: 'on', add4: 'on' },
        vals: { p_pc4: `PC+4=${pcHex(t.pc4)}`, p_inst: hex(t.word) },
        move: [{ path: stagePath('p_pc4'), label: pcHex(t.pc4), color: C.green }, { path: stagePath('p_inst'), label: hex(t.word), color: C.purple, delay: 0.1 }],
        note: `<b>IF/ID（64 bits）</b>：存 <b>指令 32 bits</b>（${hex(t.word)}）與 <b>PC+4 32 bits</b>（${pcHex(t.pc4)}）。為什麼要存 PC+4？因為後面算分支目標要用，而且那時 PC 已經變成別條指令的了。`,
        tables: [table('IF/ID 存的東西', ['欄位', '位元', '本例的值', '之後用在哪'], [['Instruction', 32, hex(t.word), 'ID 解碼、讀暫存器、立即值'], ['PC+4', 32, pcHex(t.pc4), '一路帶到 EX 算分支目標']])] },
      { o: { stage: 'ID' }, now: ['p_rd1', 'p_rd2', 'p_sx', 'p_rt2', 'p_rd', 'p_pc4b'], comps: { idex: 'now', rf: 'on', sext: 'on' },
        vals: { p_rd1: `${t.rd1}`, p_rd2: `${t.rd2}`, p_sx: `${t.imm}`, p_rt2: `rt=${R(t.rt)}`, p_rd: `rd=${R(t.rd)}`, p_pc4b: pcHex(t.pc4) },
        note: `<b>ID/EX（128 bits）</b>：存 <b>PC+4</b>、<b>Read data 1</b>（${t.rd1}）、<b>Read data 2</b>（${t.rd2}）、<b>符號擴充後的立即值</b>（${t.imm}）各 32 bits；另外 <b>rt、rd 的編號</b>也要帶著（EX 的 RegDst MUX 要選目的暫存器；之後 forwarding 也要比對）。`,
        tables: [table('ID/EX 存的東西', ['欄位', '位元', '本例的值', '之後用在哪'], [['PC+4', 32, pcHex(t.pc4), 'EX：分支加法器'], ['Read data 1', 32, t.rd1, 'EX：ALU 第一運算元'], ['Read data 2', 32, t.rd2, 'EX：ALU 第二運算元；sw 要存的值'], ['Immediate (擴充後)', 32, t.imm, 'EX：offset／分支位移；ALU control 的 funct'], ['rt 編號', 5, R(t.rt), 'EX：RegDst 選項 0'], ['rd 編號', 5, R(t.rd), 'EX：RegDst 選項 1']])] },
      { o: { stage: 'EX' }, now: ['p_res', 'p_zero', 'p_badd', 'p_sd_nf', 'p_dest'], comps: { exmem: 'now', alu: 'on', badd: 'on', regdst: 'on' },
        vals: { p_res: `ALU=${t.aluRes}`, p_zero: `Zero=${t.zero}`, p_badd: pcHex(t.brTarget), p_sd_nf: `存值=${t.rd2}`, p_dest: R(t.wreg) },
        note: `<b>EX/MEM（97 bits）</b>：存 <b>分支目標位址</b>（${pcHex(t.brTarget)}）、<b>Zero</b>（1 bit）、<b>ALU 結果</b>（${t.aluRes}，lw 的位址）、<b>Read data 2</b>（sw 要存進記憶體的值）；以及 <b>目的暫存器編號</b>（${R(t.wreg)}）。`,
        tables: [table('EX/MEM 存的東西', ['欄位', '位元', '本例的值', '之後用在哪'], [['分支目標', 32, pcHex(t.brTarget), 'MEM：送回 PC 的 MUX'], ['Zero', 1, t.zero, 'MEM：Branch AND Zero'], ['ALU 結果', 32, t.aluRes, 'MEM：記憶體位址；非 lw 則繼續傳到 WB'], ['Read data 2', 32, t.rd2, 'MEM：sw 的 Write data'], ['目的暫存器編號', 5, R(t.wreg), '一路傳到 WB']])] },
      { o: { stage: 'MEM' }, now: ['p_mrd', 'p_res3', 'p_dest2'], comps: { memwb: 'now', dmem: 'on' },
        vals: { p_mrd: `Mem=${t.memData}`, p_res3: `${t.aluRes}`, p_dest2: R(t.wreg) },
        note: `<b>MEM/WB（64 bits）</b>：存 <b>記憶體讀出的資料</b>（${t.memData}）與 <b>ALU 結果</b>（${t.aluRes}，給不是 lw 的指令用），再加上 <b>目的暫存器編號</b>。`,
        tables: [table('MEM/WB 存的東西', ['欄位', '位元', '本例的值', '之後用在哪'], [['記憶體讀出的資料', 32, t.memData, 'WB：MemtoReg 選項 1'], ['ALU 結果', 32, t.aluRes, 'WB：MemtoReg 選項 0'], ['目的暫存器編號', 5, R(t.wreg), 'WB：Write register']])] },
      { o: { stage: 'WB' }, now: ['p_m2w', 'p_wb', 'p_wbreg'], comps: { memtoreg: 'now', rf: 'now' },
        sel: { memtoreg: 1 }, vals: { p_wb: `WB=${t.wbData}`, p_wbreg: `寫入 ${R(t.wreg)}` },
        note: `<b>寫回</b>：結果 ${t.wbData} 與<b>目的暫存器編號 ${R(t.wreg)}</b> 繞一大圈送回 Register file。重點：<b>寫入位址要跟著指令一路走到 WB</b>，不能直接用 ID 階段的 rt/rd（那時 ID 階段早就在處理別條指令了）。`,
        tables: [table('一個指令的「行李」', ['階段', '要帶著走的東西'], [['IF → ID', '指令、PC+4'], ['ID → EX', 'PC+4、兩個暫存器值、立即值、rt、rd'], ['EX → MEM', '分支目標、Zero、ALU 結果、要存的值、目的暫存器'], ['MEM → WB', '記憶體資料、ALU 結果、目的暫存器']])] },
    ];
    void t2; void sw;
    return { steps: buildSteps(PL, defs, {}) };
  },
};

export default { 'reg-why': why, 'reg-contents': contents };
