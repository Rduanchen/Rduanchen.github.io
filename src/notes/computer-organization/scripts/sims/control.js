/* 4.4 Control Unit：控制訊號 → MUX；ALU control */
import { C, table } from '../engine.js';
import { SC, reg } from './cpu.js';
import { draw, buildSteps, pathOf } from './draw.js';
import { demoTrace, demoState, execute, parse, SIGNALS, bin, hex, pcHex, ALU_NAME } from './mips.js';

const P = (...ids) => pathOf(SC, ...ids);
const tok = (path, label, color = C.purple, extra = {}) => ({ path, label, color, ...extra });
const NAME = { R: 'R-type (add…)', lw: 'lw', sw: 'sw', beq: 'beq' };
const SIGS = ['RegDst', 'ALUSrc', 'MemtoReg', 'RegWrite', 'MemRead', 'MemWrite', 'Branch', 'ALUOp'];
const sigTable = (kind, title = 'Control Unit 對每種指令送出的訊號') => table(title, ['指令', ...SIGS], Object.keys(NAME).map((k) => [NAME[k], ...SIGS.map((s) => SIGNALS[k][s])]), [Object.keys(NAME).indexOf(kind)]);

const DEMO = { add: 'add $t0, $t1, $t2', lw: 'lw $t0, 8($t1)', sw: 'sw $t2, 12($t1)', beq: 'beq $t1, $t2, 3' };

/* ---------- 1. Control Unit 送出的訊號 ---------- */
const signals = {
  w: 1000, h: 556, minW: 900,
  controls: [
    { key: 'ins', label: '指令', type: 'select', options: [['add', 'add'], ['lw', 'lw'], ['sw', 'sw'], ['beq', 'beq']] },
  ],
  build({ ins }) {
    const t = demoTrace(ins, true);
    const s = t.sig, k = t.kind;
    const r = (n) => reg(n, true);
    const op = bin(t.word >>> 26, 6);
    const pick = (v, a, b) => (v === 'X' ? '不重要' : v === '1' ? b : a);
    const muxRows = [
      ['RegDst', '0 → rt（I[20:16]）', '1 → rd（I[15:11]）', s.RegDst, pick(s.RegDst, 'rt', 'rd')],
      ['ALUSrc', '0 → R[rt]（Read data 2）', '1 → Sign extend 的immediate value', s.ALUSrc, pick(s.ALUSrc, 'R[rt]', 'immediate value')],
      ['MemtoReg', '0 → ALU 結果', '1 → 記憶體讀出的資料', s.MemtoReg, pick(s.MemtoReg, 'ALU 結果', '記憶體資料')],
      ['PCSrc', '0 → PC+4', '1 → 分支目標', t.taken ? '1' : '0', t.taken ? '分支目標' : 'PC+4'],
    ];
    const muxTable = table(`MUX 的選擇（${DEMO[ins]}）`, ['MUX', '訊號 = 0', '訊號 = 1', '這個指令的值', '選到'], muxRows, []);
    const defs = [
      { focus: undefined, comps: {}, now: [], o: { ctl: true },
        note: `<b>Control Unit 是什麼？</b>它只看指令的 <b>opcode（bits 31–26）</b>，然後送出一組<b>控制訊號</b>：有的是給 <b>MUX</b> 的選擇線（RegDst、ALUSrc、MemtoReg、PCSrc），有的是給記憶體與暫存器的<b>開關</b>（RegWrite、MemRead、MemWrite），還有給 ALU control 的 ALUOp。<br>圖中紫色虛線就是控制訊號；藍色實線是資料。訊號依<b>指令執行的順序</b>送出：<b>IF → ID → EX → MEM → WB</b>。按「下一步」看 <code>${DEMO[ins]}</code> 的每個訊號。`,
        tables: [sigTable(k)] },
      { now: ['w_ibus', 'w_ibusv', 'w_op'], comps: { ctl: 'now', pc: 'on', im: 'on' }, vals: { w_op: `op=${op}`, im: hex(t.word) }, o: { ctl: true },
        move: [tok(P('w_ibus', 'w_ibusv'), hex(t.word), C.purple), tok(P('w_op'), `op=${op}`, C.purple, { delay: 0.6 })],
        note: `<b>① 【IF → ID】opcode 送進 Control Unit</b>：指令 <code>${hex(t.word)}</code> 的最高 6 bit <code>${op}</code> 被送進 Control Unit —— 它判斷這是 <b>${NAME[k]}</b>（R-type 的 op 全是 000000，lw=100011、sw=101011、beq=000100）。其他欄位（rs/rt/rd/imm）直接送給 datapath，不經過 Control。` },
      { now: ['c_regdst', 'w_rtm', 'w_rd', 'w_wr'], comps: { regdst: 'now' }, sel: { regdst: s.RegDst === 'X' ? 'X' : +s.RegDst }, o: { ctl: true },
        vals: { c_regdst: `RegDst=${s.RegDst}`, w_rtm: `rt=${r(t.rt)}`, w_rd: k === 'R' ? `rd=${r(t.rd)}` : '', w_wr: s.RegDst === 'X' ? '' : `WR=${r(t.wreg)}` },
        move: [tok(P('c_regdst'), `RegDst=${s.RegDst}`), ...(s.RegDst === 'X' ? [] : [tok(s.RegDst === '1' ? P('w_rd') : P('w_rtm'), r(s.RegDst === '1' ? t.rd : t.rt), C.blue, { delay: 0.5 }), tok(P('w_wr'), r(t.wreg), C.green, { delay: 0.75 })])],
        note: `<b>② 【EX】RegDst：要寫哪個暫存器？</b>R-type 的目的暫存器是 <b>rd</b>（bits 15–11），lw 的目的暫存器是 <b>rt</b>（bits 20–16）。Control 送 <b>RegDst=${s.RegDst}</b> ${s.RegDst === 'X' ? '—— 這個指令不寫暫存器，值是 <b>X（don\'t care）</b>。' : `→ MUX 選 <b>${s.RegDst === '1' ? 'rd' : 'rt'}</b> = ${r(t.wreg)}。`}`,
        tables: [muxTable] },
      { now: ['c_alusrc', 'w_rd2a', 'w_sxa', 'w_alub'], comps: { alusrc: 'now', rf: 'on', sext: 'on' }, sel: { alusrc: +s.ALUSrc }, o: { ctl: true },
        vals: { c_alusrc: `ALUSrc=${s.ALUSrc}`, w_rd2a: `${t.rd2}`, w_sxa: k === 'R' ? '' : `${t.imm}`, w_alub: `B=${t.aluB}` },
        move: [tok(P('c_alusrc'), `ALUSrc=${s.ALUSrc}`), tok(s.ALUSrc === '1' ? P('w_sxa') : P('w_rd2a'), String(t.aluB), C.green, { delay: 0.5 }), tok(P('w_alub'), String(t.aluB), C.green, { delay: 0.8 })],
        note: `<b>③ 【EX】ALUSrc：ALU 的第二個運算元從哪來？</b>R-type 與 beq 要拿<b>兩個暫存器</b>運算（ALUSrc=0）；lw、sw 要用 <b>offset</b> 算位址（ALUSrc=1）。這個指令 <b>ALUSrc=${s.ALUSrc}</b> → 選${s.ALUSrc === '1' ? '<b>immediate value</b> ' + t.imm : ' <b>R[rt]</b> = ' + t.rd2}。`,
        tables: [muxTable] },
      { now: ['c_aluop', 'w_funct', 'c_aluctl', 'w_res', 'w_zero'], comps: { aluctl: 'now', alu: 'now' }, o: { ctl: true },
        vals: { c_aluop: `ALUOp=${s.ALUOp}`, w_funct: k === 'R' ? `funct=${bin(t.funct, 6)}` : 'funct 不看', c_aluctl: `${t.aluBits}`, w_res: `ALU=${t.aluRes}`, w_zero: `Zero=${t.zero}` },
        move: [tok(P('c_aluop'), `ALUOp=${s.ALUOp}`), tok(P('w_funct'), k === 'R' ? bin(t.funct, 6) : 'funct', C.blue, { delay: 0.1 }), tok(P('c_aluctl'), t.aluBits, C.purple, { delay: 0.7 }), tok(P('w_res'), String(t.aluRes), C.blue, { delay: 1.1 })],
        note: `<b>④ 【EX】ALUOp：交給 ALU control 的 2 個 bit</b>。Control Unit 只負責粗分類：<b>00</b>＝加（lw/sw）、<b>01</b>＝減（beq）、<b>10</b>＝看 funct（R-type）。再由 <b>ALU control</b> 結合 funct 產生 4-bit 的 ALU 訊號 → <code>${t.aluBits}</code>（${t.aluName}）。ALU 依此運算，得到 <b>ALU=${t.aluRes}</b>（Zero=${t.zero}）。下一個動畫專門放大這一塊。` },
      { now: ['c_branch', 'w_zero', 'w_and', 'w_badd', 'w_pcn'], comps: { and: 'now', pcsrc: 'now', alu: 'on' }, sel: { pcsrc: t.taken ? 1 : 0 }, o: { ctl: true },
        vals: { c_branch: `Branch=${s.Branch}`, w_zero: `Zero=${t.zero}`, w_and: `PCSrc=${t.taken ? 1 : 0}`, w_pcn: `next PC=${pcHex(t.nextPc)}` },
        move: [tok(P('c_branch'), `Branch=${s.Branch}`), tok(P('w_zero'), `Zero=${t.zero}`, C.red, { delay: 0.1 }), tok(P('w_and'), `PCSrc=${t.taken ? 1 : 0}`, C.red, { delay: 0.6 }), tok(P('w_pcn'), pcHex(t.nextPc), C.teal, { delay: 0.9 })],
        note: `<b>⑤ 【MEM】PCSrc：下一行要執行哪裡？</b>PCSrc 不是 Control 直接送出的，而是 <b>Branch AND Zero</b>：Control 說「這是分支指令」(Branch=${s.Branch})，ALU 說「兩數相等」(Zero=${t.zero})，兩者同時成立才跳。${k === 'beq' ? '這個例子相等，所以 PCSrc=1，PC ← ' + pcHex(t.brTarget) + '。' : '這個指令 Branch=0，Zero 是多少都不影響，PC ← PC+4。'}`,
        tables: [muxTable] },
      { now: ['c_memread', 'c_memwrite', 'w_res', ...(k === 'sw' ? ['w_rd2b'] : []), ...(k === 'lw' ? ['w_mrd'] : [])], comps: { dmem: 'now', alu: 'on' }, o: { ctl: true },
        vals: { c_memread: `MemRead=${s.MemRead}`, c_memwrite: `MemWrite=${s.MemWrite}`, w_res: `ALU=${t.aluRes}`, ...(k === 'sw' ? { w_rd2b: `W=${t.rd2}` } : {}), ...(k === 'lw' ? { w_mrd: `Mem=${t.memData}` } : {}) },
        move: [tok(P('c_memread'), `MemRead=${s.MemRead}`), tok(P('c_memwrite'), `MemWrite=${s.MemWrite}`)],
        note: `<b>⑥ 【MEM】MemRead / MemWrite：要不要存取 Data memory？</b>這兩個是「開關」，不是在選路，而是「允許」Data memory 動作。${k === 'lw' ? 'lw：MemRead=1，以 ALU 結果當位址讀出資料。' : k === 'sw' ? 'sw：MemWrite=1，把 R[rt] 寫進記憶體（不寫暫存器）。' : (k === 'R' ? 'R-type' : 'beq') + '：兩個都是 0，不讀寫 Data memory。'}`,
        tables: [table('記憶體開關', ['訊號', '控制誰', '值', '意義'], [['MemRead', 'Data memory', s.MemRead, s.MemRead === '1' ? `讀 Mem[${t.addr}]` : '不讀'], ['MemWrite', 'Data memory', s.MemWrite, s.MemWrite === '1' ? `寫 Mem[${t.addr}] ← ${t.rd2}` : '不寫']])] },
      { now: ['c_memtoreg', ...(k === 'lw' ? ['w_mrd'] : ['w_byp']), ...(s.RegWrite === '1' ? ['w_wb'] : [])], comps: { memtoreg: 'now', alu: 'on', dmem: 'on' }, sel: { memtoreg: s.MemtoReg === 'X' ? 'X' : +s.MemtoReg }, o: { ctl: true },
        vals: { c_memtoreg: `MemtoReg=${s.MemtoReg}`, w_res: `ALU=${t.aluRes}`, ...(k === 'lw' ? { w_mrd: `Mem=${t.memData}` } : {}), ...(s.RegWrite === '1' ? { w_wb: `WB=${t.wbData}` } : {}) },
        move: [tok(P('c_memtoreg'), `MemtoReg=${s.MemtoReg}`), ...(s.RegWrite === '1' ? [tok(k === 'lw' ? P('w_mrd') : P('w_byp'), String(t.wbData), C.green, { delay: 0.5 }), tok(P('w_wb'), String(t.wbData), C.green, { delay: 0.8 })] : [])],
        note: `<b>⑦ 【WB】MemtoReg：寫回暫存器的值從哪來？</b>R-type 寫回 <b>ALU 結果</b>（MemtoReg=0），lw 寫回<b>記憶體讀出的資料</b>（MemtoReg=1）。這個指令 <b>MemtoReg=${s.MemtoReg}</b>${s.MemtoReg === 'X' ? '：sw、beq 不寫回暫存器，所以是 don\'t care。' : ' → 選' + (s.MemtoReg === '1' ? '<b>記憶體資料</b> ' + t.memData : '<b>ALU 結果</b> ' + t.aluRes) + '。'}`,
        tables: [muxTable] },
      { now: ['c_regwrite'], comps: { rf: 'now' }, o: { ctl: true },
        vals: { c_regwrite: `RegWrite=${s.RegWrite}` },
        move: [tok(P('c_regwrite'), `RegWrite=${s.RegWrite}`)],
        note: `<b>⑧ 【WB】RegWrite：結果要不要寫進暫存器？</b>RegWrite 也是「開關」，允許 Register File 在 clock 邊緣寫入。${s.RegWrite === '1' ? `這個指令 RegWrite=1 → 把 ${t.wbData} 寫進 ${r(t.wreg)}。` : (k === 'sw' ? 'sw' : 'beq') + '：RegWrite=0，不寫任何暫存器。'}`,
        tables: [table('寫回開關', ['訊號', '控制誰', '值', '意義'], [['RegWrite', 'Registers', s.RegWrite, s.RegWrite === '1' ? `把結果寫進 ${r(t.wreg)}` : '不寫']])] },
      { now: [], comps: {}, o: { ctl: true },
        note: `<b>總結：<code>${DEMO[ins]}</code> 的控制訊號</b>：${SIGS.map((n) => `<code>${n}=${n === 'ALUOp' ? s.ALUOp : s[n]}</code>`).join('　')}。Control Unit 本身只是一張<b>真值表</b>（邏輯元件）：輸入 opcode，輸出這一串 0/1/X。`,
        tables: [sigTable(k)] },
    ];
    return { steps: buildSteps(SC, defs, { ctl: true }) };
  },
};

/* ---------- 2. ALU control ---------- */
const OPS = { add: 'add $t0, $t1, $t2', sub: 'sub $t0, $t1, $t2', and: 'and $t0, $t1, $t2', or: 'or $t0, $t1, $t2', slt: 'slt $t0, $t1, $t2', lw: 'lw $t0, 8($t1)', sw: 'sw $t2, 12($t1)', beq: 'beq $t1, $t2, 3' };
const aluTruth = (hl) => table('ALU control 真值表（ALUOp + funct → 4-bit）', ['指令', 'ALUOp', 'funct', 'ALU 運算', 'ALU control'], [
  ['lw', '00', 'XXXXXX', 'add', '0010'], ['sw', '00', 'XXXXXX', 'add', '0010'], ['beq', '01', 'XXXXXX', 'subtract', '0110'],
  ['R-type add', '10', '100000', 'add', '0010'], ['R-type sub', '10', '100010', 'subtract', '0110'], ['R-type and', '10', '100100', 'AND', '0000'], ['R-type or', '10', '100101', 'OR', '0001'], ['R-type slt', '10', '101010', 'set-on-less-than', '0111'],
], hl);
const ROW = { lw: 0, sw: 1, beq: 2, add: 3, sub: 4, and: 5, or: 6, slt: 7 };

const aluctl = {
  w: 1000, h: 556, minW: 900,
  controls: [{ key: 'ins', label: '指令', type: 'select', options: Object.keys(OPS).map((k) => [k, k]) }],
  build({ ins }) {
    const inst = parse(OPS[ins]);
    const t = execute(inst, demoState(inst.kind, true));
    const s = t.sig, k = t.kind;
    const F = ['im', 'ctl', 'aluctl', 'alu', 'rf', 'alusrc', 'sext', 'w_ibus', 'w_ibusv', 'w_op', 'w_funct', 'c_aluop', 'c_aluctl', 'w_rd1', 'w_alub', 'w_res', 'w_zero', 'w_rd2a', 'w_sxa'];
    const hl = [ROW[ins]];
    const [ainv, bneg, o1, o0] = t.aluBits.split('');
    const op = bin(t.word >>> 26, 6);
    const OPN = { '00': 'AND', '01': 'OR', '10': 'add', '11': 'less (slt)' }[o1 + o0];
    const defs = [
      { focus: F, comps: {}, now: [], o: { ctl: true },
        note: `<b>ALU 一共要會 5～6 種運算</b>，用 4-bit 的 <b>ALU control</b> 選擇：<code>0000</code> AND、<code>0001</code> OR、<code>0010</code> add、<code>0110</code> subtract、<code>0111</code> set-on-less-than、<code>1100</code> NOR。<br>這個 4-bit 值不是 Control Unit 直接給的，而是<b>分兩層</b>：Control Unit 先給 2-bit <b>ALUOp</b>，ALU control 再結合指令的 <b>funct</b>欄位算出 4-bit。為什麼要分兩層？因為 funct 只有 R-type 才有意義，把細節交給小的 ALU control，主 Control 的真值表就能保持簡單。`,
        tables: [table('ALU control 的 4 個 bit', ['bit', '名稱', '意思'], [['3', 'Ainvert', '1 = 把 A 反相（NOR 用）'], ['2', 'Bnegate', '1 = 把 B 取反並 Carry-in=1 → 做減法'], ['1–0', 'Operation', '00=AND、01=OR、10=add、11=less (slt)']])] },
      { now: ['w_ibus', 'w_ibusv', 'w_op', 'c_aluop'], comps: { ctl: 'now' }, o: { ctl: true },
        vals: { w_op: `op=${op}`, c_aluop: `ALUOp=${s.ALUOp}` },
        move: [tok(P('w_op'), `op=${op}`), tok(P('c_aluop'), `ALUOp=${s.ALUOp}`, C.purple, { delay: 0.6 })],
        note: `<b>① Control Unit 看 opcode，產生 ALUOp</b>：<code>${OPS[ins]}</code> 的 op=<code>${op}</code> → <b>ALUOp = ${s.ALUOp}</b>。<br><b>00</b>：lw/sw，一律做加法算位址　<b>01</b>：beq，一律做減法比大小　<b>10</b>：R-type，「看 funct 欄位才知道」。`,
        tables: [table('opcode → ALUOp', ['指令', 'opcode', 'ALUOp', '意思'], [['lw / sw', '100011 / 101011', '00', '加'], ['beq', '000100', '01', '減'], ['R-type', '000000', '10', '看 funct']], [k === 'R' ? 2 : k === 'beq' ? 1 : 0])] },
      { now: ['w_funct'], comps: { aluctl: 'on' }, o: { ctl: true },
        vals: { w_funct: k === 'R' ? `funct=${bin(t.funct, 6)}` : 'funct = X' },
        move: [tok(P('w_funct'), k === 'R' ? bin(t.funct, 6) : 'X', C.blue)],
        note: `<b>② 指令的低 6 bit（funct）也送給 ALU control</b>。${k === 'R' ? `<code>${t.op}</code> 的 funct = <code>${bin(t.funct, 6)}</code>（add=100000、sub=100010、and=100100、or=100101、slt=101010）。` : `${k} 不是 R-type，這 6 個 bit 其實是 offset 的一部分，沒有意義，所以真值表裡寫 <b>XXXXXX（don't care）</b>。`}`,
        tables: [table('funct 欄位', ['指令', 'funct'], [['add', '100000'], ['sub', '100010'], ['and', '100100'], ['or', '100101'], ['slt', '101010']], k === 'R' ? [['add', 'sub', 'and', 'or', 'slt'].indexOf(ins)] : [])] },
      { now: ['c_aluctl'], comps: { aluctl: 'now' }, o: { ctl: true },
        vals: { c_aluctl: t.aluBits, c_aluop: `ALUOp=${s.ALUOp}`, w_funct: k === 'R' ? `funct=${bin(t.funct, 6)}` : 'funct = X' },
        move: [tok(P('c_aluctl'), t.aluBits, C.purple)],
        note: `<b>③ ALU control 查表 → 4-bit 輸出</b>：ALUOp=<code>${s.ALUOp}</code>${k === 'R' ? `、funct=<code>${bin(t.funct, 6)}</code>` : '（funct 不看）'} → <b>ALU control = <code>${t.aluBits}</code></b>（${t.aluName}）。表中被標色的那一列就是現在的情況。`,
        tables: [aluTruth(hl)] },
      { now: ['w_rd1', 'w_alub', 'w_res', 'w_zero'], comps: { alu: 'now', rf: 'on', alusrc: 'on' }, o: { ctl: true },
        vals: { w_rd1: `A=${t.rd1}`, w_alub: `B=${t.aluB}`, w_res: `Result=${t.aluRes}`, w_zero: `Zero=${t.zero}`, c_aluctl: t.aluBits },
        move: [tok(P('w_rd1'), String(t.rd1), C.green), tok(P('w_alub'), String(t.aluB), C.green, { delay: 0.1 }), tok(P('w_res'), String(t.aluRes), C.blue, { delay: 0.6 })],
        note: `<b>④ ALU 依 4-bit 訊號運算</b>：<code>${t.aluBits}</code> → Ainvert=${ainv}、Bnegate=${bneg}、Operation=<code>${o1}${o0}</code>（${OPN}）。A=${t.rd1}、B=${t.aluB} → Result=<b>${t.aluRes}</b>${k === 'beq' ? `，Zero=${t.zero}（${t.zero ? '相等 → 可以跳' : '不相等'}）` : ''}。${bneg === '1' ? '<br>Bnegate=1 代表 B 先取反再加 1，所以「減法」其實就是用加法器算 A + (−B)。' : ''}`,
        tables: [table('這個指令的 ALU control 拆解', ['ALU control', 'Ainvert', 'Bnegate', 'Operation', '運算'], [[t.aluBits, ainv, bneg, `${o1}${o0}`, ALU_NAME[t.aluBits]]], [0])] },
    ];
    return { steps: buildSteps(SC, defs, { ctl: true }) };
  },
};

import circuit from './alucircuit.js';
export default { 'ctl-signals': signals, 'alu-ctl': aluctl, ...circuit };
