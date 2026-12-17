/*
 * 資料結構動畫引擎。
 *
 * 一個 sim = {
 *   options : [{ key, label, choices:[[值, 文字]], value }]   分段按鈕；切換時重設
 *   ranges  : [{ key, label, min, max, value, step }]         滑桿；拖動時重設
 *   inputs  : [{ key, label, value, width }]                  操作用的參數
 *   actions : [{ id, label, primary }]                        操作按鈕
 *   code    : string[] | (v) => string[]                      虛擬碼，步驟用 line 反白
 *   init(v) : 回傳資料結構的狀態
 *   view(s, v) : 狀態 → 畫面元素陣列
 *   intro   : string | (v, s) => string
 *   run(action, v, s, rec) : 修改狀態，並用 rec(說明, 選項) 拍下每一步
 *   click(id, v, s, rec)   : 點擊元素時（選用）
 *   demo    : 一開始先準備好的操作 id（停在第 1 步，不自動播放）
 * }
 *
 * 元素的 id 相同者，步驟之間會平滑移動：交換、搬移、指標改接都看得見。
 */

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const textW = (s, size) => [...String(s)].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2000 ? size : size * 0.6), 0);

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 繪製 ---------- */
const text = (x, y, s, { cls = '', anchor = 'middle', size } = {}) =>
  `<text x="${x}" y="${y}" class="t ${cls}" text-anchor="${anchor}"${size ? ` style="font-size:${size}px"` : ''}>${esc(s)}</text>`;

/* 文字太長時自動縮小，避免超出框 */
const fit = (s, w, size) => Math.max(8, Math.min(size, (size * (w - 6)) / Math.max(1, textW(s, size))));

function drawNode(n) {
  const cls = `n ${n.c ? 'c-' + n.c : ''}${n.click ? ' click' : ''}`;
  const attr = `class="${cls}"${n.click ? ` data-k="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.aria ?? n.t ?? n.id)}"` : ''}${n.op < 1 ? ` opacity="${n.op.toFixed(3)}"` : ''}`;
  let s = '';
  if (n.k === 'box') {
    const w = n.w ?? 44, h = n.h ?? 36, size = n.size ?? 13;
    s += `<rect x="${n.x - w / 2}" y="${n.y - h / 2}" width="${w}" height="${h}" rx="${n.rx ?? 6}"${n.dash ? ' stroke-dasharray="4 3"' : ''}/>`;
    if (n.t !== undefined && n.t !== '') s += text(n.x, n.y + 4.5, n.t, { size: fit(n.t, w, size) });
    if (n.sub !== undefined) s += text(n.x, n.y + h / 2 + 13, n.sub, { cls: 'sub' });
    if (n.top !== undefined) s += text(n.x, n.y - h / 2 - 5, n.top, { cls: 'sub' });
  } else if (n.k === 'circle') {
    const r = n.r ?? 18;
    s += `<circle cx="${n.x}" cy="${n.y}" r="${r}"${n.dash ? ' stroke-dasharray="4 3"' : ''}/>`;
    if (n.t !== undefined) s += text(n.x, n.y + 4.5, n.t, { size: fit(n.t, r * 2 + 2, n.size ?? 13) });
    if (n.sub !== undefined) s += text(n.x, n.y + r + 13, n.sub, { cls: 'sub' });
    if (n.top !== undefined) s += text(n.x, n.y - r - 5, n.top, { cls: 'sub' });
    if (n.badge !== undefined) s += `<circle cx="${n.x + r - 2}" cy="${n.y - r + 2}" r="9" class="badge"/>` + text(n.x + r - 2, n.y - r + 5.5, n.badge, { cls: 'badge-t' });
  } else if (n.k === 'rect') {
    s += `<rect x="${n.x}" y="${n.y}" width="${Math.max(0, n.w)}" height="${n.h}" rx="${n.rx ?? 8}" class="region"/>`;
    if (n.t) s += text(n.x + 8, n.y + 15, n.t, { anchor: 'start', cls: 'sub' });
  } else if (n.k === 'text') {
    s += text(n.x, n.y, n.t, { anchor: n.anchor, cls: `${n.sub ? 'sub' : ''} ${n.bold ? 'b' : ''} ${n.mono ? 'mono' : ''}`, size: n.size });
  } else if (n.k === 'ptr') {
    /* (x, y) 是箭頭尖端；dir 是箭頭指向 */
    const d = n.dir ?? 'down', L = n.len ?? 20;
    const [dx, dy] = { down: [0, -1], up: [0, 1], right: [-1, 0], left: [1, 0] }[d];
    const bx = n.x + dx * L, by = n.y + dy * L;
    const px = -dy, py = dx;
    s += `<line x1="${bx}" y1="${by}" x2="${n.x}" y2="${n.y}"/>`;
    s += `<polygon points="${n.x},${n.y} ${n.x + dx * 8 + px * 4.5},${n.y + dy * 8 + py * 4.5} ${n.x + dx * 8 - px * 4.5},${n.y + dy * 8 - py * 4.5}"/>`;
    s += text(bx + (d === 'right' ? -4 : d === 'left' ? 4 : 0), by + (d === 'down' ? -5 : d === 'up' ? 13 : 4), n.t, { anchor: d === 'right' ? 'end' : d === 'left' ? 'start' : 'middle', cls: 'b' });
    return `<g class="ptr ${n.c ? 'c-' + n.c : ''}"${n.op < 1 ? ` opacity="${n.op.toFixed(3)}"` : ''}>${s}</g>`;
  } else if (n.k === 'path') {
    s += `<polyline points="${n.pts.map((p) => p.join(',')).join(' ')}"${n.dash ? ' stroke-dasharray="6 4"' : ''}/>`;
    return `<g class="path ${n.c ? 'c-' + n.c : ''}"${n.op < 1 ? ` opacity="${n.op.toFixed(3)}"` : ''}>${s}</g>`;
  }
  return `<g ${attr}>${s}</g>`;
}

/* 線段端點退到節點邊緣 */
function trim(n, toward) {
  if (!n.k) return [n.x, n.y];
  const dx = toward.x - n.x, dy = toward.y - n.y, len = Math.hypot(dx, dy) || 1;
  if (n.k === 'circle') { const r = (n.r ?? 18) + 1; return [n.x + (dx / len) * r, n.y + (dy / len) * r]; }
  if (n.k === 'box') {
    const w = (n.w ?? 44) / 2 + 1, h = (n.h ?? 36) / 2 + 1;
    const k = Math.min(w / Math.abs(dx || 1e-6), h / Math.abs(dy || 1e-6));
    return [n.x + dx * k, n.y + dy * k];
  }
  return [n.x, n.y];
}

function drawEdge(e, by) {
  const end = (v, off) => {
    if (Array.isArray(v)) return { x: v[0], y: v[1] };
    const n = by.get(v);
    if (!n) return null;
    return off ? { x: n.x + off[0], y: n.y + off[1] } : n;
  };
  const a = end(e.a, e.oa), b = end(e.b, e.ob);
  if (!a || !b) return '';
  const bend = e.bend ?? 0;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ctrl = { x: mx - ((b.y - a.y) / len) * bend, y: my + ((b.x - a.x) / len) * bend };
  const [x1, y1] = e.oa ? [a.x, a.y] : trim(a, bend ? ctrl : b);
  const [x2, y2] = e.ob ? [b.x, b.y] : trim(b, bend ? ctrl : a);
  const d = bend ? `M${x1},${y1} Q${ctrl.x},${ctrl.y} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`;
  let s = `<path d="${d}"${e.dash ? ' stroke-dasharray="5 4"' : ''}/>`;
  if (e.arrow) {
    const ang = Math.atan2(y2 - (bend ? ctrl.y : y1), x2 - (bend ? ctrl.x : x1));
    const p = (o) => `${x2 - 9 * Math.cos(ang + o)},${y2 - 9 * Math.sin(ang + o)}`;
    s += `<polygon points="${x2},${y2} ${p(0.42)} ${p(-0.42)}"/>`;
  }
  if (e.t !== undefined) {
    const tx = bend ? (mx + ctrl.x) / 2 : mx, ty = bend ? (my + ctrl.y) / 2 : my;
    const w = textW(e.t, 11) + 8;
    s += `<rect x="${tx - w / 2}" y="${ty - 8}" width="${w}" height="16" rx="4" class="lbl"/>` + text(tx, ty + 4, e.t, { cls: 'sub' });
  }
  return `<g class="edge ${e.c ? 'c-' + e.c : ''}"${e.op < 1 ? ` opacity="${e.op.toFixed(3)}"` : ''}>${s}</g>`;
}

function draw(items) {
  const by = new Map(items.filter((i) => i.k !== 'edge').map((i) => [i.id, i]));
  let back = '', edges = '', front = '';
  for (const i of items) {
    if (i.k === 'edge') edges += drawEdge(i, by);
    else if (i.k === 'rect') back += drawNode(i);
    else front += drawNode(i);
  }
  return back + edges + front;
}

/* 兩個步驟之間的內插 */
function tween(from, to, g) {
  const old = new Map(from.map((i) => [i.id, i]));
  const out = to.map((i) => {
    const o = old.get(i.id);
    old.delete(i.id);
    if (g >= 1) return i;
    const n = { ...i };
    const src = o ?? (i.from ? { x: i.from[0], y: i.from[1] } : null);
    if (src && i.x !== undefined) {
      n.x = src.x + (i.x - src.x) * g;
      n.y = src.y + (i.y - src.y) * g;
      if (o && i.w !== undefined && o.w !== undefined) n.w = o.w + (i.w - o.w) * g;
    }
    if (!o) n.op = g;
    return n;
  });
  if (g < 1) for (const o of old.values()) out.push({ ...o, op: 1 - g, click: false });
  return out;
}

/* ---------- 元件 ---------- */
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) k in el && k !== 'list' ? (el[k] = v) : el.setAttribute(k, v);
  el.append(...kids.filter((k) => k !== null && k !== undefined));
  return el;
};

function segment(label, choices, current, pick) {
  const group = h('div', { className: 'seg', role: 'group', 'aria-label': label });
  const mark = (v) => [...group.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
  group.append(...choices.map(([v, t]) => {
    const b = h('button', { type: 'button', innerHTML: t, onclick: () => { mark(v); pick(String(v)); } });
    b.dataset.v = v;
    return b;
  }));
  mark(current);
  return h('div', { className: 'field' }, label ? h('span', {}, label) : null, group);
}

export function mount(el, sim) {
  const v = {};
  for (const c of sim.options ?? []) v[c.key] = String(c.value ?? c.choices[0][0]);
  for (const c of sim.ranges ?? []) v[c.key] = c.value;
  for (const c of sim.inputs ?? []) v[c.key] = c.value ?? '';

  let state, steps = [], i = 0, shown = [], raf = 0, timer = 0, playing = false, speed = 1;

  const controls = h('div', { className: 'controls' });
  const svgWrap = h('div', { className: 'stage' });
  svgWrap.innerHTML = '<svg viewBox="0 0 760 300" role="img"></svg>';
  const svg = svgWrap.firstChild;
  const code = h('ol', { className: 'code' });
  const vars = h('div', { className: 'vars' });
  const note = h('div', { className: 'note', 'aria-live': 'polite' });
  const tables = h('div', { className: 'tables' });
  const scrub = h('input', { type: 'range', min: 0, max: 0, value: 0, className: 'scrub', 'aria-label': '步驟' });
  const count = h('span', { className: 'count' });
  const btn = (t, fn, cls) => h('button', { type: 'button', textContent: t, onclick: fn, className: cls });
  const playBtn = btn('▶ 播放', () => toggle(), 'primary');
  const player = h('div', { className: 'player' },
    btn('⏮', () => go(0)), btn('◀ 上一步', () => go(i - 1)), playBtn, btn('下一步 ▶', () => go(i + 1)),
    scrub, count, segment('', [['0.6', '慢'], ['1', '中'], ['2', '快']], '1', (x) => { speed = +x; }));

  el.replaceChildren(controls, h('div', { className: 'body' }, h('div', { className: 'view' }, svgWrap, vars), code), note, tables, player);

  /* ----- 控制列 ----- */
  for (const c of sim.options ?? []) controls.append(segment(c.label, c.choices, v[c.key], (x) => { v[c.key] = x; reset(true); }));
  for (const c of sim.ranges ?? []) {
    const out = h('b', { textContent: c.value });
    const input = h('input', { type: 'range', min: c.min, max: c.max, step: c.step ?? 1 });
    input.value = c.value;
    input.oninput = () => { v[c.key] = +input.value; out.textContent = input.value; reset(true); };
    controls.append(h('label', { className: 'field' }, c.label + ' ', input, out));
  }
  const inputEls = {};
  for (const c of sim.inputs ?? []) {
    const input = h('input', { type: 'text', value: v[c.key], className: 'arg' });
    input.style.width = `${c.width ?? 64}px`;
    input.oninput = () => { v[c.key] = input.value; };
    /* Enter 執行第一個使用這個參數的操作 */
    input.onkeydown = (e) => { if (e.key === 'Enter') act((c.enter ?? sim.actions?.[0]?.id)); };
    inputEls[c.key] = input;
    controls.append(h('label', { className: 'field' }, c.label + ' ', input));
  }
  if (sim.actions) controls.append(h('div', { className: 'ops' }, ...sim.actions.map((a) => btn(a.label, () => act(a.id), a.primary ? 'primary' : ''))));
  if (sim.init && !sim.noReset) controls.append(btn('↺ 重設', () => reset(true), 'ghost'));

  const setInput = (key, val) => { v[key] = val; if (inputEls[key]) inputEls[key].value = val; };

  /* ----- 步驟紀錄 ----- */
  function snapshot(noteText, o = {}) {
    let items = sim.view(state, v);
    if (o.c || o.mod) {
      items = items.map((it) => {
        const c = o.c?.[it.id];
        const m = o.mod?.[it.id];
        return c !== undefined || m ? { ...it, ...(c !== undefined ? { c } : {}), ...m } : it;
      });
    }
    if (o.hide) items = items.filter((it) => !o.hide.includes(it.id));
    if (o.add) items = items.concat(o.add);
    return { items, note: noteText, line: o.line, vars: o.vars, tables: o.tables, hold: o.hold };
  }

  function record(fn) {
    const list = [];
    const rec = (t, o) => { list.push(snapshot(t, o)); };
    rec.set = setInput;
    fn(rec);
    return list;
  }

  const introStep = () => snapshot(typeof sim.intro === 'function' ? sim.intro(v, state) : (sim.intro ?? ''));

  function reset(showDemo) {
    stop();
    state = sim.init ? sim.init(v) : {};
    steps = [introStep()];
    if (showDemo && sim.demo) {
      const list = record((rec) => sim.run(sim.demo, v, state, rec));
      if (list.length) steps = steps.concat(list);
    }
    i = 0;
    drawCode();
    show(false);
  }

  function act(id) {
    stop();
    const prev = steps.at(-1);
    let list = record((rec) => sim.run(id, v, state, rec));
    if (!list.length) return;
    /* 從目前的結構接著演，而不是跳回開頭 */
    if (prev) shown = prev.items;
    steps = list;
    i = 0;
    drawCode();
    show(true);
    if (list.length > 1) play();
  }

  function clickItem(id) {
    if (!sim.click) return;
    stop();
    const list = record((rec) => sim.click(id, v, state, rec));
    if (!list.length) return;
    steps = list;
    i = 0;
    show(true);
    if (list.length > 1) play();
  }

  function drawCode() {
    const lines = typeof sim.code === 'function' ? sim.code(v) : sim.code;
    code.hidden = !lines?.length;
    code.parentElement.classList.toggle('has-code', !!lines?.length);
    code.replaceChildren(...(lines ?? []).map((l) => h('li', { textContent: l })));
  }

  /* ----- 顯示 ----- */
  function show(animate = true) {
    cancelAnimationFrame(raf);
    const st = steps[i];
    const [w, hh] = typeof sim.size === 'function' ? sim.size(v, state) : (sim.size ?? [760, 300]);
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    svg.style.minWidth = `${Math.min(w, 520)}px`;
    note.innerHTML = st.note || '';
    note.hidden = !st.note;
    vars.innerHTML = Object.entries(st.vars ?? {}).map(([k, x]) => `<span><i>${esc(k)}</i><b>${esc(x)}</b></span>`).join('');
    tables.innerHTML = (st.tables ?? []).map((t) => `<div class="tbl"><div class="cap">${t.title}</div><table>${t.head ? `<tr>${t.head.map((x) => `<th>${x}</th>`).join('')}</tr>` : ''}${t.rows.map((r, k) => `<tr class="${t.hl?.includes(k) ? 'on' : ''}">${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`).join('');
    [...code.children].forEach((li, k) => li.classList.toggle('on', Array.isArray(st.line) ? st.line.includes(k) : k === st.line));
    scrub.max = steps.length - 1;
    scrub.value = i;
    count.textContent = `${i + 1} / ${steps.length}`;
    player.hidden = steps.length < 2;
    playBtn.textContent = playing ? '⏸ 暫停' : '▶ 播放';

    const from = shown, to = st.items;
    const dur = animate && !still() ? 480 / speed : 0;
    const t0 = performance.now();
    const frame = () => {
      const t = dur ? Math.min(1, (performance.now() - t0) / dur) : 1;
      const g = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      shown = tween(from, to, g);
      svg.innerHTML = draw(shown);
      if (t < 1) raf = requestAnimationFrame(frame);
      else shown = to;
    };
    frame();
    if (playing) {
      const chars = (st.note || '').replace(/<[^>]+>/g, '').length;
      const hold = st.hold ?? Math.min(4200, 900 + chars * 30);
      timer = setTimeout(() => {
        if (i < steps.length - 1) { i++; show(); }
        else stop(true);
      }, hold / speed);
    }
  }

  function stop(redraw) {
    playing = false;
    clearTimeout(timer);
    if (redraw) playBtn.textContent = '▶ 播放';
  }
  function play() {
    playing = true;
    clearTimeout(timer);
    show();
  }
  function toggle() {
    if (playing) return stop(true);
    if (i >= steps.length - 1) i = 0;
    play();
  }
  function go(k) {
    stop(true);
    i = Math.max(0, Math.min(steps.length - 1, k));
    show();
  }

  scrub.oninput = () => go(+scrub.value);
  svg.onclick = (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (k !== undefined) clickItem(k);
  };
  svg.onkeydown = (e) => {
    const k = e.target.closest?.('[data-k]')?.dataset.k;
    if (k !== undefined && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); clickItem(k); }
  };

  reset(true);
}

export function mountAll(sims) {
  /* 捲到附近才建立，長頁面比較順 */
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const spec = sims[e.target.dataset.sim];
      if (spec) mount(e.target, spec);
      else e.target.textContent = `找不到動畫：${e.target.dataset.sim}`;
    }
  }, { rootMargin: '600px' });
  document.querySelectorAll('.sim').forEach((el) => io.observe(el));
}
