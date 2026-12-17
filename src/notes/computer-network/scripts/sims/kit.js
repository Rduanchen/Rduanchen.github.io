/* Ch1–Ch3 動畫共用的積木：節點、註釋框、時序圖、曲線圖 */
import { C, T, R, L } from '../engine.js';

const node = (type) => (id, x, y, extra = {}) => ({ id, type, x, y, ...extra });
export const H = node('host');
export const Rt = node('router');
export const Sw = node('switch');
export const Sv = node('server');
export const B = (id, x, y, w = 90, extra = {}) => ({ id, type: 'box', x, y, w, label: id, ...extra });
export const links = (pairs, extra = {}) => pairs.map(([a, b]) => ({ a, b, ...extra }));
export const chain = (ids) => ids.slice(1).map((b, k) => ({ a: ids[k], b }));
export const ctl = (key, label, options) => ({ key, label, type: 'select', options });
export const range = (key, label, min, max, value, step = 1) => ({ key, label, type: 'range', min, max, value, step });

const textW = (s) => [...String(s)].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 12 : 6.8), 0);

/* 畫在動畫裡的註釋框；(x, y) 是中心。to = [x, y] 時拉一條指示線過去 */
export function tag(x, y, s, { color = C.amber, to } = {}) {
  const lines = String(s).split('\n');
  const w = Math.max(...lines.map(textW)) + 16, h = lines.length * 15 + 8;
  return (to ? L(x, y, to[0], to[1], { color, dash: true }) : '')
    + `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="6" style="fill:var(--card);stroke:${color};stroke-width:1.4"/>`
    + lines.map((l, i) => T(x, y - h / 2 + 16 + i * 15, l)).join('');
}

export function arrow(x1, y1, x2, y2, { color = C.blue, width = 1.8, dash = false } = {}) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = (d) => `${x2 - 9 * Math.cos(a + d)},${y2 - 9 * Math.sin(a + d)}`;
  return L(x1, y1, x2, y2, { color, width, dash }) + `<polygon points="${x2},${y2} ${p(0.45)} ${p(-0.45)}" style="fill:${color}"/>`;
}

/*
 * 時序圖（時間由上往下）。
 * lanes: [{ x, label }]
 * steps: [{ note, msgs: [{ a, b, y, label, color, lost, dy }], marks: [{ lane, y, text, color }], tables, extra }]
 * 之前步驟的箭頭會留在畫面上，目前這一步的封包沿著箭頭移動。
 */
export function ladder(lanes, steps, { h = 420, slope = 28, top = 44 } = {}) {
  const base = lanes.map((l) => R(l.x - 62, 6, 124, 26, l.label, { bold: true, rx: 8 }) + L(l.x, 32, l.x, h - 8, { dash: true })).join('')
    + T(14, h - 12, '時間 ↓', { anchor: 'start', cls: 'sub' });
  const geo = (m) => {
    const x1 = lanes[m.a].x, x2 = lanes[m.b].x, s = m.dy ?? slope;
    const f = m.lost ? (m.at ?? 0.6) : 1;
    return [x1, m.y, x1 + (x2 - x1) * f, m.y + s * f];
  };
  const drawMsg = (m, live) => {
    const [x1, y1, x2, y2] = geo(m);
    const color = m.color || C.blue;
    const line = live ? L(x1, y1, x2, y2, { color, dash: true }) : arrow(x1, y1, x2, y2, { color });
    const g = (m.lp ?? (m.lost ? (m.at ?? 0.6) / 2 : 0.5)) / (m.lost ? (m.at ?? 0.6) : 1);
    const cx = x1 + (x2 - x1) * g, cy = y1 + (y2 - y1) * g;
    const label = live || !m.label ? '' : `<rect x="${cx - textW(m.label) / 2 - 4}" y="${cy - 9}" width="${textW(m.label) + 8}" height="17" rx="4" class="lbl"/>` + T(cx, cy + 4, m.label, { color });
    return line + label + (m.lost && !live ? T(x2, y2 + 14, '✕ 遺失', { color: C.red, bold: true }) : '');
  };
  const used = lanes.map(() => []);
  const drawMark = (k) => {
    const x = lanes[k.lane].x, left = k.lane === 0;
    const s = String(k.text);
    let y = k.y;
    while (used[k.lane].some((u) => Math.abs(u - y) < 15)) y += 3;
    s.split('\n').forEach((_, i) => used[k.lane].push(y + i * 14));
    return s.split('\n').map((t, i) => T(x + (left ? -10 : 10), y + 4 + i * 14, t, { anchor: left ? 'end' : 'start', color: k.color })).join('');
  };
  let done = '';
  return {
    h, nodes: [], links: [],
    steps: steps.map((st) => {
      const msgs = st.msgs || [];
      const marks = (st.marks || []).map(drawMark).join('');
      const out = {
        note: st.note,
        tables: st.tables,
        hold: st.hold,
        extra: base + done + msgs.map((m) => drawMsg(m, true)).join('') + marks + (st.extra || ''),
        move: msgs.map((m) => {
          const [x1, y1, x2, y2] = geo(m);
          return { path: [[x1, y1], [x2, y2]], label: m.label ?? '', color: m.color || C.blue, drop: m.lost };
        }),
      };
      done += msgs.map((m) => drawMsg(m, false)).join('') + marks;
      return out;
    }),
  };
}

/* 簡易曲線圖 */
export function chart(x, y, w, h, { xmax, ymax, xmin = 0, ymin = 0, xlabel = '', ylabel = '', series = [], dots = [], xticks = [], yticks = [] }) {
  const px = (v) => x + ((v - xmin) / (xmax - xmin)) * w;
  const py = (v) => y + h - ((Math.min(v, ymax) - ymin) / (ymax - ymin)) * h;
  let s = L(x, y, x, y + h, { color: 'var(--ink2)' }) + L(x, y + h, x + w, y + h, { color: 'var(--ink2)' })
    + T(x + w, y + h + 30, xlabel, { anchor: 'end', cls: 'sub' }) + T(x, y - 8, ylabel, { anchor: 'start', cls: 'sub' });
  s += xticks.map(([v, t]) => L(px(v), y + h, px(v), y + h + 4) + T(px(v), y + h + 16, t ?? v, { cls: 'sub' })).join('');
  s += yticks.map(([v, t]) => L(x - 4, py(v), x, py(v)) + T(x - 7, py(v) + 4, t ?? v, { anchor: 'end', cls: 'sub' })).join('');
  for (const sr of series) {
    if (sr.pts.length) s += `<polyline points="${sr.pts.map(([a, b]) => `${px(a)},${py(b)}`).join(' ')}" style="fill:none;stroke:${sr.color || C.blue};stroke-width:2.4" ${sr.dash ? 'stroke-dasharray="6 4"' : ''}/>`;
  }
  s += series.filter((sr) => sr.label).map((sr, i) => L(x + w - 150, y + 6 + i * 16, x + w - 126, y + 6 + i * 16, { color: sr.color || C.blue, width: 3, dash: sr.dash }) + T(x + w - 120, y + 10 + i * 16, sr.label, { anchor: 'start', cls: 'sub' })).join('');
  s += dots.map((d) => `<circle cx="${px(d.x)}" cy="${py(d.y)}" r="${d.r || 4.5}" style="fill:${d.color || C.amber}"/>` + (d.label ? T(px(d.x) + (d.dx || 0), py(d.y) - 9 + (d.dy || 0), d.label, { color: d.color, bold: true }) : '')).join('');
  return { svg: s, px, py };
}

/* 進度條 / 使用率 */
export const meter = (x, y, w, frac, label, color = C.blue) =>
  R(x, y, w, 16, '', { fill: 'none' }) + R(x, y, Math.max(0, Math.min(1, frac)) * w, 16, '', { fill: color, stroke: color }) + T(x + w / 2, y - 6, label);
