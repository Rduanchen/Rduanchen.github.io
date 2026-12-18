/* 4.5 管線概論：單週期 / 多週期 / 管線、五個階段、效能 */
import { C, T, table } from '../engine.js';
import { PL, pipeStageSteps } from './pipe.js';
import { draw, badge } from './draw.js';
import { STAGE } from './timeline.js';
import { demoTrace } from './mips.js';

const D = { IF: 200, ID: 100, EX: 200, MEM: 200, WB: 100 };
const USES = { lw: ['IF', 'ID', 'EX', 'MEM', 'WB'], sw: ['IF', 'ID', 'EX', 'MEM'], add: ['IF', 'ID', 'EX', 'WB'] };
const NAMES = ['lw $t0, 8($t1)', 'sw $t2, 12($t1)', 'add $t3, $t1, $t2'];
const KEYS = ['lw', 'sw', 'add'];
const X0 = 176, KX = 0.3;
const rect = (x, y, w, h, fill, label, o = {}) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" style="fill:${fill};opacity:${o.op ?? 0.88};${o.stroke ? `stroke:${o.stroke};stroke-width:2.4;` : ''}${o.dash ? 'stroke-dasharray:4 3;stroke:var(--ink2);stroke-width:1.2;fill:none;' : ''}"/>${label ? T(x + w / 2, y + h / 2 + 4, label, { size: o.size || 11, bold: true, color: o.dash ? 'var(--ink2)' : '#fff' }) : ''}</g>`;
const label = (y, text, on) => `<text x="${X0 - 10}" y="${y + 21}" text-anchor="end" class="t" style="font-size:12.5px;font-weight:700;font-family:var(--mono);${on ? `fill:${C.amber}` : ''}">${text}</text>`;

/* 時脈波形：clk 週期 (ps)，畫到 total ps */
function clock(y, period, total, k = KX, x0 = X0) {
  let d = `M${x0},${y + 14}`;
  for (let t = 0; t < total; t += period) { const x = x0 + t * k; d += ` L${x},${y + 14} L${x},${y} L${x + period * k / 2},${y} L${x + period * k / 2},${y + 14}`; }
  d += ` L${x0 + total * k},${y + 14}`;
  let s = `<path d="${d}" fill="none" style="stroke:var(--ink2);stroke-width:1.5"/>` + T(x0 - 10, y + 12, 'Clock', { anchor: 'end', size: 12, bold: true });
  for (let t = 0, n = 1; t < total; t += period, n++) s += T(x0 + (t + period / 2) * k, y - 5, `CC${n}`, { size: 10, cls: 'sub' });
  return s;
}

function singleView(upto, k = KX) {
  const Tc = 800; let s = clock(8, Tc, Tc * 3, k);
  KEYS.forEach((key, i) => {
    const y = 48 + i * 52, x = X0 + i * Tc * k;
    s += label(y, NAMES[i], upto === i + 1);
    if (i >= upto) return;
    let t = 0;
    for (const st of USES[key]) { s += rect(x + t * k, y, D[st] * k - 1, 38, STAGE[st], st, { stroke: upto === i + 1 ? C.amber : '' }); t += D[st]; }
    if (t < Tc) s += rect(x + t * k, y, (Tc - t) * k - 1, 38, '', `浪費 ${Tc - t}ps`, { dash: true });
  });
  return s;
}
function multiView(upto, k = KX) {
  const P = 200; let s = clock(8, P, P * 13, k);
  let cyc = 0;
  KEYS.forEach((key, i) => {
    const y = 48 + i * 52;
    s += label(y, NAMES[i], upto === i + 1);
    USES[key].forEach((st, j) => {
      if (i < upto) {
        const x = X0 + (cyc + j) * P * k;
        s += rect(x, y, D[st] * k - 1, 38, STAGE[st], st, { stroke: upto === i + 1 ? C.amber : '' });
        if (D[st] < P) s += rect(x + D[st] * k, y, (P - D[st]) * k - 1, 38, '', '', { dash: true });
      }
    });
    cyc += USES[key].length;
  });
  return s;
}
function pipeView(cc, k = KX) {
  const P = 200; let s = clock(8, P, P * 7, k);
  KEYS.forEach((key, i) => {
    const y = 48 + i * 52;
    s += label(y, NAMES[i], false);
    ['IF', 'ID', 'EX', 'MEM', 'WB'].forEach((st, j) => {
      const c = i + j + 1;
      if (c > cc) return;
      const x = X0 + (c - 1) * P * k;
      const used = USES[key].includes(st);
      s += rect(x, y, D[st] * k - 1, 38, STAGE[st], st, { op: used ? 0.9 : 0.25, stroke: c === cc ? C.amber : '' });
      if (D[st] < P) s += rect(x + D[st] * k, y, (P - D[st]) * k - 1, 38, '', '', { dash: true });
    });
  });
  if (cc > 0) s += `<rect x="${X0 + (cc - 1) * P * k - 2}" y="2" width="${P * k + 4}" height="196" rx="6" style="fill:${C.amber};opacity:.12"/>`;
  return s;
}

/* 1. 單週期 / 多週期 / 管線 */
const modes = {
  w: 1000, h: 204, minW: 860,
  controls: [{ key: 'mode', label: '實作方式', type: 'select', options: [['single', '單週期'], ['multi', '多週期'], ['pipe', '管線 (Pipeline)']] }],
  build({ mode }) {
    const cmp = table('三種做法比較（3 條指令）', ['做法', '時脈週期', '總共幾個週期', '總時間'], [['單週期', '800 ps（由 lw 決定）', '3', '2400 ps'], ['多週期', '200 ps（最慢的階段）', '5 + 4 + 4 = 13', '2600 ps'], ['管線', '200 ps（最慢的階段）', '5 + (3 − 1) = 7', '1400 ps']], [['single', 'multi', 'pipe'].indexOf(mode)]);
    const stagesTbl = table('各階段所需時間', ['IF', 'ID', 'EX', 'MEM', 'WB'], [['200 ps', '100 ps', '200 ps', '200 ps', '100 ps']]);
    if (mode === 'single') {
      return { h: 204, steps: [
        { extra: singleView(0), note: '<b>單週期</b>：一個 clock 週期做完<b>一整條</b>指令。週期必須夠長，才能讓「最慢的指令（lw，800 ps）」做完，所以時脈週期 = <b>800 ps</b>。', tables: [stagesTbl] },
        ...KEYS.map((key, i) => ({ extra: singleView(i + 1), note: `<b>${NAMES[i]}</b>：實際只需要 ${USES[key].reduce((a, s) => a + D[s], 0)} ps，但仍佔用整個 800 ps 的週期${key === 'lw' ? '（它就是最慢的那條）' : '，剩下的時間<b>浪費</b>掉'}。下一條指令必須等這個週期結束。`, tables: [stagesTbl] })),
        { extra: singleView(3), note: '<b>結果</b>：3 條指令 = 3 個週期 = <b>2400 ps</b>。CPI = 1，但週期太長；越簡單的指令浪費越多。', tables: [cmp] },
      ] };
    }
    if (mode === 'multi') {
      return { h: 204, steps: [
        { extra: multiView(0), note: '<b>多週期</b>：把一條指令切成幾個步驟，<b>每個步驟一個 clock</b>。週期 = 最慢的步驟 = <b>200 ps</b>。簡單的指令用的週期數比較少（lw 5 個、sw 4 個、R-type 4 個）。但<b>同一時間仍只有一條指令</b>在執行。', tables: [stagesTbl] },
        ...KEYS.map((key, i) => ({ extra: multiView(i + 1), note: `<b>${NAMES[i]}</b>：用了 <b>${USES[key].length} 個週期</b>（${USES[key].join(' → ')}）。ID、WB 只需要 100 ps，但仍佔一個 200 ps 的週期，虛線處就是浪費。`, tables: [stagesTbl] })),
        { extra: multiView(3), note: '<b>結果</b>：5 + 4 + 4 = 13 個週期 × 200 ps = <b>2600 ps</b>。在這組數字下甚至比單週期慢，因為各階段時間不平均。多週期省的是硬體（可重複使用同一個 ALU），不是時間。', tables: [cmp] },
      ] };
    }
    return { h: 204, steps: [
      { extra: pipeView(0), note: '<b>管線</b>：像洗衣店的流水線 —— 每個階段（IF、ID、EX、MEM、WB）各自有硬體，<b>上一條指令離開 IF，下一條就立刻進來</b>。週期 = 最慢階段 = 200 ps。', tables: [stagesTbl] },
      ...[1, 2, 3, 4, 5, 6, 7].map((cc) => ({
        extra: pipeView(cc),
        note: cc < 3 ? `<b>CC${cc}</b>：${cc === 1 ? 'lw 進入 IF。' : cc === 2 ? 'lw 進入 ID，<b>sw 同時進入 IF</b>。' : ''}` : cc <= 5 ? `<b>CC${cc}</b>：<b>${cc === 3 ? '三' : cc === 4 ? '四' : '五'}條指令同時在管線裡</b>，各自在不同的階段。${cc === 5 ? '這是「管線滿載」，每個階段都有人在工作。' : ''}`
          : cc === 6 ? '<b>CC6</b>：lw 已經完成，sw 在 WB、add 在 MEM。' : '<b>CC7</b>：最後一條 add 在 WB。全部完成。',
        tables: cc === 7 ? [cmp] : [],
      })),
    ] };
  },
};

/* 2. 五個階段（用 add / lw / sw / beq） */
const stages = {
  w: 1120, h: 656, minW: 1000,
  controls: [{ key: 'ins', label: '指令', type: 'select', options: [['add', 'add'], ['lw', 'lw'], ['sw', 'sw'], ['beq', 'beq']] }],
  build({ ins }) {
    const t = demoTrace(ins, true);
    const steps = pipeStageSteps(t);
    const intro = { extra: draw(PL, {}), note: `<b>管線把一條指令切成 5 個階段</b>：IF → ID → EX → MEM → WB。圖中不同顏色的底就是五個階段，階段之間的直條是<b>管線暫存器</b>（IF/ID、ID/EX、EX/MEM、MEM/WB，下一頁詳細講）。<br>按「下一步」看 <code>${t.text}</code> 在每個階段做什麼。`,
      tables: [table('五個階段', ['階段', '名稱', '做什麼'], [['IF', 'Instruction Fetch', '依 PC 從指令記憶體取指令'], ['ID', 'Instruction Decode', '解碼、讀暫存器、符號擴充'], ['EX', 'Execute', 'ALU 運算或計算位址'], ['MEM', 'Memory access', '讀／寫資料記憶體'], ['WB', 'Write Back', '把結果寫回暫存器']])] };
    return { steps: [intro, ...steps] };
  },
};

/* 3. 效能 */
const T1 = { single: 800, pipe: 200 };
const perf = {
  w: 1000, h: 250, minW: 860,
  controls: [{ key: 'n', label: '指令數 n', type: 'range', min: 1, max: 30, value: 10, jump: 'keep' }],
  build({ n }) {
    n = +n;
    const stage = table('各種指令需要的時間（ps）', ['指令', 'IF', '暫存器讀', 'ALU', '記憶體', '暫存器寫', '總時間'], [
      ['lw', 200, 100, 200, 200, 100, '<b>800</b>'], ['sw', 200, 100, 200, 200, '—', 700], ['R-format', 200, 100, 200, '—', 100, 600], ['beq', 200, 100, 200, '—', '—', 500]], [0]);
    const timeline = (cnt) => {
      const total = Math.max(cnt * 800, (cnt + 4) * 200);
      const k = 700 / total;
      let s = T(14, 22, '單週期', { anchor: 'start', bold: true, size: 13 }) + T(14, 122, '管線', { anchor: 'start', bold: true, size: 13 });
      for (let i = 0; i < cnt; i++) {
        s += rect(X0 + i * 800 * k, 30, 800 * k - 2, 32, C.gray, `I${i + 1}`, { op: 0.7 });
      }
      for (let i = 0; i < cnt; i++) for (let j = 0; j < 5; j++) s += rect(X0 + (i + j) * 200 * k, 112 + i * 20, 200 * k - 2, 17, Object.values(STAGE)[j], i < 2 ? ['IF', 'ID', 'EX', 'MEM', 'WB'][j] : '', { size: 9 });
      const eS = X0 + cnt * 800 * k, eP = X0 + (cnt + 4) * 200 * k;
      s += `<line x1="${eS}" y1="24" x2="${eS}" y2="68" style="stroke:${C.red};stroke-width:2"/>` + badge(eS, 80, `${cnt * 800} ps`, C.red);
      s += `<line x1="${eP}" y1="108" x2="${eP}" y2="${112 + cnt * 20 + 6}" style="stroke:${C.green};stroke-width:2"/>` + badge(eP, 112 + cnt * 20 + 20, `${(cnt + 4) * 200} ps`, C.green);
      return { svg: s, h: 112 + cnt * 20 + 44 };
    };
    const t1 = timeline(1), t3 = timeline(3);
    const bars = (cnt) => {
      const a = cnt * 800, b = (cnt + 4) * 200, m = Math.max(a, b);
      const k = 640 / m;
      return T(14, 34, '單週期', { anchor: 'start', bold: true }) + rect(X0, 16, a * k, 28, C.red, `${cnt} × 800 = ${a} ps`, { size: 12 })
        + T(14, 84, '管線', { anchor: 'start', bold: true }) + rect(X0, 66, b * k, 28, C.green, `(${cnt} + 4) × 200 = ${b} ps`, { size: 12 })
        + T(X0, 128, `加速比 = ${a} ÷ ${b} = ${(a / b).toFixed(2)} 倍`, { anchor: 'start', size: 15, bold: true, color: a / b > 1 ? C.green : C.red });
    };
    const spd = [1, 2, 3, 5, 10, 100, 1000, 1000000].map((m) => [m.toLocaleString(), `${(m * 800).toLocaleString()} ps`, `${((m + 4) * 200).toLocaleString()} ps`, ((m * 800) / ((m + 4) * 200)).toFixed(2)]);
    return { h: 250, steps: [
      { extra: '', h: 100, note: '<b>先量每個指令需要多久</b>。單週期的 clock 要照最慢的指令（lw = 800 ps）；管線的 clock 只要照最慢的<b>階段</b>（200 ps）。', tables: [stage, table('兩種設計的時脈週期', ['設計', '週期怎麼決定', '週期'], [['單週期', '最慢「指令」= lw', '800 ps'], ['管線', '最慢「階段」', '200 ps']])] },
      { extra: t1.svg, h: t1.h + 8, note: '<b>只執行 1 條指令時，管線反而比較慢！</b><br>單週期：<b>800 ps</b>。管線：5 個階段 × 每階段 <b>200 ps</b> = <b>1000 ps</b>。<br>原因：① 管線的每個階段都要照<b>最慢階段（200 ps）</b>對齊，ID、WB 明明只要 100 ps 也得等；② 實際上還要加上管線暫存器的延遲（這裡沒算）。<b>管線並不縮短單一指令的延遲 (latency)，它提升的是整體吞吐量 (throughput)。</b>', tables: [table('執行 1 條指令', ['設計', '算式', '時間'], [['單週期', '1 × 800', '800 ps'], ['管線', '5 × 200', '1000 ps（較慢）']], [1])] },
      { extra: t3.svg, h: t3.h + 8, note: '<b>3 條指令：管線開始贏了</b>。單週期：3 × 800 = <b>2400 ps</b>。管線：第一條要 5 個週期，之後每個週期完成一條 → (3 + 4) × 200 = <b>1400 ps</b>。加速比 ≈ <b>1.7 倍</b>。', tables: [table('執行 3 條指令', ['設計', '算式', '時間'], [['單週期', '3 × 800', '2400 ps'], ['管線', '(3 + 4) × 200', '1400 ps']], [1])] },
      { extra: bars(n), h: 150, note: `<b>n 條指令</b>（n = ${n}，可以調整上面的滑桿）：<br>單週期 = <b>n × 800</b>；管線 = <b>(n + 4) × 200</b>（填滿管線的 4 個週期，加上每條一個週期）。n 越大，那多出來的 4 個週期就越不重要。加速比 = ${n * 800} ÷ ${(n + 4) * 200} = <b>${((n * 800) / ((n + 4) * 200)).toFixed(2)}</b>。`, tables: [table('加速比隨指令數增加', ['指令數 n', '單週期', '管線', '加速比'], spd, [])] },
      { extra: '', h: 100, note: '<b>為什麼加速比是 4 而不是 5？</b>理想上，k 個階段的管線最多加速 k 倍，前提是<b>每個階段一樣長</b>。這裡階段是 200/100/200/200/100（不平衡），管線週期被最慢的 200 ps 綁住，所以極限是 800 ÷ 200 = <b>4 倍</b>；若五個階段都剛好 160 ps，才會是 800 ÷ 160 = 5 倍。', tables: [table('管線效能的三個重點', ['重點', '說明'], [['週期', '＝ 最慢階段的時間'], ['最大加速比', '≈ 階段數（階段平衡時）'], ['單一指令延遲', '不會變短，反而可能變長'], ['整體吞吐量', '每個週期完成一條指令，CPI 理想上 = 1']])] },
    ] };
  },
};

export default { 'pl-modes': modes, 'pl-stages': stages, 'pl-perf': perf };
