/* 動畫引擎：每個 sim = { w, h, controls, build(values) → { nodes, links, regions, steps }, click(values, key) }
   step = { note, move:[{path,label,color,delay,drop}], hl:[], down:[], sub:{id:text}, extra:'<svg>', tables:[] } */
export const C = { blue: '#2f6fed', green: '#1d9a6c', red: '#d64545', amber: '#c98a0a', purple: '#8b5cf6', gray: '#7b8794', teal: '#0e8fa8', pink: '#d0478f' };
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" class="t ${o.cls || ''}" style="${o.size ? `font-size:${o.size}px;` : ''}${o.color ? `fill:${o.color};` : ''}${o.bold ? 'font-weight:700;' : ''}" text-anchor="${o.anchor || 'middle'}">${esc(s)}</text>`;
export const R = (x, y, w, h, label, o = {}) =>
  `<g ${o.key !== undefined ? `data-k="${o.key}" class="click"` : ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx ?? 4}" style="fill:${o.fill || 'var(--node)'};stroke:${o.stroke || 'var(--line)'};stroke-width:${o.sw || 1.2};opacity:${o.opacity ?? 1}"/>${label !== undefined && label !== '' ? T(x + w / 2, y + h / 2 + (o.size || 12) * 0.36, label, { color: o.color, size: o.size, bold: o.bold }) : ''}</g>`;
export const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:${o.color || 'var(--line)'};stroke-width:${o.width || 1.5}" ${o.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
export const table = (title, head, rows, hl = []) => ({ title, head, rows, hl });
export const rng = (seed) => () => ((seed = (seed * 16807 + 11) % 2147483647) / 2147483647);

const ICON = {
  router: (c) => `<ellipse rx="24" ry="15" class="shape" style="stroke:${c}"/><path d="M-10,-6 L10,6 M10,-6 L-10,6" style="stroke:${c};stroke-width:2;fill:none"/>`,
  switch: (c) => `<rect x="-24" y="-13" width="48" height="26" rx="4" class="shape" style="stroke:${c}"/><path d="M-13,-4 H11 l-5,-4 M13,5 H-11 l5,4" style="stroke:${c};stroke-width:2;fill:none"/>`,
  host: (c) => `<rect x="-17" y="-15" width="34" height="23" rx="3" class="shape" style="stroke:${c}"/><path d="M-22,13 H22" style="stroke:${c};stroke-width:3"/>`,
  server: (c) => `<rect x="-13" y="-19" width="26" height="37" rx="3" class="shape" style="stroke:${c}"/><path d="M-8,-11 H8 M-8,-4 H8 M-8,3 H8" style="stroke:${c};stroke-width:2"/>`,
  dot: (c) => `<circle r="17" class="shape" style="stroke:${c}"/>`,
};

function nodeSvg(n, st) {
  const hl = st.hl?.includes(n.id);
  const c = hl ? C.amber : n.color || 'var(--ink2)';
  const sub = st.sub?.[n.id] ?? n.sub;
  const subs = sub === undefined || sub === '' ? [] : String(sub).split('\n');
  if (n.type === 'box') {
    const w = n.w || 90, h = n.h || 36;
    return `<g>${R(n.x - w / 2, n.y - h / 2, w, h, n.label, { stroke: c, sw: hl ? 3 : 1.4 })}${subs.map((s, i) => T(n.x, n.y + h / 2 + 14 + i * 13, s, { cls: 'sub' })).join('')}</g>`;
  }
  const off = n.type === 'dot' ? 4 : 31;
  const top = n.subTop;
  return `<g transform="translate(${n.x},${n.y})" ${n.key !== undefined ? `data-k="${n.key}" class="click"` : ''}>${hl ? '<circle r="29" class="glow"/>' : ''}${(ICON[n.type] || ICON.router)(c)}${T(0, off, n.label ?? n.id, { bold: true })}${subs.map((s, i) => T(0, top ? -26 - (subs.length - 1 - i) * 13 : (n.type === 'dot' ? 31 : 45) + i * 13, s, { cls: 'sub' })).join('')}</g>`;
}

function scene(model, st) {
  const by = Object.fromEntries((model.nodes || []).map((n) => [n.id, n]));
  let s = (model.regions || []).map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="18" class="region" style="${r.color ? `fill:${r.color};` : ''}"/>${T(r.x + 10, r.y + 16, r.label || '', { anchor: 'start', cls: 'sub' })}`).join('');
  const has = (list, a, b) => list?.some((k) => k === `${a}-${b}` || k === `${b}-${a}`);
  for (const l of model.links || []) {
    const a = by[l.a], b = by[l.b];
    const hl = has(st.hl, l.a, l.b), down = has(st.down, l.a, l.b);
    const color = down ? C.red : hl ? l.hlColor || C.amber : l.color || 'var(--line)';
    s += L(a.x, a.y, b.x, b.y, { color, width: hl ? 4 : 1.6, dash: l.dash || down });
    const label = st.cost?.[`${l.a}-${l.b}`] ?? l.label;
    const mx = a.x + (b.x - a.x) * (l.at ?? 0.5), my = a.y + (b.y - a.y) * (l.at ?? 0.5);
    if (label !== undefined) s += `<rect x="${mx - 4 - String(label).length * 3.6}" y="${my - 9}" width="${8 + String(label).length * 7.2}" height="17" rx="4" class="lbl"/>` + T(mx, my + 4, label, { bold: true });
    if (down) s += T(mx, my - 12, st.downLabel ?? '✕ 斷線', { color: C.red, bold: true });
  }
  s += (model.nodes || []).map((n) => nodeSvg(n, st)).join('');
  return { svg: s + (st.extra || ''), by };
}

const tableHtml = (t) => `<div class="tbl"><div class="cap">${t.title}</div><table>${t.head ? `<tr>${t.head.map((h) => `<th>${h}</th>`).join('')}</tr>` : ''}${t.rows.map((r, i) => `<tr class="${t.hl?.includes(i) ? 'on' : ''}">${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;

export function mount(el, spec) {
  const values = Object.fromEntries((spec.controls || []).map((c) => [c.key, c.value ?? (c.type === 'button' ? 1 : c.options?.[0]?.[0])]));
  Object.assign(values, spec.state?.());
  el.innerHTML = `<div class="controls"></div><div class="stage"><svg viewBox="0 0 ${spec.w || 760} ${spec.h || 340}" role="img"></svg></div>
    <div class="note" aria-live="polite"></div><div class="tables"></div>
    <div class="player"><button data-a="first">⏮ 重來</button><button data-a="prev">◀ 上一步</button><button data-a="play" class="primary">▶ 自動播放</button><button data-a="next">下一步 ▶</button><button data-a="replay">↻ 重播本步</button>
    <span class="count"></span></div>`;
  const $ = (q) => el.querySelector(q);
  const svg = $('svg'), ctr = $('.controls');
  let model, i = 0, playing = false, raf = 0, timer = 0, speed = 1;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 分段按鈕：所有選項直接攤開，目前的選擇用浮起的底色表示（同主題切換鈕） */
  const segment = (label, options, current, pick) => {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const group = document.createElement('div');
    group.className = 'seg';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    const mark = (v) => [...group.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
    group.append(...options.map(([v, t]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.v = v;
      b.innerHTML = t;
      b.onclick = () => { mark(v); pick(String(v)); };
      return b;
    }));
    mark(current);
    wrap.append(label, group);
    return wrap;
  };
  $('.count').before(segment('速度', [['0.6', '慢'], ['1', '中'], ['1.8', '快']], speed, (v) => { speed = +v; show(); }));

  for (const c of spec.controls || []) {
    if (c.type === 'select') {
      ctr.append(segment(c.label, c.options, values[c.key], (v) => { values[c.key] = v; rebuild(c.jump); }));
      continue;
    }
    const wrap = document.createElement(c.type === 'button' ? 'button' : 'label');
    if (c.type === 'button') {
      wrap.textContent = c.label;
      wrap.onclick = () => { values[c.key]++; rebuild(c.jump); };
    } else {
      const input = document.createElement('input');
      Object.assign(input, { type: c.type, min: c.min, max: c.max, step: c.step ?? 1 });
      input.value = values[c.key];
      const out = document.createElement('b');
      if (c.type === 'range') out.textContent = input.value;
      input[c.type === 'range' ? 'oninput' : 'onchange'] = () => { values[c.key] = input.value; if (c.type === 'range') out.textContent = input.value; rebuild(c.jump); };
      wrap.append(c.label + ' ', input, ' ', out);
    }
    ctr.append(wrap);
  }

  function rebuild(jump) {
    model = spec.build(values);
    i = jump === 'keep' ? Math.min(i, model.steps.length - 1) : jump === 'end' ? model.steps.length - 1 : 0;
    show();
  }

  function show() {
    cancelAnimationFrame(raf); clearTimeout(timer);
    const st = model.steps[i];
    const { svg: body, by } = scene(st.nodes ? { ...model, nodes: st.nodes } : model, st);
    /* 時序圖的高度隨內容改變 */
    svg.setAttribute('viewBox', `0 0 ${spec.w || 760} ${st.h || model.h || spec.h || 340}`);
    if (spec.minW) svg.style.minWidth = spec.minW + 'px';
    svg.innerHTML = body + '<g class="pk"></g>';
    $('.note').innerHTML = st.note || '';
    $('.tables').innerHTML = (st.tables || []).map(tableHtml).join('');
    $('.count').textContent = `步驟 ${i + 1} / ${model.steps.length}`;
    $('[data-a=play]').textContent = playing ? '⏸ 暫停' : '▶ 自動播放';
    $('.player').hidden = model.steps.length < 2 && !st.move;
    const moves = st.move || [];
    const layer = svg.querySelector('.pk');
    const pts = moves.map((m) => m.path.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : by[p])));
    const dur = (st.dur || 1800) / speed;
    let t0;
    const frame = (now) => {
      t0 ??= now;
      const g = still ? 1 : Math.min(1, (now - t0) / dur);
      layer.innerHTML = moves.map((m, k) => {
        const d0 = m.delay || 0, d1 = m.end ?? 1;
        if (g < d0) return '';
        const f = Math.min(1, (g - d0) / (d1 - d0 || 1));
        const p = pts[k];
        const lens = p.slice(1).map((q, j) => Math.hypot(q.x - p[j].x, q.y - p[j].y));
        const total = lens.reduce((a, b) => a + b, 0);
        /* 停在目的節點前一點，避免蓋住節點名稱 */
        const stop = Array.isArray(m.path.at(-1)) || m.drop ? total : Math.max(total * 0.5, total - 34);
        let d = f * stop, j = 0;
        while (j < lens.length - 1 && d > lens[j]) d -= lens[j++];
        const r = lens[j] ? d / lens[j] : 1;
        const x = p[j].x + (p[j + 1].x - p[j].x) * r, y = p[j].y + (p[j + 1].y - p[j].y) * r + (m.dy || 0);
        const label = m.label ?? '';
        const w = Math.max(16, [...String(label)].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 12 : 6.6), 10));
        return `<g transform="translate(${x},${y})"><rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="5" style="fill:${m.color || C.blue}"/>${T(0, 4, label, { cls: 'pkt' })}${m.drop && f === 1 ? T(0, -14, '✕ 丟棄', { color: C.red, bold: true }) : ''}</g>`;
      }).join('');
      if (g < 1) raf = requestAnimationFrame(frame);
      else if (playing) timer = setTimeout(() => { if (i < model.steps.length - 1) { i++; show(); } else { playing = false; show(); } }, (st.hold || 1900) / speed);
    };
    raf = requestAnimationFrame(frame);
  }

  $('.player').onclick = (e) => {
    const a = e.target.dataset.a;
    if (!a) return;
    if (a === 'play') { playing = !playing; if (playing && i === model.steps.length - 1) i = 0; }
    else {
      playing = false;
      if (a === 'first') i = 0;
      if (a === 'prev') i = Math.max(0, i - 1);
      if (a === 'next') i = Math.min(model.steps.length - 1, i + 1);
    }
    show();
  };
  svg.onclick = (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (k !== undefined && spec.click) { const jump = spec.click(values, k); rebuild(jump ?? 'keep'); }
  };
  rebuild();
  return { rebuild, values };
}

export function mountAll(sims) {
  const apis = {};
  document.querySelectorAll('.sim').forEach((el) => {
    const spec = sims[el.dataset.sim];
    if (spec) apis[el.dataset.sim] = mount(el, spec);
    else el.textContent = `找不到動畫：${el.dataset.sim}`;
  });
  return apis;
}
