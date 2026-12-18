/* 共用繪圖：元件 / 導線 / 數值標籤，以及「逐步累積亮起」的步驟產生器。
   layout = { W, H, comps:{id:{k,x,y,w,h,label,...}}, wires:{id:{pts,kind,at,...}}, dots:[[x,y]], decor(o) } */
import { C, T } from '../engine.js';

export const textW = (s, size = 11) => [...String(s)].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? size * 1.05 : size * 0.58), 0);
const LIT = 'var(--data)', NOW = C.amber, CTL = 'var(--ctrl)', BASE = 'var(--line)';

export const badge = (x, y, s, color = BASE, size = 11) => {
  const w = textW(s, size) + 10;
  return `<g><rect x="${x - w / 2}" y="${y - 9}" width="${w}" height="17" rx="4" style="fill:var(--card);stroke:${color};stroke-width:1.3"/>${T(x, y + 4, s, { size, bold: true })}</g>`;
};

function arrowHead(p, q, color) {
  const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const f = (d) => `${q[0] - 8 * Math.cos(a + d)},${q[1] - 8 * Math.sin(a + d)}`;
  return `<polygon points="${q[0]},${q[1]} ${f(0.42)} ${f(-0.42)}" style="fill:${color}"/>`;
}

/* 導線上標籤的預設位置：最長那一段的中點，往上挪一點 */
function anchor(w) {
  let best = 0, at = w.pts[0];
  for (let i = 1; i < w.pts.length; i++) {
    const [a, b] = [w.pts[i - 1], w.pts[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) { best = len; at = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (a[1] === b[1] ? -11 : 0)]; }
  }
  return at;
}

const ports = (c, o) => (c.ports || []).map(([side, y, s]) => {
  if (side === 'l') return T(c.x + 5, y + 4, s, { anchor: 'start', size: 10, cls: 'sub' });
  if (side === 'r') return T(c.x + c.w - 5, y + 4, s, { anchor: 'end', size: 10, cls: 'sub' });
  return '';
}).join('');

function drawComp(id, c, st, o) {
  const on = st === 'now', done = st === 'on';
  const stroke = on ? NOW : done ? LIT : 'var(--ink2)';
  const sw = on ? 3 : done ? 2.2 : 1.4;
  const fill = on ? 'color-mix(in srgb, #e0a800 20%, var(--node))' : c.fill || 'var(--node)';
  const sty = `fill:${fill};stroke:${c.stroke && !on && !done ? c.stroke : stroke};stroke-width:${sw}`;
  const lines = String(c.label ?? '').split('\n');
  const lh = 15;
  const text = (cx, cy) => lines.map((l, i) => T(cx, cy + (i - (lines.length - 1) / 2) * lh + 4, l, { bold: true, size: c.size || 12 })).join('');
  let body = '';
  if (c.k === 'alu') {
    const { x, y, w, h } = c;
    const pts = [[x, y], [x + w, y + h * 0.1], [x + w, y + h * 0.9], [x, y + h], [x, y + h / 2 + 12], [x + 14, y + h / 2], [x, y + h / 2 - 12]];
    body = `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" style="${sty}"/>${text(x + w / 2 + 6, y + h / 2)}`;
  } else if (c.k === 'mux') {
    body = `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="10" style="${sty}"/>`;
    (c.ins || []).forEach((iy, i) => { body += T(c.x + 6, iy + 3.5, c.names?.[i] ?? String(i), { size: 9, cls: 'sub', anchor: 'start' }); });
    const s = o.sel?.[id];
    if (s !== undefined && s !== null) {
      if (s === 'X') body += T(c.x + c.w / 2, c.y + c.h + 13, '× 不使用', { size: 10, color: C.gray });
      else if (c.ins?.[+s] !== undefined) body += `<circle cx="${c.x + 3}" cy="${c.ins[+s]}" r="4.2" style="fill:${C.amber};stroke:var(--ink);stroke-width:1"/>`;
    }
    if (c.title) body += T(c.x + c.w / 2, c.y - 6, c.title, { size: 9.5, cls: 'sub' });
  } else if (c.k === 'and') {
    const { x, y, w, h } = c;
    body = `<path d="M${x},${y} H${x + w / 2} A${w / 2},${h / 2} 0 0 1 ${x + w / 2},${y + h} H${x} Z" style="${sty}"/>${T(x + w / 2 - 3, y + h / 2 + 4, 'AND', { size: 9.5, bold: true })}`;
  } else if (c.k === 'bar') {
    body = `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="3" style="${sty};opacity:.95"/>` + T(c.x + c.w / 2, c.y - 6, c.label, { size: 11.5, bold: true, color: 'var(--ink2)' });
  } else if (c.k === 'ctl') {
    body = `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="8" style="${sty.replace(/fill:[^;]+/, `fill:${on ? 'color-mix(in srgb, #e0a800 20%, var(--node))' : 'color-mix(in srgb, var(--ctrl) 14%, var(--node))'}`)};stroke:${on ? NOW : 'var(--ctrl)'}"/>${T(c.x + c.w / 2, c.y + c.h / 2 + 5, c.label, { bold: true, size: 14, color: 'var(--ctrl)' })}`;
  } else {
    body = `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="6" style="${sty}"/>${ports(c, o)}${c.title ? T(c.x + c.w / 2, c.y + (c.ty ?? c.h / 2) + 4, c.title, { bold: true, size: c.size || 12 }) : text(c.x + c.w / 2, c.y + c.h / 2)}`;
  }
  return body;
}

export function draw(lay, o = {}) {
  const hidden = (e) => (e.m === 'ctl' && !o.ctl) || (e.m === 'dp' && o.ctl) || (e.m === 'fwd' && !o.fwd) || (e.m === 'haz' && !o.haz) || (e.m === 'nofwd' && o.fwd) || (e.m === 'id' && !o.brID) || (e.m === 'ex' && o.brID);
  const dim = (id) => (o.focus && !o.focus.includes(id) ? ' opacity=".2"' : '');
  let s = lay.decor ? lay.decor(o) : '';
  /* 導線（先畫，元件蓋在上面） */
  let marks = '';
  for (const [id, w] of Object.entries(lay.wires)) {
    if (hidden(w)) continue;
    const st = o.wires?.[id];
    const ctlw = w.kind === 'c';
    const color = st === 'now' ? NOW : st === 'lit' ? (w.color || (ctlw ? CTL : LIT)) : ctlw ? CTL : BASE;
    const width = st === 'now' ? 4 : st === 'lit' ? 2.6 : ctlw ? 1.2 : 1.5;
    const op = !st && ctlw ? ' opacity=".55"' : '';
    const d = 'M' + w.pts.map((p) => p.join(' ')).join(' L');
    s += `<g${dim(id)}${op}><path d="${d}" fill="none" style="stroke:${color};stroke-width:${width};${ctlw ? 'stroke-dasharray:5 3;' : ''}stroke-linejoin:round"/>${w.arrow === false ? '' : arrowHead(w.pts.at(-2), w.pts.at(-1), color)}${w.text ? T(w.text[0], w.text[1], w.text[2], { size: 10.5, cls: 'sub', anchor: w.text[3] || 'middle' }) : ''}</g>`;
    const v = o.vals?.[id];
    if (v !== undefined && v !== '') { const [bx, by] = w.at || anchor(w); marks += badge(bx, by, v, st === 'now' ? NOW : color === BASE ? 'var(--ink2)' : color); }
  }
  for (const d of lay.dots || []) s += `<circle cx="${d[0]}" cy="${d[1]}" r="3.2" style="fill:${d[2] ? 'var(--ctrl)' : 'var(--ink2)'}"/>`;
  /* 元件 */
  for (const [id, c] of Object.entries(lay.comps)) {
    if (hidden(c)) continue;
    s += `<g${dim(id)}>${drawComp(id, c, o.comps?.[id], o)}</g>`;
    const v = o.vals?.[id];
    if (v !== undefined && v !== '') { const [bx, by] = c.at || [c.x + c.w / 2, c.y - 12]; marks += badge(bx, by, v, o.comps?.[id] === 'now' ? NOW : 'var(--ink2)'); }
  }
  /* 額外的文字 / 標籤（單步專用） */
  return s + marks + (o.extra || '');
}

/* 把幾條導線接成一條路徑（給封包動畫用） */
export const pathOf = (lay, ...ids) => {
  const out = [];
  for (const id of ids) for (const p of lay.wires[id].pts) { const l = out.at(-1); if (!l || l[0] !== p[0] || l[1] !== p[1]) out.push(p); }
  return out;
};

/* 把步驟定義轉成 engine 的 steps。
   d = { note, now:[wire ids], comps:{id:'now'|'on'}, vals:{}, sel:{}, move, tables, focus, o:{...傳給 draw 的選項} }
   上一步的 'now' 會變成 'lit' / 'on'，所以整個指令走過的路徑會一直留在畫面上。 */
export function buildSteps(lay, defs, base = {}) {
  const wires = {}, comps = {}, vals = {}, sel = {};
  return defs.map((d) => {
    for (const k in wires) if (wires[k] === 'now') wires[k] = 'lit';
    for (const k in comps) if (comps[k] === 'now') comps[k] = 'on';
    if (d.reset) { for (const k in wires) delete wires[k]; for (const k in comps) delete comps[k]; for (const k in vals) delete vals[k]; }
    for (const id of d.now || []) wires[id] = 'now';
    for (const [id, st] of Object.entries(d.comps || {})) comps[id] = st;
    if (d.clearVals) for (const k in vals) delete vals[k];
    Object.assign(vals, d.vals);
    Object.assign(sel, d.sel);
    const extra = draw(lay, { ...base, ...d.o, wires: { ...wires }, comps: { ...comps }, vals: { ...vals }, sel: { ...sel }, focus: d.focus, extra: d.extra });
    return { note: d.note, tables: d.tables, move: d.move, extra, dur: d.dur, hold: d.hold };
  });
}
