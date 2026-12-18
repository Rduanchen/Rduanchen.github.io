/* 4.3 Datapath：逐步組裝 + 四個指令的完整資料流 */
import { C, table } from '../engine.js';
import { SC, singleSteps, reg } from './cpu.js';
import { draw, buildSteps } from './draw.js';
import { demoTrace, pcHex, hex, DEMO } from './mips.js';

const KEY = { add: 'add', lw: 'lw', sw: 'sw', beq: 'beq' };

/* 1. 一個元件一個元件把 datapath 組起來 */
const build = {
  w: 1000, h: 556, minW: 900,
  build() {
    const F = ['pc', 'im', 'add4', 'w_pc', 'w_pcadd', 'w_four', 'w_pc4', 'w_ibus', 'w_ibusv'];
    const R = [...F, 'rf', 'alu', 'regdst', 'alusrc', 'memtoreg', 'w_rs', 'w_rt', 'w_rtm', 'w_rd', 'w_wr', 'w_rd1', 'w_rd2a', 'w_alub', 'w_res', 'w_byp', 'w_wb'];
    const M = [...R, 'sext', 'dmem', 'w_imm', 'w_sxa', 'w_rd2b', 'w_mrd'];
    const B = [...M, 'shl', 'badd', 'and', 'pcsrc', 'w_sxs', 'w_shl', 'w_pc4b', 'w_badd', 'w_zero', 'w_and', 'w_pcn'];
    const defs = [
      { focus: F, comps: { pc: 'now', im: 'now', add4: 'now' }, now: ['w_pc', 'w_pcadd', 'w_four', 'w_pc4', 'w_ibus'],
        note: '<b>Step 1　取指 (Fetch)</b>：所有指令都從這裡開始。<b>PC</b> 存著目前指令的位址 → <b>Instruction memory</b>吐出 32-bit 指令；<b>加法器</b>同時算 PC+4。<br>暫存器轉移：<code>IR ← Mem[PC]；PC ← PC + 4</code>' },
      { focus: R, comps: { rf: 'now', alu: 'now', regdst: 'now', alusrc: 'now', memtoreg: 'now' }, now: ['w_ibusv', 'w_rs', 'w_rt', 'w_rtm', 'w_rd', 'w_wr', 'w_rd1', 'w_rd2a', 'w_alub', 'w_res', 'w_byp', 'w_wb'],
        note: '<b>R-format 的運算流程</b>：rs、rt 讀出兩個暫存器 → <b>ALU</b> 運算 → 結果寫回 <b>rd</b>。<br>為了和 lw 共用 datapath，需要三個 <b>MUX</b>：<ul><li><b>RegDst</b>：選擇寫回的暫存器是 rd 還是 rt</li><li><b>ALUSrc</b>：選擇 ALU 的第二個運算元是暫存器還是immediate value</li><li><b>MemtoReg</b>：選擇寫回的資料是 ALU 結果還是記憶體資料</li></ul>' },
      { focus: M, comps: { sext: 'now', dmem: 'now' }, now: ['w_imm', 'w_sxa', 'w_rd2b', 'w_mrd'],
        note: '<b>Step 3　lw / sw</b>：多了兩個元件 ——<b>Sign extend</b>（16-bit offset → 32-bit）與<b>Data memory</b>。ALU 用「基底暫存器 + offset」算位址。<br><code>lw：R[rt] ← Mem[R[rs] + SignExt(imm)]</code>　<code>sw：Mem[R[rs] + SignExt(imm)] ← R[rt]</code>' },
      { focus: B, comps: { shl: 'now', badd: 'now', and: 'now', pcsrc: 'now' }, now: ['w_sxs', 'w_shl', 'w_pc4b', 'w_badd', 'w_zero', 'w_and', 'w_pcn'],
        note: '<b>Step 4　beq</b>：<ul><li>ALU 做 rs − rt，<b>Zero</b>=1 代表相等</li><li>用一個<b>專屬加法器</b>算分支目標：<code>PC+4 + (SignExt(imm) &lt;&lt; 2)</code></li><li><b>Branch AND Zero</b> 決定下一個 PC 選哪一條</li></ul>為什麼要另一個加法器？<ul><li>ALU 在同一個週期忙著做減法比較</li><li>PC+4 的加法器也在使用中</li><li>三個加法同時發生，所以需要三個運算單元</li></ul>' },
      { focus: undefined, comps: {}, now: [],
        note: '<b>Step 5　合併完成</b>：這就是單週期的完整 Datapath（教科書 Fig 4.11）。<ul><li>所有指令共用這一張圖</li><li>不同的只是各個 MUX 與記憶體開關的值 —— 那就是下一章<b>控制單元</b>的工作</li><li><b>Instruction memory</b>與<b>Data memory</b>是分開的：同一個週期裡，取指與 lw/sw 存取資料會同時發生</li></ul>' },
    ];
    return { steps: buildSteps(SC, defs) };
  },
};

/* 2. 四個指令各走一遍 datapath */
const run = {
  w: 1000, h: 556, minW: 900,
  controls: [
    { key: 'ins', label: '指令', type: 'select', options: [['add', 'add'], ['lw', 'lw'], ['sw', 'sw'], ['beq', 'beq']] },
    { key: 'taken', label: 'beq', type: 'select', options: [['1', '成立 (相等)'], ['0', '不成立']] },
  ],
  build({ ins, taken }) {
    const t = demoTrace(KEY[ins], taken === '1');
    const r = (n) => reg(n, true);
    const rtl = { add: `R[rd] ← R[rs] + R[rt]；PC ← PC + 4`, lw: `R[rt] ← Mem[R[rs] + SignExt(imm)]；PC ← PC + 4`, sw: `Mem[R[rs] + SignExt(imm)] ← R[rt]；PC ← PC + 4`, beq: `if (R[rs] == R[rt]) PC ← PC + 4 + (SignExt(imm) << 2)；else PC ← PC + 4` }[ins];
    const init = [['PC', pcHex(t.pc)], [r(9), 20], [r(10), t.rd2 === 20 && ins === 'beq' ? 20 : 5], [r(8), 0], ['Mem[28]', 99], ['Mem[32]', 7]];
    const intro = {
      note: `<b>起點</b>：要執行 <code>${t.text}</code>（機器碼 <code>${hex(t.word)}</code>）。<br>暫存器轉移：<code>${rtl}</code><br>按「下一步」看資料怎麼流過每一個元件。${ins === 'beq' ? '（這個例子假設 $t1 與 $t2 的值' + (taken === '1' ? '相等，分支成立）' : '不相等，分支不成立）') : ''}`,
      tables: [table('執行前的狀態', ['項目', '值'], init.map(([a, b]) => [a, b]))],
      extra: draw(SC, {}),
    };
    const steps = [intro, ...singleSteps(t, { ctl: false })];
    const fin = [['PC', `${pcHex(t.pc)} → ${pcHex(t.nextPc)}`]];
    if (t.regWrite) fin.push([r(t.wreg), `${ins === 'lw' ? 0 : 0} → ${t.wbData}`]);
    if (t.memWrite) fin.push([`Mem[${t.memWrite.addr}]`, `7 → ${t.memWrite.val}`]);
    const last = steps.at(-1);
    steps.push({
      note: `<b>完成</b>：這一個 clock cycle 結束。${ins === 'beq' ? (t.taken ? '分支成立，PC 跳到 ' + pcHex(t.nextPc) + '。' : '分支不成立，PC 照常 +4。') : ''}${ins === 'beq' ? '暫存器與記憶體都沒有被改。' : ''}`,
      tables: [table('執行後有改變的東西', ['項目', '變化'], fin)],
      extra: last.extra,
    });
    return { steps };
  },
};

export default { 'dp-build': build, 'dp-run': run };
export { DEMO, C };
