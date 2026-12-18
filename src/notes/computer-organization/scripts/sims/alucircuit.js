/* 4.4 ALU 電路：1 bit 切片，用動畫解釋 Ainvert / Bnegate / Operation 為什麼這樣設計 */
import { C, table } from '../engine.js';
import { draw, buildSteps, pathOf } from './draw.js';

const w = (pts, extra = {}) => ({ pts, ...extra });
const LAY = {
  W: 900, H: 430,
  comps: {
    a: { k: 'box', x: 20, y: 55, w: 56, h: 34, label: 'a' },
    b: { k: 'box', x: 20, y: 240, w: 56, h: 34, label: 'b' },
    nota: { k: 'box', x: 108, y: 116, w: 40, h: 32, label: 'NOT', size: 11 },
    notb: { k: 'box', x: 108, y: 301, w: 40, h: 32, label: 'NOT', size: 11 },
    ainv: { k: 'mux', x: 160, y: 52, w: 22, h: 100, ins: [72, 132], names: ['0', '1'], title: 'Ainvert' },
    bneg: { k: 'mux', x: 160, y: 222, w: 22, h: 100, ins: [257, 317], names: ['0', '1'], title: 'Bnegate' },
    and: { k: 'and', x: 340, y: 48, w: 56, h: 44 },
    or: { k: 'box', x: 340, y: 116, w: 56, h: 40, label: 'OR' },
    add: { k: 'box', x: 340, y: 196, w: 110, h: 104, label: '1-bit 加法器\n(Full Adder)', size: 12 },
    op: { k: 'mux', x: 560, y: 70, w: 34, h: 210, ins: [100, 145, 190, 235], names: ['00', '01', '10', '11'], title: 'Operation' },
    res: { k: 'box', x: 720, y: 158, w: 90, h: 36, label: 'Result' },
    k_ainv: { k: 'ctl', x: 100, y: 6, w: 150, h: 26, label: 'Ainvert（bit 3）' },
    k_bneg: { k: 'ctl', x: 100, y: 376, w: 150, h: 26, label: 'Bnegate（bit 2）' },
    k_op: { k: 'ctl', x: 470, y: 376, w: 190, h: 26, label: 'Operation（bits 1–0）' },
  },
  wires: {
    w_a0: w([[76, 72], [160, 72]], { arrow: false }),
    w_a1: w([[100, 72], [100, 132], [108, 132]]),
    w_a1b: w([[148, 132], [160, 132]]),
    w_b0: w([[76, 257], [160, 257]], { arrow: false }),
    w_b1: w([[100, 257], [100, 317], [108, 317]]),
    w_b1b: w([[148, 317], [160, 317]]),
    w_A_and: w([[182, 102], [250, 102], [250, 58], [340, 58]], { at: [215, 92] }),
    w_A_or: w([[250, 102], [250, 126], [340, 126]], { arrow: true }),
    w_A_add: w([[250, 126], [250, 218], [340, 218]]),
    w_B_and: w([[182, 272], [292, 272], [292, 82], [340, 82]], { at: [215, 262] }),
    w_B_or: w([[292, 146], [340, 146]]),
    w_B_add: w([[292, 272], [292, 280], [340, 280]]),
    w_and: w([[396, 70], [500, 70], [500, 100], [560, 100]], { at: [450, 60] }),
    w_or: w([[396, 136], [510, 136], [510, 145], [560, 145]], { at: [450, 128] }),
    w_sum: w([[450, 248], [520, 248], [520, 190], [560, 190]], { at: [490, 240] }),
    w_less: w([[520, 235], [560, 235]], { at: [538, 226] }),
    w_cout: w([[450, 282], [500, 282]], { at: [476, 296] }),
    w_res: w([[594, 175], [720, 175]], { at: [650, 165] }),
    c_ainv: w([[171, 32], [171, 52]], { kind: 'c' }),
    c_bneg: w([[171, 376], [171, 322]], { kind: 'c' }),
    c_cin: w([[171, 354], [395, 354], [395, 300]], { kind: 'c', at: [300, 346] }),
    c_op: w([[577, 376], [577, 280]], { kind: 'c' }),
  },
  dots: [[100, 72], [250, 102], [250, 126], [292, 272], [292, 146], [520, 248]],
};
const P = (...ids) => pathOf(LAY, ...ids);
const tok = (path, label, color = C.purple, extra = {}) => ({ path, label, color, ...extra });

const OPS = {
  and: { name: 'AND', bits: '0000', ai: 0, bn: 0, op: 0 },
  or: { name: 'OR', bits: '0001', ai: 0, bn: 0, op: 1 },
  add: { name: 'add', bits: '0010', ai: 0, bn: 0, op: 2 },
  sub: { name: 'subtract', bits: '0110', ai: 0, bn: 1, op: 2 },
  slt: { name: 'set-on-less-than', bits: '0111', ai: 0, bn: 1, op: 3 },
  nor: { name: 'NOR', bits: '1100', ai: 1, bn: 1, op: 0 },
};
const WHY = {
  and: '不需要任何翻轉（Ainvert=0、Bnegate=0），Operation=00 直接挑 AND 閘的輸出。',
  or: '不需要任何翻轉，Operation=01 挑 OR 閘的輸出。',
  add: '不翻轉、CarryIn=0，Operation=10 挑加法器的輸出。',
  sub: '<b>a − b = a + (−b) = a + (~b + 1)</b>。所以只要 <b>Bnegate=1</b>（B 取反）並讓 <b>CarryIn=1</b>（那個 +1），就能<b>重用同一個加法器</b>做減法，不必另外做一個減法電路。Bnegate 同時負責「取反」與「CarryIn=1」。',
  slt: '先做減法（Bnegate=1，同 subtract 的設定），<b>a − b 為負數 ⇒ a &lt; b</b>。減法結果的<b>最高位元（符號位元）</b>經由 <b>Less</b> 接到 Operation=11，所以 slt 的結果只有最低位 = 1 或 0。',
  nor: '<b>De Morgan：NOR(a, b) = (~a) AND (~b)</b>。所以讓兩個輸入都取反（Ainvert=1、Bnegate=1），再用 AND（Operation=00）即可，不需要另外做 NOR 閘。',
};
const truth = (cur) => table('ALU control 的 4 個 bit 怎麼來', ['運算', 'Ainvert', 'Bnegate', 'Operation', 'ALU control', '做法'], [
  ['AND', '0', '0', '00', '0000', '直接 AND'], ['OR', '0', '0', '01', '0001', '直接 OR'], ['add', '0', '0', '10', '0010', '加法器，CarryIn=0'],
  ['subtract', '0', '1', '10', '0110', 'B 取反 + CarryIn=1'], ['set-on-less-than', '0', '1', '11', '0111', '先減，看符號位元（Less）'], ['NOR', '1', '1', '00', '1100', '~a AND ~b'],
], [Object.keys(OPS).indexOf(cur)]);

const circuit = {
  w: 900, h: 430, minW: 860,
  controls: [
    { key: 'op', label: '運算', type: 'select', options: Object.entries(OPS).map(([k, v]) => [k, v.name]) },
    { key: 'a', label: 'a', type: 'select', options: [['0', '0'], ['1', '1']] },
    { key: 'b', label: 'b', type: 'select', options: [['0', '0'], ['1', '1']] },
  ],
  build({ op, a, b }) {
    const o = OPS[op], A = +a, B = +b;
    const A2 = A ^ o.ai, B2 = B ^ o.bn, cin = o.bn;
    const and = A2 & B2, or = A2 | B2, sum = A2 ^ B2 ^ cin, cout = (A2 & B2) | (cin & (A2 ^ B2));
    const less = A < B ? 1 : 0;
    const res = [and, or, sum, less][o.op];
    const base = { ctl: true };
    const defs = [
      { focus: undefined, comps: {}, now: [], o: base,
        note: `<b>為什麼 ALU control 是 4 個 bit？</b>先看 ALU 的一個 <b>bit 切片</b>（32-bit ALU 就是 32 個這樣的切片）：<ul><li><b>AND、OR、加法器</b>三個單元永遠<b>同時</b>在算</li><li><b>Operation（2 bits）</b>用一個 4 選 1 的 MUX，挑出要的那個結果</li><li><b>Ainvert、Bnegate</b>兩個 MUX 可以把輸入 a、b <b>先翻轉</b>，讓同一組電路多做出減法、slt、NOR</li></ul>這 4 個開關合起來就是 <b>ALU control</b>。選一個運算、a、b，按「下一步」看它怎麼走。`,
        tables: [truth(op)] },
      { now: ['w_a0', 'w_b0', 'w_a1', 'w_b1'], comps: { a: 'now', b: 'now' }, vals: { a: `a=${A}`, b: `b=${B}` }, o: base,
        move: [tok(P('w_a0'), String(A), C.blue), tok(P('w_b0'), String(B), C.blue)],
        note: `<b>① 輸入</b>：這個切片的兩個輸入 <b>a = ${A}</b>、<b>b = ${B}</b>。每個輸入各有兩條路：<b>直接過去</b>，或<b>經過 NOT 反相</b>。` },
      { now: ['c_ainv', 'w_a1b'], comps: { ainv: 'now', k_ainv: 'now' }, sel: { ainv: o.ai }, vals: { c_ainv: `Ainvert=${o.ai}`, w_A_and: `a'=${A2}` }, o: base,
        move: [tok(P('c_ainv'), `Ainvert=${o.ai}`), tok(P('w_A_and'), String(A2), C.green, { delay: 0.5 })],
        note: `<b>② Ainvert = ${o.ai}</b>：${o.ai ? `選<b>反相</b>的那一條，a' = ~a = <b>${A2}</b>。` : `選<b>直接</b>的那一條，a' = a = <b>${A2}</b>。`}${op === 'nor' ? '<br>NOR 需要把 a 反相。' : '<br>這個運算不需要翻轉 a，所以 Ainvert=0。'}` },
      { now: ['c_bneg', 'w_b1b', ...(o.bn ? ['c_cin'] : [])], comps: { bneg: 'now', k_bneg: 'now' }, sel: { bneg: o.bn }, vals: { c_bneg: `Bnegate=${o.bn}`, w_B_and: `b'=${B2}`, ...(o.bn ? { c_cin: 'CarryIn=1' } : {}) }, o: base,
        move: [tok(P('c_bneg'), `Bnegate=${o.bn}`), tok(P('w_B_and'), String(B2), C.green, { delay: 0.5 }), ...(o.bn ? [tok(P('c_cin'), 'CarryIn=1', C.purple, { delay: 0.7 })] : [])],
        note: `<b>③ Bnegate = ${o.bn}</b>：${o.bn ? `選<b>反相</b>，b' = ~b = <b>${B2}</b>；同一條控制線還接到加法器的 <b>CarryIn = 1</b>（取補數要「取反再 +1」）。` : `選<b>直接</b>，b' = b = <b>${B2}</b>，CarryIn = 0。`}` },
      { now: ['w_A_and', 'w_A_or', 'w_A_add', 'w_B_and', 'w_B_or', 'w_B_add', 'w_and', 'w_or', 'w_sum', 'w_less'], comps: { and: 'now', or: 'now', add: 'now' }, vals: { w_and: `AND=${and}`, w_or: `OR=${or}`, w_sum: `Sum=${sum}`, w_less: `Less=${less}`, w_cout: `Cout=${cout}` }, o: base,
        move: [tok(P('w_and'), String(and), C.blue), tok(P('w_or'), String(or), C.green, { delay: 0.1 }), tok(P('w_sum'), String(sum), C.teal, { delay: 0.2 })],
        note: `<b>④ 三個單元同時運算</b>（a'=${A2}、b'=${B2}、CarryIn=${cin}）：<ul><li>AND = <b>${and}</b></li><li>OR = <b>${or}</b></li><li>加法器 Sum = <b>${sum}</b>（Cout=${cout}）</li><li>Less = <b>${less}</b>（slt 用：由最高位元的減法結果符號送來）</li></ul>不管要什麼運算，它們都會算；最後只挑一個，所以<b>不需要「開關各單元」</b>。` },
      { now: ['c_op', ['w_and', 'w_or', 'w_sum', 'w_less'][o.op], 'w_res'], comps: { op: 'now', c_op: 'now', res: 'now' }, sel: { op: o.op }, vals: { c_op: `Operation=${('0' + o.op.toString(2)).slice(-2)}`, res: `Result=${res}` }, o: base,
        move: [tok(P('c_op'), `Operation=${('0' + o.op.toString(2)).slice(-2)}`), tok(P(['w_and', 'w_or', 'w_sum', 'w_less'][o.op], 'w_res'), String(res), C.amber, { delay: 0.5 })],
        note: `<b>⑤ Operation = ${('0' + o.op.toString(2)).slice(-2)}</b>：MUX 挑出<b>${['AND', 'OR', '加法器', 'Less'][o.op]}</b>的輸出 → <b>Result = ${res}</b>。` },
      { now: [], comps: { res: 'on' }, vals: { res: `Result=${res}` }, o: base,
        note: `<b>⑥ 為什麼 <code>${o.bits}</code> 能做 ${o.name}？</b>Ainvert=<b>${o.ai}</b>、Bnegate=<b>${o.bn}</b>、Operation=<b>${('0' + o.op.toString(2)).slice(-2)}</b>。<br>${WHY[op]}<br>換一個「運算」重新看一遍，對照下表的 4 個 bit。`,
        tables: [truth(op)] },
    ];
    return { steps: buildSteps(LAY, defs, base) };
  },
};
export default { 'alu-circuit': circuit };
