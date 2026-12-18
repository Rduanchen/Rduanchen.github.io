/* 單週期 MIPS Datapath（教科書 Fig 4.11 / 4.17）：版面、逐步動畫產生器 */
import { C, T, table } from '../engine.js';
import { buildSteps, pathOf, draw } from './draw.js';
import { NAMES, hex, pcHex, bin, SIGNALS } from './mips.js';

const w = (pts, extra = {}) => ({ pts, ...extra });

export const SC = {
  W: 1000, H: 556,
  comps: {
    pc: { k: 'box', x: 28, y: 246, w: 44, h: 58, label: 'PC', at: [50, 228] },
    add4: { k: 'alu', x: 138, y: 58, w: 60, h: 84, label: 'Add', at: [168, 44] },
    im: { k: 'box', x: 120, y: 235, w: 100, h: 80, label: 'Instruction\nmemory', at: [172, 218] },
    rf: { k: 'box', x: 330, y: 225, w: 116, h: 132, title: 'Registers', ty: 70, at: [388, 208],
      ports: [['l', 246, 'Read reg 1'], ['l', 276, 'Read reg 2'], ['l', 318, 'Write reg'], ['l', 342, 'Write data'], ['r', 258, 'Read data 1'], ['r', 330, 'Read data 2']] },
    regdst: { k: 'mux', x: 286, y: 290, w: 22, h: 56, ins: [304, 332], names: ['0', '1'] },
    sext: { k: 'box', x: 350, y: 400, w: 80, h: 40, label: 'Sign\nextend', size: 11 },
    shl: { k: 'box', x: 490, y: 104, w: 56, h: 36, label: 'Shift\nleft 2', size: 11 },
    badd: { k: 'alu', x: 580, y: 62, w: 56, h: 80, label: 'Add', at: [608, 48] },
    alusrc: { k: 'mux', x: 500, y: 300, w: 22, h: 56, ins: [314, 342] },
    alu: { k: 'alu', x: 560, y: 235, w: 76, h: 130, label: 'ALU', at: [598, 218] },
    aluctl: { k: 'box', x: 548, y: 410, w: 100, h: 36, label: 'ALU control', size: 11, m: 'ctl' },
    dmem: { k: 'box', x: 700, y: 250, w: 104, h: 130, title: 'Data\nmemory', ty: 40, at: [752, 233],
      ports: [['l', 306, 'Address'], ['l', 350, 'Write data'], ['r', 306, 'Read data']] },
    memtoreg: { k: 'mux', x: 850, y: 285, w: 22, h: 56, ins: [299, 327] },
    pcsrc: { k: 'mux', x: 770, y: 60, w: 22, h: 56, ins: [74, 102] },
    and: { k: 'and', x: 700, y: 138, w: 40, h: 30 },
    ctl: { k: 'ctl', x: 250, y: 488, w: 640, h: 44, label: 'Control Unit', m: 'ctl' },
  },
  wires: {
    w_pc: w([[72, 275], [120, 275]], { at: [96, 262] }),
    w_pcadd: w([[96, 275], [96, 80], [138, 80]], { at: [96, 190] }),
    w_four: w([[122, 120], [138, 120]], { text: [112, 124, '4', 'end'] }),
    w_pc4: w([[198, 100], [214, 100], [214, 40], [752, 40], [752, 74], [770, 74]], { at: [300, 30] }),
    w_pc4b: w([[560, 40], [560, 82], [580, 82]], { arrow: true }),
    w_ibus: w([[220, 275], [240, 275]], { arrow: false }),
    w_ibusv: w([[240, 245], [240, 510]], { arrow: false }),
    w_rs: w([[240, 245], [330, 245]], { at: [285, 236] }),
    w_rt: w([[240, 275], [330, 275]], { at: [285, 266] }),
    w_rtm: w([[270, 275], [270, 304], [286, 304]], { arrow: true }),
    w_rd: w([[240, 332], [286, 332]], { at: [262, 350] }),
    w_imm: w([[240, 420], [350, 420]], { at: [292, 410] }),
    w_funct: w([[240, 452], [520, 452], [520, 436], [548, 436]], { at: [400, 442], m: 'ctl' }),
    w_op: w([[240, 510], [250, 510]], { at: [225, 528], m: 'ctl' }),
    w_wr: w([[308, 318], [330, 318]], { at: [319, 372], arrow: true }),
    w_rd1: w([[446, 258], [560, 258]], { at: [505, 248] }),
    w_rd2a: w([[446, 330], [482, 330], [482, 314], [500, 314]], { at: [466, 346] }),
    w_rd2b: w([[482, 330], [482, 380], [676, 380], [676, 350], [700, 350]], { at: [590, 392] }),
    w_sxa: w([[430, 420], [470, 420], [470, 342], [500, 342]], { at: [452, 432] }),
    w_sxs: w([[470, 342], [470, 122], [490, 122]], { at: [470, 200] }),
    w_shl: w([[546, 122], [580, 122]], { at: [563, 156] }),
    w_badd: w([[636, 102], [770, 102]], { at: [700, 92] }),
    w_alub: w([[522, 328], [560, 328]], { at: [541, 395] }),
    w_zero: w([[636, 262], [652, 262], [652, 146], [700, 146]], { at: [668, 248] }),
    w_res: w([[636, 306], [700, 306]], { at: [668, 322] }),
    w_byp: w([[668, 306], [668, 225], [836, 225], [836, 299], [850, 299]], { at: [770, 215] }),
    w_mrd: w([[804, 306], [820, 306], [820, 327], [850, 327]], { at: [830, 345] }),
    w_wb: w([[872, 313], [910, 313], [910, 468], [316, 468], [316, 342], [330, 342]], { at: [940, 313] }),
    w_and: w([[740, 153], [781, 153], [781, 116]], { at: [790, 172] }),
    w_pcn: w([[792, 88], [820, 88], [820, 14], [50, 14], [50, 246]], { at: [430, 26] }),
    /* 沒有控制單元時：用灰色小標籤暗示「這裡由控制訊號決定」 */
    s_aluop: w([[598, 400], [598, 365]], { m: 'dp', text: [598, 414, 'ALU operation'] }),
    s_branch: w([[690, 200], [690, 160], [700, 160]], { m: 'dp', text: [690, 214, 'Branch'] }),
    /* 控制訊號 (虛線) */
    c_regdst: w([[297, 488], [297, 346]], { kind: 'c', m: 'ctl', at: [297, 380] }),
    c_regwrite: w([[335, 488], [335, 357]], { kind: 'c', m: 'ctl', at: [352, 380] }),
    c_alusrc: w([[511, 488], [511, 356]], { kind: 'c', m: 'ctl', at: [511, 404] }),
    c_aluop: w([[598, 488], [598, 446]], { kind: 'c', m: 'ctl', at: [598, 476] }),
    c_aluctl: w([[598, 410], [598, 365]], { kind: 'c', m: 'ctl', at: [598, 392] }),
    c_memread: w([[730, 488], [730, 380]], { kind: 'c', m: 'ctl', at: [730, 404] }),
    c_memwrite: w([[775, 488], [775, 380]], { kind: 'c', m: 'ctl', at: [775, 404] }),
    c_memtoreg: w([[861, 488], [861, 341]], { kind: 'c', m: 'ctl', at: [861, 404] }),
    c_branch: w([[690, 488], [690, 160], [700, 160]], { kind: 'c', m: 'ctl', at: [690, 420] }),
  },
  dots: [[240, 275], [240, 332], [240, 420], [270, 275], [96, 275], [482, 330], [470, 342], [668, 306], [560, 40], [240, 245]],
  decor: (o) => {
    let s = '';
    if (!o.ctl) {
      /* 控制訊號名稱（灰色小字）：實際由 Control Unit 送出 */
      s += T(297, 360, 'RegDst', { size: 9.5, cls: 'sub' }) + T(511, 370, 'ALUSrc', { size: 9.5, cls: 'sub' }) + T(861, 355, 'MemtoReg', { size: 9.5, cls: 'sub' }) + T(781, 134, '', { size: 9 });
      s += T(388, 372, 'RegWrite', { size: 9.5, cls: 'sub' }) + T(752, 394, 'MemRead / MemWrite', { size: 9.5, cls: 'sub' });
    }
    s += T(781, 52, 'PCSrc', { size: 9.5, cls: 'sub' });
    return s;
  },
};

/* ---------- 幾個常用的欄位文字 ---------- */
export const reg = (n, names) => '$' + (names ? NAMES[n] : n);

/* ---------- 單週期逐步動畫 ---------- */
const tok = (path, label, color = C.blue, extra = {}) => ({ path, label, color, ...extra });

export function singleSteps(t, { ctl = false, names = true } = {}) {
  const P = (...ids) => pathOf(SC, ...ids);
  const r = (n) => reg(n, names);
  const k = t.kind, isR = k === 'R', isLw = k === 'lw', isSw = k === 'sw', isBeq = k === 'beq';
  const s = t.sig;
  const tb = (title, rows) => table(title, ['元件', '輸入', '做了什麼', '輸出'], rows);
  const defs = [];

  /* 1. IF */
  defs.push({
    note: `<b>① IF 取指</b>：PC = <code>${pcHex(t.pc)}</code> 當作位址送進<b>Instruction memory</b>，讀出 32-bit 指令 <code>${t.text}</code>（機器碼 <code>${hex(t.word)}</code>）。同一時間，<b>PC+4 加法器</b>算出下一行位址 <code>${pcHex(t.pc4)}</code>。`,
    now: ['w_pc', 'w_pcadd', 'w_four', 'w_pc4', 'w_ibus', 'w_ibusv'],
    comps: { pc: 'now', im: 'now', add4: 'now' },
    vals: { w_pc: `PC=${pcHex(t.pc)}`, w_pc4: `PC+4=${pcHex(t.pc4)}`, im: hex(t.word) },
    move: [tok(P('w_pc'), pcHex(t.pc)), tok(P('w_pcadd'), pcHex(t.pc), C.blue, { delay: 0.05 }), tok(P('w_pc4'), pcHex(t.pc4), C.green, { delay: 0.35 }), tok(P('w_ibus'), hex(t.word), C.purple, { delay: 0.5, end: 1 })],
    tables: [tb('IF 階段：每個元件做了什麼', [
      ['PC', '—', '存著目前這行指令的位址', pcHex(t.pc)],
      ['Instruction memory', `位址 ${pcHex(t.pc)}`, '依位址讀出一個 word（只讀，不會寫入）', hex(t.word)],
      ['Add (PC+4)', `${pcHex(t.pc)} 與 常數 4`, '一行指令佔 4 bytes，所以 +4 指向下一行', pcHex(t.pc4)],
    ])],
  });

  /* 2. ID */
  const f = { op: bin(t.word >>> 26, 6), rs: bin(t.rs, 5), rt: bin(t.rt, 5), rd: bin(t.rd, 5), imm: bin(t.imm & 0xffff, 16) };
  const fieldNote = isR
    ? `欄位拆解：op=<code>${f.op}</code>｜rs=<code>${f.rs}</code> (${r(t.rs)})｜rt=<code>${f.rt}</code> (${r(t.rt)})｜rd=<code>${f.rd}</code> (${r(t.rd)})｜shamt=0｜funct=<code>${bin(t.funct, 6)}</code>`
    : `欄位拆解：op=<code>${f.op}</code>｜rs=<code>${f.rs}</code> (${r(t.rs)})｜rt=<code>${f.rt}</code> (${r(t.rt)})｜immediate=<code>${f.imm}</code> (= ${t.imm})`;
  defs.push({
    note: `<b>② ID 解碼 / 讀暫存器</b>：指令被拆成欄位。<b>rs、rt</b> 當作暫存器編號讀出 <b>R[${r(t.rs)}] = ${t.rd1}</b>、<b>R[${r(t.rt)}] = ${t.rd2}</b>；${isR ? 'rd 與 rt 經 <b>RegDst MUX</b> 選出要寫入的暫存器 (選 rd)' : isLw ? '16-bit immediate value做<b>Sign extend</b>成 32-bit；RegDst MUX 選 rt 當寫入暫存器' : '16-bit immediate value做<b>Sign extend</b>成 32-bit；這個指令不寫暫存器，寫入暫存器編號沒有作用'}。<br>${fieldNote}`,
    now: ['w_rs', 'w_rt', 'w_rtm', 'w_rd', 'w_imm', 'w_wr', 'w_rd1', 'w_rd2a', 'w_rd2b', 'w_sxa', 'w_sxs', ...(ctl ? ['w_op'] : [])],
    comps: { rf: 'now', sext: 'now', regdst: 'now' },
    sel: { regdst: s.RegDst === 'X' ? 'X' : +s.RegDst },
    vals: {
      w_rs: `rs=${r(t.rs)}`, w_rt: `rt=${r(t.rt)}`, w_rd: isR ? `rd=${r(t.rd)}` : 'imm[15:11]', w_imm: isR ? 'rd|shamt|funct' : `imm=${t.imm}`,
      w_wr: isR || isLw ? `WR=${r(t.wreg)}` : '', w_rd1: `${t.rd1}`, w_rd2a: `${t.rd2}`, w_sxa: isR ? '' : `${t.imm}`,
    },
    move: [tok(P('w_rs'), r(t.rs)), tok(P('w_rt'), r(t.rt), C.blue, { delay: 0.05 }), tok(isR ? P('w_rd') : P('w_imm'), isR ? r(t.rd) : String(t.imm), C.amber, { delay: 0.1 }),
      tok(P('w_rd1'), String(t.rd1), C.green, { delay: 0.5 }), tok(P('w_rd2a'), String(t.rd2), C.green, { delay: 0.55 }), ...(isR ? [] : [tok(P('w_sxa'), String(t.imm), C.amber, { delay: 0.5 })])],
    tables: [tb('ID 階段：每個元件做了什麼', [
      ['Registers（讀）', `Read reg 1 = ${r(t.rs)}、Read reg 2 = ${r(t.rt)}`, '邏輯元件：依編號立刻把兩個暫存器的值輸出（讀不用等 clock）', `Read data 1 = ${t.rd1}、Read data 2 = ${t.rd2}`],
      ['Sign extend', isR ? '（R-type 用不到）' : `16-bit ${f.imm}`, isR ? '輸出被 ALUSrc 擋掉' : '複製最高位元補滿高 16 位，32-bit 值不變號', isR ? '—' : `${t.imm}`],
      ['RegDst MUX', `0: rt=${r(t.rt)}、1: rd=${r(t.rd)}`, `依 RegDst=${s.RegDst} 選一個編號`, s.RegDst === 'X' ? '不使用' : r(t.wreg)],
    ])],
  });

  /* 3. EX */
  const exNote = isR ? `ALU 計算 <b>${t.rd1} ${t.op === 'sub' ? '−' : t.op === 'and' ? '&' : t.op === 'or' ? '|' : t.op === 'slt' ? '<' : '+'} ${t.aluB} = ${t.aluRes}</b>（${t.aluName}）`
    : isBeq ? `ALU 做<b>減法</b> ${t.rd1} − ${t.aluB} = ${t.aluRes}，用 <b>Zero</b> 判斷兩者是否相等（Zero=${t.zero}）`
      : `ALU 做<b>加法</b>算有效位址：基底 ${t.rd1} + offset ${t.imm} = <b>${t.aluRes}</b>`;
  defs.push({
    note: `<b>③ EX 執行</b>：<b>ALUSrc MUX</b> 決定 ALU 的第二個運算元 —— ALUSrc=${s.ALUSrc} → ${s.ALUSrc === '1' ? '選<b>Sign extend 後的immediate value</b>' : '選<b>暫存器 R[rt]</b>'} = ${t.aluB}。${exNote}。<br>同時，immediate value左移 2 位（×4）後與 PC+4 相加，算出<b>分支目標</b> ${pcHex(t.brTarget)}${isBeq ? '' : '（這個指令不是分支，結果不會被選用）'}。`,
    now: ['w_alub', 'w_shl', 'w_pc4b', 'w_badd', 'w_zero', 'w_res', ...(ctl ? ['w_funct', 'c_aluctl'] : [])],
    comps: { alusrc: 'now', alu: 'now', shl: 'now', badd: 'now', ...(ctl ? { aluctl: 'now' } : {}) },
    sel: { alusrc: +s.ALUSrc },
    vals: { w_alub: `B=${t.aluB}`, w_res: `ALU=${t.aluRes}`, w_zero: `Zero=${t.zero}`, w_shl: `<<2 = ${t.shl}`, w_badd: `目標=${pcHex(t.brTarget)}` },
    move: [tok(P('w_alub'), String(t.aluB), C.green), tok(P('w_res'), String(t.aluRes), C.blue, { delay: 0.45 }), tok(P('w_zero'), `Zero=${t.zero}`, C.red, { delay: 0.45 }),
      tok(P('w_sxs', 'w_shl'), String(t.shl), C.amber, { delay: 0.1 }), tok(P('w_pc4b', 'w_badd'), pcHex(t.brTarget), C.teal, { delay: 0.55 })],
    tables: [tb('EX 階段：每個元件做了什麼', [
      ['ALUSrc MUX', `0: R[rt]=${t.rd2}、1: imm=${t.imm}`, `ALUSrc=${s.ALUSrc}，選第二個運算元`, `${t.aluB}`],
      ['ALU', `A=${t.rd1}、B=${t.aluB}、運算=${t.aluName}`, isBeq ? '做減法並輸出 Zero 旗標' : isR ? '依 funct 做指定運算' : '做加法算位址', `Result=${t.aluRes}、Zero=${t.zero}`],
      ['Shift left 2', `imm=${t.imm}`, '字組偏移 → 位元組偏移（×4）', `${t.shl}`],
      ['Add (分支位址)', `PC+4=${pcHex(t.pc4)}、${t.shl}`, '算出 beq 成立時要跳去哪', pcHex(t.brTarget)],
    ])],
  });

  /* 4. MEM */
  const memNow = isLw ? ['w_mrd'] : isSw ? [] : ['w_byp'];
  defs.push({
    note: isLw ? `<b>④ MEM 存取記憶體</b>：ALU 的結果 ${t.aluRes} 當<b>位址</b>送進 Data memory；MemRead=1，讀出 <b>Mem[${t.addr}] = ${t.memData}</b>。`
      : isSw ? `<b>④ MEM 存取記憶體</b>：ALU 的結果 ${t.aluRes} 當<b>位址</b>；<b>R[${r(t.rt)}] = ${t.rd2}</b> 從 Read data 2 走到 Write data；MemWrite=1，在 clock 邊緣把 <b>${t.rd2} 寫進 Mem[${t.addr}]</b>。`
        : `<b>④ MEM</b>：${isR ? 'R-type' : 'beq'} 不需要存取 Data memory（MemRead=0、MemWrite=0），ALU 結果 ${t.aluRes} 沿著 <b>bypass</b>  直接繞過 Data memory。`,
    now: memNow,
    comps: isLw || isSw ? { dmem: 'now' } : {},
    vals: isLw ? { w_mrd: `Mem[${t.addr}]=${t.memData}` } : isSw ? { w_rd2b: `W=${t.rd2}`, dmem: `Mem[${t.addr}] ← ${t.rd2}` } : { w_byp: `${t.aluRes}` },
    move: isLw ? [tok(P('w_res'), String(t.aluRes), C.blue), tok(P('w_mrd'), String(t.memData), C.green, { delay: 0.5 })]
      : isSw ? [tok(P('w_res'), String(t.aluRes), C.blue), tok(P('w_rd2b'), String(t.rd2), C.green)]
        : [tok(P('w_byp'), String(t.aluRes), C.blue)],
    tables: [tb('MEM 階段：每個元件做了什麼', [
      ['Data memory', isLw ? `Address=${t.addr}` : isSw ? `Address=${t.addr}、Write data=${t.rd2}` : '（沒有被使用）', isLw ? 'MemRead=1：依位址讀出資料' : isSw ? 'MemWrite=1：在 clock 邊緣寫入' : '不讀也不寫，內容不變', isLw ? `Read data=${t.memData}` : isSw ? `Mem[${t.addr}]=${t.rd2}` : '—'],
      ...(isLw || isSw ? [] : [['Bypass 線', `ALU 結果 ${t.aluRes}`, '直接跳過 MEM 去 WB 的 MUX', `${t.aluRes}`]]),
    ])],
  });

  /* 5. WB */
  defs.push({
    note: s.RegWrite === '1'
      ? `<b>⑤ WB 寫回</b>：<b>MemtoReg MUX</b> 選出要寫回的值 —— MemtoReg=${s.MemtoReg} → ${s.MemtoReg === '1' ? '選<b>記憶體讀出的資料</b>' : '選<b>ALU 結果</b>'} = <b>${t.wbData}</b>；RegWrite=1，在 clock 邊緣寫進 <b>${r(t.wreg)}</b>。`
      : `<b>⑤ WB 寫回</b>：${isSw ? 'sw' : 'beq'} 沒有東西要存回暫存器（RegWrite=0），MemtoReg MUX 的輸出被忽略，這一階段什麼都不會改變。`,
    now: s.RegWrite === '1' ? ['w_wb', ...(isLw ? ['w_mrd'] : ['w_byp'])] : [],
    comps: s.RegWrite === '1' ? { memtoreg: 'now', rf: 'now' } : {},
    sel: { memtoreg: s.MemtoReg === 'X' ? 'X' : +s.MemtoReg },
    vals: s.RegWrite === '1' ? { w_wb: `WB=${t.wbData}`, rf: `${r(t.wreg)} ← ${t.wbData}`, w_mrd: isLw ? `Mem=${t.memData}` : '', w_byp: !isLw ? `${t.aluRes}` : '' } : { rf: '' },
    move: s.RegWrite === '1' ? [tok(isLw ? P('w_mrd') : P('w_byp'), String(t.wbData), C.green), tok(P('w_wb'), String(t.wbData), C.green, { delay: 0.35 })] : [],
    tables: [tb('WB 階段：每個元件做了什麼', [
      ['MemtoReg MUX', `0: ALU=${t.aluRes}、1: Mem=${t.memData ?? '—'}`, s.MemtoReg === 'X' ? '值不重要 (don\'t care)' : `MemtoReg=${s.MemtoReg}`, s.RegWrite === '1' ? `${t.wbData}` : '—'],
      ['Registers（寫）', s.RegWrite === '1' ? `Write reg=${r(t.wreg)}、Write data=${t.wbData}` : '（RegWrite=0）', s.RegWrite === '1' ? 'clock 邊緣才真正寫入' : '暫存器不會被改', s.RegWrite === '1' ? `${r(t.wreg)} = ${t.wbData}` : '不變'],
    ])],
  });

  /* 6. 下一個 PC */
  defs.push({
    note: `<b>⑥ 決定下一個 PC</b>：<b>PCSrc = Branch AND Zero</b> = ${s.Branch} AND ${t.zero} = <b>${t.taken ? 1 : 0}</b> → ${t.taken ? `選<b>分支目標</b>，跳到 <code>${pcHex(t.brTarget)}</code>` : `選 <b>PC+4</b>，繼續執行 <code>${pcHex(t.pc4)}</code>`}。clock 邊緣一到，PC 被更新，下一個週期從新的位址開始。`,
    now: ['w_and', 'w_pcn', ...(ctl ? ['c_branch'] : [])],
    comps: { and: 'now', pcsrc: 'now', pc: 'now' },
    sel: { pcsrc: t.taken ? 1 : 0 },
    vals: { w_and: `PCSrc=${t.taken ? 1 : 0}`, w_pcn: `下一個 PC=${pcHex(t.nextPc)}` },
    move: [tok(P('w_and'), `PCSrc=${t.taken ? 1 : 0}`, C.red), tok(t.taken ? P('w_badd') : P('w_pc4'), pcHex(t.nextPc), C.teal, { delay: 0.1 }), tok(P('w_pcn'), pcHex(t.nextPc), C.teal, { delay: 0.5 })],
    tables: [tb('PC 更新：每個元件做了什麼', [
      ['AND', `Branch=${s.Branch}、Zero=${t.zero}`, '兩者都為 1 才算「分支成立」', `PCSrc=${t.taken ? 1 : 0}`],
      ['PCSrc MUX', `0: PC+4=${pcHex(t.pc4)}、1: 目標=${pcHex(t.brTarget)}`, `PCSrc=${t.taken ? 1 : 0}`, pcHex(t.nextPc)],
      ['PC', pcHex(t.nextPc), '下一個 clock 上升緣載入', pcHex(t.nextPc)],
    ])],
  });

  return buildSteps(SC, defs, { ctl });
}

/* 工具：Control 訊號表（HTML 字串） */
export const sigTable = (kind, signals = ['RegDst', 'ALUSrc', 'MemtoReg', 'RegWrite', 'MemRead', 'MemWrite', 'Branch', 'ALUOp']) =>
  table('Control Unit 的輸出', ['指令', ...signals], Object.entries({ R: 'R-type (add…)', lw: 'lw', sw: 'sw', beq: 'beq' }).map(([key, name]) => [name, ...signals.map((n) => SIGNALS[key][n])]), [['R', 'lw', 'sw', 'beq'].indexOf(kind)]);

export { draw };
