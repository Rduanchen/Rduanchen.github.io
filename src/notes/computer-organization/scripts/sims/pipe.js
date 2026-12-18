/* pipelined MIPS Datapath（教科書 Fig 4.41 + Forwarding / Hazard detection）：版面 */
import { C, T, table } from '../engine.js';
import { buildSteps, pathOf, draw } from './draw.js';
import { hex, pcHex } from './mips.js';

const w = (pts, extra = {}) => ({ pts, ...extra });
const STAGES = [['IF', '取指', 0, 258, '#2f6fed'], ['ID', '解碼 / 讀暫存器', 284, 536, '#8b5cf6'], ['EX', '執行 / 算位址', 558, 798, '#1d9a6c'], ['MEM', '存取記憶體', 820, 966, '#c98a0a'], ['WB', '寫回', 988, 1118, '#d0478f']];

export const PL = {
  W: 1120, H: 656,
  comps: {
    pcsrc: { k: 'mux', x: 24, y: 110, w: 20, h: 56, ins: [124, 152] },
    pc: { k: 'box', x: 20, y: 250, w: 44, h: 56, label: 'PC', at: [42, 232] },
    add4: { k: 'alu', x: 116, y: 58, w: 54, h: 76, label: 'Add' },
    im: { k: 'box', x: 104, y: 236, w: 96, h: 84, label: 'Instruction\nmemory', at: [152, 220] },
    ifid: { k: 'bar', x: 262, y: 40, w: 18, h: 470, label: 'IF/ID' },
    rf: { k: 'box', x: 326, y: 226, w: 112, h: 132, title: 'Registers', ty: 70, at: [382, 210],
      ports: [['l', 246, 'Read reg 1'], ['l', 276, 'Read reg 2'], ['l', 318, 'Write reg'], ['l', 344, 'Write data'], ['r', 258, 'Read data 1'], ['r', 334, 'Read data 2']] },
    sext: { k: 'box', x: 326, y: 400, w: 78, h: 38, label: 'Sign\nextend', size: 11 },
    haz: { k: 'box', x: 330, y: 130, w: 124, h: 46, label: 'Hazard\ndetection unit', size: 11, m: 'haz', stroke: 'var(--ctrl)' },
    idex: { k: 'bar', x: 538, y: 40, w: 18, h: 470, label: 'ID/EX' },
    shl: { k: 'box', x: 574, y: 104, w: 40, h: 30, label: 'SL 2', size: 10.5 },
    badd: { k: 'alu', x: 630, y: 58, w: 54, h: 76, label: 'Add' },
    muxA: { k: 'mux', x: 600, y: 226, w: 22, h: 62, ins: [240, 257, 274], names: ['00', '01', '10'], m: 'fwd' },
    muxB: { k: 'mux', x: 600, y: 326, w: 22, h: 62, ins: [340, 357, 374], names: ['00', '01', '10'], m: 'fwd' },
    alusrc: { k: 'mux', x: 644, y: 326, w: 20, h: 52, ins: [338, 364] },
    alu: { k: 'alu', x: 680, y: 232, w: 70, h: 128, label: 'ALU', at: [715, 216] },
    aluctl: { k: 'box', x: 664, y: 404, w: 90, h: 30, label: 'ALU control', size: 11 },
    regdst: { k: 'mux', x: 770, y: 446, w: 20, h: 50, ins: [458, 484] },
    fwdu: { k: 'box', x: 596, y: 516, w: 140, h: 38, label: 'Forwarding\nunit', size: 11, m: 'fwd', stroke: 'var(--ctrl)' },
    exmem: { k: 'bar', x: 800, y: 40, w: 18, h: 470, label: 'EX/MEM' },
    dmem: { k: 'box', x: 846, y: 246, w: 100, h: 128, title: 'Data\nmemory', ty: 40, at: [896, 230],
      ports: [['l', 306, 'Address'], ['l', 352, 'Write data'], ['r', 306, 'Read data']] },
    and: { k: 'and', x: 850, y: 146, w: 36, h: 28 },
    memwb: { k: 'bar', x: 968, y: 40, w: 18, h: 470, label: 'MEM/WB' },
    memtoreg: { k: 'mux', x: 1030, y: 280, w: 22, h: 56, ins: [294, 322] },
  },
  wires: {
    /* IF */
    p_pc: w([[64, 278], [104, 278]]),
    p_pcadd: w([[84, 278], [84, 76], [116, 76]], { at: [84, 180] }),
    p_four: w([[102, 116], [116, 116]], { text: [96, 120, '4', 'end'] }),
    p_pc4: w([[170, 96], [262, 96]], { at: [224, 86] }),
    p_pc4loop: w([[200, 96], [200, 56], [14, 56], [14, 124], [24, 124]], { at: [110, 47] }),
    p_inst: w([[200, 278], [262, 278]], { at: [231, 268] }),
    p_pcn: w([[44, 138], [54, 138], [54, 250]], { arrow: true }),
    /* IF/ID → ID */
    p_rs: w([[280, 246], [326, 246]], { at: [303, 237] }),
    p_rt: w([[280, 276], [326, 276]], { at: [303, 292] }),
    p_imm: w([[280, 419], [326, 419]], { at: [303, 410] }),
    p_rt2: w([[300, 276], [300, 452], [538, 452]], { at: [420, 444] }),
    p_rd: w([[280, 480], [538, 480]], { at: [420, 472] }),
    p_pc4b: w([[280, 96], [538, 96]], { at: [410, 86] }),
    /* ID → ID/EX */
    p_rd1: w([[438, 258], [538, 258]], { at: [490, 249] }),
    p_rd2: w([[438, 334], [538, 334]], { at: [490, 325] }),
    p_sx: w([[404, 419], [538, 419]], { at: [470, 410] }),
    /* ID/EX → EX */
    p_pc4c: w([[556, 96], [590, 96], [590, 80], [630, 80]], { at: [580, 86] }),
    p_a_nf: w([[556, 258], [630, 258], [630, 257], [680, 257]], { m: 'nofwd', at: [610, 248] }),
    p_b_nf: w([[556, 334], [600, 334], [630, 338], [644, 338]], { m: 'nofwd', at: [590, 325] }),
    p_a_f: w([[556, 240], [600, 240]], { m: 'fwd' }),
    p_b_f: w([[556, 340], [600, 340]], { m: 'fwd' }),
    p_fa: w([[622, 257], [680, 257]], { m: 'fwd', at: [650, 247] }),
    p_fb: w([[622, 357], [630, 357], [630, 338], [644, 338]], { m: 'fwd' }),
    p_imm_ex: w([[556, 419], [562, 419]], { arrow: false }),
    p_imm_sh: w([[562, 419], [562, 119], [574, 119]], { at: [562, 200] }),
    p_imm_alu: w([[562, 419], [638, 419], [638, 364], [644, 364]], { at: [600, 410] }),
    p_funct: w([[638, 419], [664, 419]], { at: [651, 436] }),
    p_ctl: w([[709, 404], [709, 360]], { at: [709, 382] }),
    p_alub: w([[664, 351], [672, 351], [672, 344], [680, 344]], { at: [700, 372] }),
    p_sd_nf: w([[600, 334], [600, 392], [800, 392]], { m: 'nofwd', at: [720, 384] }),
    p_sd: w([[630, 357], [630, 392], [800, 392]], { m: 'fwd', at: [720, 384] }),
    p_shl: w([[614, 119], [622, 119], [622, 114], [630, 114]], { arrow: true }),
    p_badd: w([[684, 96], [800, 96]], { at: [745, 86] }),
    p_zero: w([[750, 262], [800, 262]], { at: [780, 252] }),
    p_res: w([[750, 306], [800, 306]], { at: [778, 296] }),
    p_rtx: w([[556, 452], [750, 452], [750, 458], [770, 458]], { at: [660, 444] }),
    p_rdx: w([[556, 480], [756, 480], [756, 484], [770, 484]], { at: [660, 472] }),
    p_dest: w([[790, 471], [800, 471]], { arrow: true }),
    /* EX/MEM → MEM */
    p_btgt: w([[818, 96], [830, 96], [830, 28], [6, 28], [6, 152], [24, 152]], { at: [420, 18] }),
    p_zero2: w([[818, 262], [836, 262], [836, 154], [850, 154]], { at: [830, 200] }),
    p_res2: w([[818, 306], [846, 306]], { at: [832, 296] }),
    p_wd: w([[818, 392], [834, 392], [834, 352], [846, 352]], { at: [826, 410] }),
    p_dest2: w([[818, 471], [968, 471]], { at: [893, 462] }),
    p_res3: w([[826, 420], [968, 420]], { at: [900, 411] }),
    p_and: w([[886, 160], [896, 160], [896, 20], [34, 20], [34, 110]], { at: [500, 12] }),
    s_br: w([[832, 178], [832, 166], [850, 166]], { text: [822, 192, 'Branch', 'end'], kind: 'c' }),
    /* MEM → MEM/WB → WB */
    p_mrd: w([[946, 306], [968, 306]], { at: [957, 296] }),
    p_m2w: w([[986, 306], [1008, 306], [1008, 322], [1030, 322]], { at: [1006, 340] }),
    p_a2w: w([[986, 420], [1018, 420], [1018, 294], [1030, 294]], { at: [1018, 436] }),
    p_wb: w([[1052, 308], [1090, 308], [1090, 598], [318, 598], [318, 344], [326, 344]], { at: [1090, 330] }),
    p_wbreg: w([[986, 471], [1000, 471], [1000, 584], [306, 584], [306, 318], [326, 318]], { at: [400, 576] }),
    /* Forwarding */
    p_fwex: w([[826, 306], [826, 505], [578, 505], [578, 274], [600, 274]], { m: 'fwd', at: [700, 497] }),
    p_fwexb: w([[578, 374], [600, 374]], { m: 'fwd', arrow: true }),
    p_fwwb: w([[570, 598], [570, 257], [600, 257]], { m: 'fwd', at: [570, 520] }),
    p_fwwbb: w([[570, 357], [600, 357]], { m: 'fwd', arrow: true }),
    c_fa: w([[602, 516], [602, 510], [586, 510], [586, 214], [611, 214], [611, 226]], { kind: 'c', m: 'fwd', at: [586, 330] }),
    c_fb: w([[611, 516], [611, 388]], { kind: 'c', m: 'fwd', at: [611, 450] }),
    f_id: w([[556, 535], [596, 535]], { m: 'fwd', text: [560, 528, 'ID/EX.Rs, Rt', 'start'] }),
    f_ex: w([[800, 530], [736, 530]], { m: 'fwd', text: [796, 523, 'EX/MEM.Rd', 'end'] }),
    f_wb: w([[968, 546], [736, 546]], { m: 'fwd', text: [960, 560, 'MEM/WB.Rd', 'end'] }),
    /* Hazard detection */
    h_id: w([[280, 144], [330, 144]], { m: 'haz', kind: 'c', text: [284, 137, 'IF/ID.Rs, Rt', 'start'] }),
    h_ex: w([[538, 150], [454, 150]], { m: 'haz', kind: 'c', text: [534, 143, 'ID/EX.MemRead, Rt', 'end'] }),
    h_ifid: w([[330, 166], [280, 166]], { m: 'haz', kind: 'c', text: [326, 183, 'IF/ID.Write', 'end'] }),
    h_pcw: w([[360, 130], [360, 70]], { m: 'haz', kind: 'c', text: [366, 76, 'PCWrite → PC', 'start'] }),
    h_bub: w([[454, 168], [538, 168]], { m: 'haz', kind: 'c', text: [534, 185, '控制訊號 → 0 (bubble)', 'end'] }),
  },
  dots: [[84, 278], [200, 96], [300, 276], [562, 419], [638, 419], [630, 357], [826, 306], [826, 420], [578, 374], [570, 357], [570, 598]],
  decor: (o) => {
    let s = '';
    for (const [id, name, x0, x1, col] of STAGES) {
      const on = o.stage === id;
      s += `<rect x="${x0}" y="34" width="${x1 - x0}" height="580" rx="12" style="fill:${col};opacity:${on ? 0.2 : 0.06};${on ? `stroke:${col};stroke-width:2` : ''}"/>`;
      s += T((x0 + x1) / 2, 622, `${id}　${name}`, { size: 12, bold: true, color: col });
    }
    /* 目前每個階段裡是哪一條指令（stall / bubble / flush 也畫出來） */
    if (o.chips) {
      for (const [id, , x0, x1] of STAGES) {
        const c = o.chips[id];
        if (!c) continue;
        const cx = (x0 + x1) / 2, bw = 112;
        const fill = c.k === 'bubble' ? 'none' : c.k === 'flush' ? C.red : c.k === 'stall' ? C.gray : c.c;
        s += `<rect x="${cx - bw / 2}" y="632" width="${bw}" height="20" rx="10" style="fill:${fill};opacity:${c.k === 'bubble' ? 1 : 0.9};${c.k === 'bubble' ? 'stroke:var(--ink2);stroke-dasharray:4 3;stroke-width:1.4' : ''}"/>`;
        s += T(cx, 646, c.t, { size: 11.5, bold: true, color: c.k === 'bubble' ? 'var(--ink2)' : '#fff' });
      }
    }
    return s;
  },
};

export const stagePath = (...ids) => pathOf(PL, ...ids);
export { draw, buildSteps };

/* ---------- 把「某一個指令」在五個運算階段的動作畫在 pipeline datapath 上 ---------- */
const tok = (path, label, color = C.blue, extra = {}) => ({ path, label, color, ...extra });

export function pipeStageSteps(t, { names = true } = {}) {
  const P = (...ids) => pathOf(PL, ...ids);
  const k = t.kind, isR = k === 'R', isLw = k === 'lw', isSw = k === 'sw', isBeq = k === 'beq';
  const R = (n) => '$' + (names ? ['zero', 'at', 'v0', 'v1', 'a0', 'a1', 'a2', 'a3', 't0', 't1', 't2'][n] ?? n : n);
  const st = (title, rows) => table(title, ['元件', '做了什麼'], rows);
  const defs = [
    { o: { stage: 'IF' }, now: ['p_pc', 'p_pcadd', 'p_four', 'p_pc4', 'p_inst', 'p_pc4loop', 'p_pcn'], comps: { pc: 'now', im: 'now', add4: 'now', ifid: 'now', pcsrc: 'now' }, sel: { pcsrc: 0 },
      vals: { p_pc: pcHex(t.pc), p_pc4: pcHex(t.pc4), p_inst: hex(t.word) },
      move: [tok(P('p_pc'), pcHex(t.pc)), tok(P('p_pc4'), pcHex(t.pc4), C.green, { delay: 0.2 }), tok(P('p_inst'), hex(t.word), C.purple, { delay: 0.3 })],
      note: `<b>IF（取指）</b>：用 PC 到 Instruction memory 取出 <code>${t.text}</code>，同時算 PC+4。PC+4 同時經 MUX 寫回 PC（預設不跳）。clock 邊緣一到，<b>指令與 PC+4 被存進 IF/ID</b>，下一個週期這條指令就進入 ID 階段，而 IF 階段已經去抓下一條了。每個指令都一樣。`,
      tables: [st('IF 階段', [['PC', `存 ${pcHex(t.pc)}`], ['Instruction memory', `讀出 ${hex(t.word)}`], ['Add', `${pcHex(t.pc)} + 4 = ${pcHex(t.pc4)}`], ['IF/ID', '存下指令、PC+4']])] },
    { o: { stage: 'ID' }, now: ['p_rs', 'p_rt', 'p_imm', 'p_rd1', 'p_rd2', 'p_sx', 'p_rt2', 'p_rd', 'p_pc4b'], comps: { rf: 'now', sext: 'now', idex: 'now' },
      vals: { p_rs: `rs=${R(t.rs)}`, p_rt: `rt=${R(t.rt)}`, p_rd1: `${t.rd1}`, p_rd2: `${t.rd2}`, p_sx: isR ? '' : `${t.imm}` },
      move: [tok(P('p_rs'), R(t.rs)), tok(P('p_rt'), R(t.rt), C.blue, { delay: 0.1 }), tok(P('p_rd1'), String(t.rd1), C.green, { delay: 0.5 }), tok(P('p_rd2'), String(t.rd2), C.green, { delay: 0.55 })],
      note: `<b>ID（解碼 / 讀暫存器）</b>：把 rs、rt 當編號讀出 <b>R[${R(t.rs)}] = ${t.rd1}</b>、<b>R[${R(t.rt)}] = ${t.rd2}</b>；immediate value做 Sign extend${isR ? '（R-type 用不到）' : ` → ${t.imm}`}。同時把 rt、rd 編號與 PC+4 一起往後送。結果在 clock 邊緣存進 <b>ID/EX</b>。`,
      tables: [st('ID 階段', [['Registers', `讀出 ${t.rd1}、${t.rd2}`], ['Sign extend', isR ? '不使用' : `${t.imm}`], ['ID/EX', '存下 PC+4、兩個暫存器值、immediate value、rt、rd']])] },
    { o: { stage: 'EX' }, now: ['p_a_nf', 'p_b_nf', 'p_imm_alu', 'p_funct', 'p_ctl', 'p_alub', 'p_res', 'p_zero', 'p_pc4c', 'p_imm_sh', 'p_shl', 'p_badd', 'p_rtx', 'p_rdx', 'p_dest', 'p_sd_nf'], comps: { alu: 'now', alusrc: 'now', aluctl: 'now', shl: 'now', badd: 'now', regdst: 'now', exmem: 'now' },
      sel: { alusrc: t.sig.ALUSrc === '1' ? 1 : 0, regdst: t.sig.RegDst === 'X' ? 'X' : +t.sig.RegDst },
      vals: { p_alub: `B=${t.aluB}`, p_res: `ALU=${t.aluRes}`, p_zero: `Zero=${t.zero}`, p_badd: isBeq ? `目標=${pcHex(t.brTarget)}` : '' },
      move: [tok(P('p_a_nf'), String(t.rd1), C.green), tok(P('p_alub'), String(t.aluB), C.green, { delay: 0.2 }), tok(P('p_res'), String(t.aluRes), C.blue, { delay: 0.6 })],
      note: `<b>EX（執行）</b>：${isR ? `ALU 算 ${t.rd1} ${({ add: '+', sub: '−', and: '&', or: '|', slt: '<' })[t.op]} ${t.aluB} = <b>${t.aluRes}</b>` : isBeq ? `ALU 做 ${t.rd1} − ${t.aluB} = ${t.aluRes}，<b>Zero = ${t.zero}</b>；分支加法器算目標 <b>${pcHex(t.brTarget)}</b>` : `ALU 算位址 ${t.rd1} + ${t.imm} = <b>${t.aluRes}</b>`}。RegDst MUX 在 rt / rd 選出目的暫存器 ${t.sig.RegDst === 'X' ? '（不使用）' : R(t.wreg)}。結果存進 <b>EX/MEM</b>。`,
      tables: [st('EX 階段', [['ALUSrc MUX', `選 ${t.sig.ALUSrc === '1' ? 'immediate value' : 'R[rt]'} = ${t.aluB}`], ['ALU', `${t.aluName}：結果 ${t.aluRes}、Zero ${t.zero}`], ['分支加法器', isBeq ? `PC+4 + 偏移×4 = ${pcHex(t.brTarget)}` : '（算了但不會被用）'], ['RegDst MUX', t.sig.RegDst === 'X' ? '不使用' : `選出目的暫存器 ${R(t.wreg)}`], ['EX/MEM', '存下分支目標、Zero、ALU 結果、要存的值、目的暫存器']])] },
    { o: { stage: 'MEM' }, now: isLw ? ['p_res2', 'p_mrd', 'p_res3', 'p_dest2'] : isSw ? ['p_res2', 'p_wd', 'p_res3', 'p_dest2'] : ['p_res3', 'p_dest2', ...(isBeq ? ['p_zero2', 'p_btgt', 'p_and'] : [])], comps: { dmem: isLw || isSw ? 'now' : 'on', memwb: 'now', ...(isBeq ? { and: 'now', pcsrc: 'now' } : {}) },
      vals: isLw ? { p_res2: `位址 ${t.addr}`, p_mrd: `Mem=${t.memData}` } : isSw ? { p_res2: `位址 ${t.addr}`, p_wd: `寫入 ${t.rd2}` } : isBeq ? { p_zero2: `Zero=${t.zero}`, p_btgt: `${pcHex(t.brTarget)}` } : { p_res3: `${t.aluRes}` },
      move: isLw ? [tok(P('p_res2'), String(t.addr), C.blue), tok(P('p_mrd'), String(t.memData), C.green, { delay: 0.5 })] : isSw ? [tok(P('p_res2'), String(t.addr), C.blue), tok(P('p_wd'), String(t.rd2), C.green)] : isBeq ? [tok(P('p_zero2'), `Zero=${t.zero}`, C.red), tok(P('p_btgt'), pcHex(t.brTarget), C.teal, { delay: 0.3, dur: 2 })] : [tok(P('p_res3'), String(t.aluRes), C.blue)],
      note: isLw ? `<b>MEM（存取記憶體）</b>：用 ALU 算出的位址 ${t.addr} 讀 Data memory，取得 <b>${t.memData}</b>，存進 <b>MEM/WB</b>。` : isSw ? `<b>MEM（存取記憶體）</b>：用位址 ${t.addr} 把 <b>${t.rd2}</b> 寫進 Data memory。sw 在這個階段完成它的主要工作。`
        : isBeq ? `<b>MEM</b>：beq 不讀寫 Data memory；在這個階段用 <b>Branch AND Zero</b> 決定要不要跳（本例 ${t.taken ? '成立，PC 改成 ' + pcHex(t.brTarget) : '不成立，PC 照常 +4'}）。<br>注意：分支結果要到第 4 個階段才知道，這就是 <b>Control Hazard</b> 的由來（4.6）。`
          : `<b>MEM</b>：${t.op} 不需要 Data memory，只是把 ALU 結果 <b>${t.aluRes}</b> 與目的暫存器編號原封不動往後傳，存進 <b>MEM/WB</b>。`,
      tables: [st('MEM 階段', [['Data memory', isLw ? `讀 Mem[${t.addr}] = ${t.memData}` : isSw ? `寫 Mem[${t.addr}] ← ${t.rd2}` : '不使用'], ['MEM/WB', isLw ? '存下讀出的資料與目的暫存器' : '存下 ALU 結果與目的暫存器']])] },
    { o: { stage: 'WB' }, now: t.regWrite ? [isLw ? 'p_m2w' : 'p_a2w', 'p_wb', 'p_wbreg'] : [], comps: t.regWrite ? { memtoreg: 'now', rf: 'now' } : {}, sel: { memtoreg: t.sig.MemtoReg === 'X' ? 'X' : +t.sig.MemtoReg },
      vals: t.regWrite ? { p_wb: `WB=${t.wbData}`, p_wbreg: `寫入 ${R(t.wreg)}` } : {},
      move: t.regWrite ? [tok(P(isLw ? 'p_m2w' : 'p_a2w', 'p_wb'), String(t.wbData), C.green)] : [],
      note: t.regWrite ? `<b>WB（寫回）</b>：MemtoReg MUX 選 ${isLw ? '記憶體資料' : 'ALU 結果'} = <b>${t.wbData}</b>，連同目的暫存器編號 ${R(t.wreg)} 一起<b>送回 Register File</b>，在 clock 邊緣寫入。<br>注意：寫回的值要「繞一大圈」回到最左邊的暫存器，所以編號也必須一路帶著走。` : `<b>WB（寫回）</b>：${isSw ? 'sw' : 'beq'} 沒有東西要寫回暫存器，這個階段什麼都不做（但這條指令仍然「佔著」第 5 個週期）。`,
      tables: [st('WB 階段', [['MemtoReg MUX', t.regWrite ? `選 ${isLw ? '記憶體資料' : 'ALU 結果'} = ${t.wbData}` : '輸出不使用'], ['Registers', t.regWrite ? `${R(t.wreg)} ← ${t.wbData}` : '不寫入']])] },
  ];
  return buildSteps(PL, defs, {});
}
