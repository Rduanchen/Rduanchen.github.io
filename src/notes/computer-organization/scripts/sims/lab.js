/* 4.4 模擬 Lab：自己設暫存器、輸入 MIPS 指令，看 Datapath / Control / ALU control */
import { mount, table } from '../engine.js';

const tableHtml = (t) => `<div class="tbl" style="width:100%"><table style="width:100%"><tr>${t.head.map((h) => `<th>${h}</th>`).join('')}</tr>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
import { SC, singleSteps } from './cpu.js';
import { draw } from './draw.js';
import { parse, execute, SIGNALS, bin, hex, pcHex, ALU_NAME } from './mips.js';

const DEFAULT_REGS = { 1: 10, 2: 20, 3: 20, 4: 4, 5: 8, 6: 0, 7: 0, 8: 0, 9: 7, 10: 3 };
const MEM_ADDRS = Array.from({ length: 12 }, (_, i) => i * 4);
const DEFAULT_MEM = Object.fromEntries(MEM_ADDRS.map((a, i) => [a, (i + 1) * 11]));
const PRESETS = ['add $3, $1, $2', 'sub $4, $2, $1', 'and $5, $1, $2', 'or $6, $1, $2', 'slt $7, $1, $2', 'lw $8, 4($4)', 'sw $2, 12($5)', 'beq $2, $3, 3', 'beq $1, $2, 3'];

const num = (v, d = 0) => { const n = Number(String(v).trim()); return Number.isFinite(n) ? n | 0 : d; };

export function mountLab(root) {
  const state = { regs: Array(32).fill(0), mem: { ...DEFAULT_MEM }, pc: 0x1000, trace: null, err: '' };
  Object.entries(DEFAULT_REGS).forEach(([k, v]) => (state.regs[k] = v));
  const prev = { regs: [...state.regs], mem: { ...state.mem } };

  root.innerHTML = `
    <div class="col">
      <div class="panel"><h4>暫存器（可直接修改）</h4><div class="regs"></div><p class="hint">$0 永遠是 0。只提供 $0～$10。</p></div>
      <div class="panel"><h4>Data memory（word，位址以 4 遞增）</h4><div class="mem"></div></div>
      <div class="panel"><h4>PC</h4><label class="regs"><input class="pc" value="0x1000"></label></div>
    </div>
    <div class="col">
      <div class="panel"><h4>輸入一行 MIPS 指令</h4>
        <input class="asm" spellcheck="false" autocomplete="off" value="add $3, $1, $2" aria-label="MIPS 指令">
        <div class="presets"></div>
        <p class="err" role="alert"></p>
        <div class="presets"><button class="primary run">▶ 執行</button><button class="commit" disabled>套用結果（寫回暫存器／記憶體／PC）</button><button class="reset">重設全部</button></div>
        <p class="hint">支援：add sub and or slt（<code>op rd, rs, rt</code>）、lw sw（<code>op rt, offset(rs)</code>）、beq（<code>beq rs, rt, 偏移指令數</code>）。可用 $1 或 $t1 兩種寫法。</p>
      </div>
      <div class="panel"><h4>機器碼</h4><div class="enc"></div></div>
      <div class="panel"><h4>Datapath 動畫</h4><div class="sim labsim"></div></div>
      <div class="panel"><h4>Control Unit 送出的訊號</h4><div class="sigs"></div></div>
      <div class="panel"><h4>ALU control</h4><div class="aluc"></div></div>
      <div class="panel"><h4>執行結果</h4><div class="result"></div></div>
    </div>`;
  const $ = (q) => root.querySelector(q);
  const asm = $('.asm'), err = $('.err'), commit = $('.commit');

  /* 左欄：暫存器與記憶體 */
  const regBox = $('.regs');
  regBox.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<label data-r="${i}"><span>$${i}</span><input value="${state.regs[i]}" ${i === 0 ? 'disabled' : ''} inputmode="numeric"></label>`).join('');
  const memBox = $('.mem');
  memBox.innerHTML = MEM_ADDRS.map((a) => `<label data-a="${a}">[${a}]<input value="${state.mem[a]}" inputmode="numeric"></label>`).join('');
  const pcIn = $('.pc');
  const readInputs = () => {
    regBox.querySelectorAll('label[data-r]').forEach((l) => { const i = +l.dataset.r; if (i) state.regs[i] = num(l.querySelector('input').value); });
    memBox.querySelectorAll('label[data-a]').forEach((l) => { state.mem[l.dataset.a] = num(l.querySelector('input').value); });
    state.pc = num(pcIn.value, 0x1000) >>> 0;
  };
  const writeInputs = () => {
    regBox.querySelectorAll('label[data-r]').forEach((l) => { const i = +l.dataset.r; const inp = l.querySelector('input'); inp.value = state.regs[i]; l.classList.toggle('chg', state.regs[i] !== prev.regs[i]); });
    memBox.querySelectorAll('label[data-a]').forEach((l) => { const a = +l.dataset.a; const inp = l.querySelector('input'); inp.value = state.mem[a] ?? 0; l.classList.toggle('chg', (state.mem[a] ?? 0) !== (prev.mem[a] ?? 0)); });
    pcIn.value = pcHex(state.pc);
  };

  $('.presets').innerHTML = PRESETS.map((p) => `<button type="button">${p}</button>`).join('');
  $('.presets').onclick = (e) => { if (e.target.tagName === 'BUTTON') { asm.value = e.target.textContent; run(); } };

  /* 動畫：用 engine 的 mount，build 從 state.trace 取資料 */
  const intro = () => ({ steps: [{ note: state.err ? `<b>無法執行</b>：${state.err}` : '在上方輸入一行 MIPS 指令，按「▶ 執行」。這裡會逐步顯示資料流過 Datapath。', extra: draw(SC, { ctl: true }) }] });
  const api = mount($('.labsim'), {
    w: 1000, h: 556, minW: 900,
    build() {
      const t = state.trace;
      if (!t) return intro();
      const steps = singleSteps(t, { ctl: true, names: false });
      return { steps: [{ note: `<b>起點</b>：<code>${t.text}</code>（機器碼 <code>${hex(t.word)}</code>），PC = <code>${pcHex(t.pc)}</code>。按「下一步」逐步看；右側與下方的表格會同時列出 Control 訊號與 ALU control。`, extra: draw(SC, { ctl: true }) }, ...steps] };
    },
  });

  function showPanels() {
    const t = state.trace;
    if (!t) {
      ['.enc', '.sigs', '.aluc', '.result'].forEach((q) => ($(q).innerHTML = '<p class="hint">尚未執行。</p>'));
      return;
    }
    const s = t.sig, k = t.kind;
    const f = bin(t.word, 32);
    $('.enc').innerHTML = `<div class="bits">${k === 'R'
      ? `<span class="op" style="--w:6"><b>${f.slice(0, 6)}</b><i>op</i></span><span class="rg" style="--w:5"><b>${f.slice(6, 11)}</b><i>rs=$${t.rs}</i></span><span class="rg" style="--w:5"><b>${f.slice(11, 16)}</b><i>rt=$${t.rt}</i></span><span class="rg" style="--w:5"><b>${f.slice(16, 21)}</b><i>rd=$${t.rd}</i></span><span style="--w:5"><b>${f.slice(21, 26)}</b><i>shamt</i></span><span class="op" style="--w:6"><b>${f.slice(26)}</b><i>funct</i></span>`
      : `<span class="op" style="--w:6"><b>${f.slice(0, 6)}</b><i>op</i></span><span class="rg" style="--w:5"><b>${f.slice(6, 11)}</b><i>rs=$${t.rs}</i></span><span class="rg" style="--w:5"><b>${f.slice(11, 16)}</b><i>rt=$${t.rt}</i></span><span class="im" style="--w:16"><b>${f.slice(16)}</b><i>immediate = ${t.imm}</i></span>`}</div><p class="hint">十六進位：<code>${hex(t.word)}</code>　PC=<code>${pcHex(t.pc)}</code>　PC+4=<code>${pcHex(t.pc4)}</code></p>`;
    const mux = (v, a, b) => (v === 'X' ? '不重要' : v === '1' ? b : a);
    $('.sigs').innerHTML = tableHtml(table('控制訊號（X = don\'t care）', ['訊號', '值', '這個值代表什麼'], [
      ['RegDst', s.RegDst, s.RegDst === 'X' ? '不寫暫存器' : `寫入 ${mux(s.RegDst, 'rt', 'rd')} = $${t.wreg}`],
      ['ALUSrc', s.ALUSrc, `ALU 第二個運算元 = ${mux(s.ALUSrc, 'R[rt]', 'immediate value')} = ${t.aluB}`],
      ['MemtoReg', s.MemtoReg, s.MemtoReg === 'X' ? '不寫回' : `寫回 ${mux(s.MemtoReg, 'ALU 結果', '記憶體資料')} = ${t.wbData}`],
      ['RegWrite', s.RegWrite, s.RegWrite === '1' ? `$${t.wreg} ← ${t.wbData}${t.wreg === 0 ? '（但 $0 不能被改）' : ''}` : '不寫暫存器'],
      ['MemRead', s.MemRead, s.MemRead === '1' ? `讀 Mem[${t.addr}] = ${t.memData}` : '不讀記憶體'],
      ['MemWrite', s.MemWrite, s.MemWrite === '1' ? `寫 Mem[${t.addr}] ← ${t.rd2}` : '不寫記憶體'],
      ['Branch', s.Branch, s.Branch === '1' ? `Zero=${t.zero} → PCSrc=${t.taken ? 1 : 0}（${t.taken ? '跳到 ' + pcHex(t.brTarget) : '不跳'}）` : '不是分支'],
      ['ALUOp', s.ALUOp, { '00': '加（lw/sw）', '01': '減（beq）', '10': '看 funct（R-type）' }[s.ALUOp]],
    ]));
    const [ai, bn, o1, o0] = t.aluBits.split('');
    $('.aluc').innerHTML = `<div class="bits"><span class="op" style="--w:1"><b>${s.ALUOp}</b><i>ALUOp</i></span><span style="--w:2"><b>${k === 'R' ? bin(t.funct, 6) : 'XXXXXX'}</b><i>funct</i></span><span class="im" style="--w:1"><b>${t.aluBits}</b><i>ALU control</i></span><span class="rg" style="--w:2"><b>${ALU_NAME[t.aluBits]}</b><i>ALU 運算</i></span></div>
      <p class="hint">ALU control = Ainvert <code>${ai}</code>｜Bnegate <code>${bn}</code>｜Operation <code>${o1}${o0}</code>。A=${t.rd1}、B=${t.aluB} → Result = <b>${t.aluRes}</b>，Zero = ${t.zero}。</p>`;
    const lines = [`<b>ALU 結果</b>：${t.aluRes}（Zero=${t.zero}）`];
    if (t.regWrite) lines.push(`<b>暫存器</b>：$${t.wreg} 由 ${state.regs[t.wreg]} → <b>${t.wbData}</b>`);
    else if (s.RegWrite === '1') lines.push('<b>暫存器</b>：目的暫存器是 $0，寫入無效（$0 永遠為 0）');
    else lines.push('<b>暫存器</b>：沒有被修改');
    if (t.memWrite) lines.push(`<b>記憶體</b>：Mem[${t.memWrite.addr}] 由 ${state.mem[t.memWrite.addr] ?? 0} → <b>${t.memWrite.val}</b>`);
    lines.push(`<b>下一個 PC</b>：${pcHex(t.nextPc)}${k === 'beq' ? (t.taken ? '（分支成立）' : '（分支不成立）') : ''}`);
    $('.result').innerHTML = `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>`;
  }

  function run() {
    readInputs();
    err.textContent = '';
    asm.classList.remove('bad');
    state.trace = null;
    commit.disabled = true;
    const inst = parse(asm.value);
    let msg = inst.err || '';
    if (!msg && [inst.rs, inst.rt, inst.kind === 'R' ? inst.rd : 0].some((n) => n > 10)) msg = '這個模擬只提供 $0～$10，請改用這個範圍的暫存器。';
    if (!msg) {
      const t = execute(inst, { regs: state.regs, mem: state.mem, pc: state.pc });
      if (t.err) msg = t.err;
      else state.trace = t;
    }
    state.err = msg;
    if (msg) { err.textContent = msg; asm.classList.add('bad'); } else commit.disabled = false;
    showPanels();
    api.rebuild();
  }

  $('.run').onclick = run;
  asm.onkeydown = (e) => { if (e.key === 'Enter') run(); };
  commit.onclick = () => {
    const t = state.trace;
    if (!t) return;
    prev.regs = [...state.regs]; prev.mem = { ...state.mem };
    if (t.regWrite) state.regs[t.wreg] = t.wbData;
    if (t.memWrite) state.mem[t.memWrite.addr] = t.memWrite.val;
    state.pc = t.nextPc;
    writeInputs();
    commit.disabled = true;
    err.textContent = `已套用：PC 變成 ${pcHex(state.pc)}。綠色框是剛被改變的值，可以接著輸入下一行指令。`;
  };
  $('.reset').onclick = () => {
    Object.assign(state, { regs: Array(32).fill(0), mem: { ...DEFAULT_MEM }, pc: 0x1000, trace: null, err: '' });
    Object.entries(DEFAULT_REGS).forEach(([k, v]) => (state.regs[k] = v));
    prev.regs = [...state.regs]; prev.mem = { ...state.mem };
    writeInputs(); err.textContent = ''; commit.disabled = true; showPanels(); api.rebuild();
  };
  writeInputs();
  showPanels();
  run();
}
