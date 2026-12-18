/* pipeline 時序圖（Multi-clock-cycle pipeline diagram）：排程計算 + 繪圖 */
import { C, T } from '../engine.js';
import { badge, textW } from './draw.js';

export const STAGE = { IF: '#2f6fed', ID: '#8b5cf6', EX: '#1d9a6c', MEM: '#c98a0a', WB: '#d0478f' };
export const ORDER = ['IF', 'ID', 'EX', 'MEM', 'WB'];

/*
 * 排程：instrs = [{ label, skip:[stage...] }]
 * opts.stall = { i: n }  指令 i 在 ID 多停 n 個週期（後一個指令因此卡在 IF）
 * opts.stallAt = { i: { ID: n, ... } }  指令 i 在指定階段多停幾個週期
 * opts.cut = { i: 'ID' }  指令 i 做到該階段就被沖掉 (flush)
 * opts.delay = { i: n }  指令 i 晚 n 個週期才開始（單週期/多週期對照用）
 * 回傳 rows：[{ label, cells:[{ s, c, kind }] , start:{IF:c,...}, last:{...} }]
 */
export function schedule(instrs, opts = {}) {
  const stallAt = { ...(opts.stallAt || {}) };
  for (const [i, n] of Object.entries(opts.stall || {})) stallAt[i] = { ...(stallAt[i] || {}), ID: n };
  const rows = [];
  instrs.forEach((ins, i) => {
    const cut = opts.cut?.[i];
    const stages = ORDER.slice(0, cut ? ORDER.indexOf(cut) + 1 : 5);
    const dur = (s) => 1 + (stallAt[i]?.[s] || 0);
    const start = {}, leave = {};
    stages.forEach((s, k) => {
      const earliest = k === 0 ? (opts.delay?.[i] || 0) + 1 : start[stages[k - 1]] + dur(stages[k - 1]);
      const prevLeave = i > 0 ? rows[i - 1].leave[s] ?? 0 : 0;
      start[s] = Math.max(earliest, prevLeave);
    });
    stages.forEach((s, k) => { leave[s] = k < stages.length - 1 ? start[stages[k + 1]] : start[s] + dur(s); });
    const row = { label: ins.label, sub: ins.sub, cells: [], start, leave, last: {} };
    stages.forEach((s) => {
      for (let c = start[s]; c < leave[s]; c++) row.cells.push({ s, c, kind: c > start[s] ? 'stall' : ins.skip?.includes(s) ? 'idle' : cut && s === cut ? 'flush' : 'ok' });
      row.last[s] = leave[s] - 1;
    });
    rows.push(row);
  });
  return rows;
}

/*
 * 畫時序圖。
 * rows：schedule 的結果；now：目前高亮的週期；show：只畫到第幾個週期（動畫逐週期顯示）
 * arrows：[{ from:[row, stage], to:[row, stage], color, label, dx, dy }]
 * marks：[{ row, c, text, color }] 在格子上標小字（例如 forward 來源）
 */
export function gantt(rows, { cols = 9, now = null, show = Infinity, arrows = [], marks = [], cw = 78, rh = 40, x0 = 196, y0 = 44, labelW = 190, title = '', hl = [] } = {}) {
  const H = y0 + rows.length * rh + 26;
  let s = '';
  for (let c = 1; c <= cols; c++) {
    const x = x0 + (c - 1) * cw;
    if (now === c) s += `<rect x="${x}" y="${y0 - 26}" width="${cw}" height="${rows.length * rh + 32}" rx="6" style="fill:${C.amber};opacity:.16"/>`;
    s += T(x + cw / 2, y0 - 10, `CC ${c}`, { size: 12, bold: true, color: now === c ? C.amber : 'var(--ink2)' });
    s += `<line x1="${x}" y1="${y0 - 2}" x2="${x}" y2="${H - 22}" style="stroke:var(--rule);stroke-width:1"/>`;
  }
  rows.forEach((r, i) => {
    const y = y0 + i * rh;
    const on = hl.includes(i);
    s += `<text x="${x0 - 12}" y="${y + rh / 2 + 4}" text-anchor="end" class="t" style="font-size:12.5px;font-weight:700;font-family:var(--mono);${on ? `fill:${C.amber}` : ''}">${r.label}</text>`;
    for (const cell of r.cells) {
      if (cell.c > show) continue;
      const x = x0 + (cell.c - 1) * cw + 3;
      const col = STAGE[cell.s];
      const w = cw - 6, h = rh - 8;
      let sty = `fill:${col};opacity:${cell.c === now ? 1 : 0.85}`;
      let label = cell.s;
      if (cell.kind === 'stall') { sty = `fill:${C.gray};opacity:.55`; label = `${cell.s} (stall)`; }
      if (cell.kind === 'idle') sty = `fill:${col};opacity:.28`;
      if (cell.kind === 'flush') { sty = `fill:${C.red};opacity:.55`; label = `${cell.s} ✕`; }
      if (cell.kind === 'bubble') { sty = `fill:none;stroke:${C.gray};stroke-width:1.5;stroke-dasharray:4 3`; label = 'bubble'; }
      s += `<rect x="${x}" y="${y + 4}" width="${w}" height="${h}" rx="6" style="${sty}"/>`;
      s += `<text x="${x + w / 2}" y="${y + 4 + h / 2 + 4}" text-anchor="middle" class="t" style="font-size:${label.length > 5 ? 10 : 12}px;font-weight:700;fill:${cell.kind === 'bubble' ? 'var(--ink2)' : '#fff'}">${label}</text>`;
    }
  });
  const pos = (ri, st, end = false) => {
    const r = rows[ri];
    const c = end ? r.last[st] : r.start[st];
    return [x0 + (c - 1) * cw + (end ? cw - 3 : 3), y0 + ri * rh + 4 + (rh - 8) / 2];
  };
  for (const a of arrows) {
    if ((rows[a.from[0]].last[a.from[1]] ?? 99) > show || (rows[a.to[0]].start[a.to[1]] ?? 99) > show) continue;
    const [x1, y1] = pos(a.from[0], a.from[1], true);
    const [x2, y2] = pos(a.to[0], a.to[1], false);
    const ex = x2 + (a.dx ?? 14), ey = y2 + (y2 > y1 ? -(rh - 8) / 2 : (rh - 8) / 2);
    const sx = x1 - 12, sy = y1 + (y2 > y1 ? (rh - 8) / 2 : -(rh - 8) / 2);
    const ang = Math.atan2(ey - sy, ex - sx);
    const col = a.color || C.red;
    s += `<path d="M${sx},${sy} C${sx},${(sy + ey) / 2} ${ex},${(sy + ey) / 2} ${ex},${ey}" fill="none" style="stroke:${col};stroke-width:2.4"/>`;
    s += `<polygon points="${ex},${ey} ${ex - 5},${ey + (y2 > y1 ? -9 : 9)} ${ex + 5},${ey + (y2 > y1 ? -9 : 9)}" style="fill:${col}"/>`;
    if (a.label) s += badge((sx + ex) / 2 + (a.lx ?? 0), (sy + ey) / 2, a.label, col, 10.5);
  }
  for (const m of marks) {
    if (m.c > show) continue;
    s += badge(x0 + (m.c - 1) * cw + cw / 2, y0 + m.row * rh + rh - 1, m.text, m.color || C.gray, 10);
  }
  if (title) s += T(14, H - 6, title, { anchor: 'start', cls: 'sub' });
  return { svg: s, h: H };
}
