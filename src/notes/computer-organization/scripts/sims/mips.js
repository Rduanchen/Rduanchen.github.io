/* MIPS 子集合 (add sub and or slt lw sw beq) 的解析、編碼與單週期執行模型。
   不含任何繪圖：datapath / control / lab 的動畫都用這裡算出來的 trace。 */

export const NAMES = ['zero', 'at', 'v0', 'v1', 'a0', 'a1', 'a2', 'a3', 't0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 's0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 't8', 't9', 'k0', 'k1', 'gp', 'sp', 'fp', 'ra'];
export const hex = (n, w = 8) => '0x' + (n >>> 0).toString(16).toUpperCase().padStart(w, '0');
export const bin = (n, w) => (n >>> 0).toString(2).padStart(w, '0').slice(-w);
export const pcHex = (n) => '0x' + (n >>> 0).toString(16).toUpperCase().padStart(4, '0');

export const FUNCT = { add: 32, sub: 34, and: 36, or: 37, slt: 42 };
export const OPCODE = { R: 0, lw: 35, sw: 43, beq: 4 };

/* 主控制單元 (Fig 4.22)：X = don't care */
export const SIGNALS = {
  R:   { RegDst: '1', ALUSrc: '0', MemtoReg: '0', RegWrite: '1', MemRead: '0', MemWrite: '0', Branch: '0', ALUOp: '10' },
  lw:  { RegDst: '0', ALUSrc: '1', MemtoReg: '1', RegWrite: '1', MemRead: '1', MemWrite: '0', Branch: '0', ALUOp: '00' },
  sw:  { RegDst: 'X', ALUSrc: '1', MemtoReg: 'X', RegWrite: '0', MemRead: '0', MemWrite: '1', Branch: '0', ALUOp: '00' },
  beq: { RegDst: 'X', ALUSrc: '0', MemtoReg: 'X', RegWrite: '0', MemRead: '0', MemWrite: '0', Branch: '1', ALUOp: '01' },
};

export const ALU_NAME = { '0010': 'add', '0110': 'subtract', '0000': 'AND', '0001': 'OR', '0111': 'set-on-less-than' };
export const ALU_BITS = { add: '0010', sub: '0110', and: '0000', or: '0001', slt: '0111' };

/* ALU control：由 ALUOp (2 bit) 與 funct (6 bit) 決定 4-bit 的 ALU control */
export function aluControl(aluop, funct) {
  if (aluop === '00') return '0010';
  if (aluop === '01') return '0110';
  const f = funct & 0x0f;
  return { 0: '0010', 2: '0110', 4: '0000', 5: '0001', 10: '0111' }[f] ?? '0010';
}

export function regNum(tok) {
  const s = String(tok).trim().toLowerCase();
  let m = s.match(/^\$(\d+)$/);
  if (m) return +m[1] < 32 ? +m[1] : NaN;
  m = s.match(/^\$([a-z]\w*)$/);
  if (m) return NAMES.indexOf(m[1]) >= 0 ? NAMES.indexOf(m[1]) : NaN;
  return NaN;
}
const num = (s) => (/^-?(0x[0-9a-f]+|\d+)$/i.test(String(s).trim()) ? Number(String(s).trim()) : NaN);

/* 組合語言 → 指令欄位。失敗時回 { err } */
export function parse(asm) {
  const s = String(asm).trim().replace(/\s+/g, ' ');
  if (!s) return { err: '請輸入一行 MIPS 指令，例如 add $3, $1, $2' };
  const m = s.match(/^([a-z]+)\s+(.*)$/i);
  if (!m) return { err: '格式不對：要有指令名稱和運算元' };
  const op = m[1].toLowerCase();
  const args = m[2].split(',').map((x) => x.trim());
  const bad = (msg) => ({ err: msg });
  if (op in FUNCT) {
    if (args.length !== 3) return bad(`${op} 需要三個暫存器：${op} rd, rs, rt`);
    const [rd, rs, rt] = args.map(regNum);
    if ([rd, rs, rt].some(Number.isNaN)) return bad('暫存器寫法錯誤，請用 $0~$31 或 $t0 這類名稱');
    const word = ((0 << 26) | (rs << 21) | (rt << 16) | (rd << 11) | (0 << 6) | FUNCT[op]) >>> 0;
    return { kind: 'R', op, rs, rt, rd, imm: 0, funct: FUNCT[op], word, text: s };
  }
  if (op === 'lw' || op === 'sw') {
    if (args.length !== 2) return bad(`${op} 的格式是 ${op} rt, offset(rs)`);
    const rt = regNum(args[0]);
    const mm = args[1].match(/^(-?\w+)\s*\(\s*(\$\w+)\s*\)$/);
    if (!mm) return bad(`${op} 的位址要寫成 offset(rs)，例如 ${op} $2, 4($1)`);
    const imm = num(mm[1]), rs = regNum(mm[2]);
    if (Number.isNaN(rt) || Number.isNaN(rs)) return bad('暫存器寫法錯誤');
    if (Number.isNaN(imm) || imm < -32768 || imm > 32767) return bad('offset 必須是 16-bit 有號整數 (-32768 ~ 32767)');
    const word = ((OPCODE[op] << 26) | (rs << 21) | (rt << 16) | (imm & 0xffff)) >>> 0;
    return { kind: op, op, rs, rt, rd: 0, imm, funct: 0, word, text: s };
  }
  if (op === 'beq') {
    if (args.length !== 3) return bad('beq 的格式是 beq rs, rt, offset（offset 單位是「指令數」）');
    const rs = regNum(args[0]), rt = regNum(args[1]), imm = num(args[2]);
    if (Number.isNaN(rs) || Number.isNaN(rt)) return bad('暫存器寫法錯誤');
    if (Number.isNaN(imm) || imm < -32768 || imm > 32767) return bad('offset 必須是整數（以指令數為單位，例如 3 代表跳過 3 行）');
    const word = ((OPCODE.beq << 26) | (rs << 21) | (rt << 16) | (imm & 0xffff)) >>> 0;
    return { kind: 'beq', op, rs, rt, rd: 0, imm, funct: 0, word, text: s };
  }
  return bad(`不支援的指令「${op}」。這個模擬支援：add sub and or slt lw sw beq`);
}

/* 單週期執行：回傳所有元件輸入輸出的值 */
export function execute(inst, { regs, mem, pc }) {
  const t = { ...inst, pc, pc4: pc + 4, sig: SIGNALS[inst.kind] };
  const R = (n) => (n === 0 ? 0 : regs[n] | 0);
  t.rd1 = R(inst.rs);
  t.rd2 = R(inst.rt);
  t.shl = inst.imm * 4;
  t.brTarget = t.pc4 + t.shl;
  t.aluB = t.sig.ALUSrc === '1' ? inst.imm : t.rd2;
  t.aluBits = aluControl(t.sig.ALUOp, inst.funct);
  t.aluName = ALU_NAME[t.aluBits];
  const a = t.rd1, b = t.aluB;
  t.aluRes = { '0010': a + b, '0110': a - b, '0000': a & b, '0001': a | b, '0111': a < b ? 1 : 0 }[t.aluBits] | 0;
  t.zero = t.aluRes === 0 ? 1 : 0;
  t.wreg = t.sig.RegDst === '1' ? inst.rd : inst.rt;
  if (inst.kind === 'lw' || inst.kind === 'sw') {
    t.addr = t.aluRes;
    if (t.addr < 0 || t.addr % 4) t.err = `位址 ${t.addr} 不是 4 的倍數（lw/sw 以 word 為單位）`;
  }
  t.memData = inst.kind === 'lw' ? (mem[t.addr] ?? 0) : null;
  t.memWrite = inst.kind === 'sw' ? { addr: t.addr, val: t.rd2 } : null;
  t.wbData = inst.kind === 'lw' ? t.memData : t.aluRes;
  t.regWrite = t.sig.RegWrite === '1' && t.wreg !== 0;
  t.taken = t.sig.Branch === '1' && t.zero === 1;
  t.nextPc = t.taken ? t.brTarget : t.pc4;
  return t;
}

/* 預設的暫存器與記憶體（datapath 動畫用） */
export function demoState(kind, taken = true) {
  const regs = Array(32).fill(0);
  regs[9] = 20; regs[10] = 5; regs[8] = 0;
  if (kind === 'beq' && taken) regs[10] = 20;
  return { regs, mem: { 28: 99, 32: 7 }, pc: 0x1000 };
}
export const DEMO = {
  add: 'add $t0, $t1, $t2',
  lw: 'lw $t0, 8($t1)',
  sw: 'sw $t2, 12($t1)',
  beq: 'beq $t1, $t2, 3',
};
export function demoTrace(key, taken = true) {
  const inst = parse(DEMO[key]);
  const kind = inst.kind;
  return execute(inst, demoState(kind, taken));
}
