/*
 * 遞迴追蹤（recursion trace）：講義的畫法——每次呼叫一個框，呼叫往下、回傳往上。
 * make(v) 回傳根呼叫 { name, kids, ret, call, back, line, backLine }
 */
import { layoutTree, box, edge, label } from './kit.js';
import { esc } from './engine.js';

function prepare(root) {
  let id = 0, depth = 0, leaves = 0;
  const all = [];
  const walk = (n, d) => {
    n.id = 'f' + id++;
    n.kids ??= [];
    all.push(n);
    depth = Math.max(depth, d);
    if (!n.kids.length) leaves++;
    n.kids.forEach((k) => walk(k, d + 1));
  };
  walk(root, 0);
  return { root, all, depth, leaves };
}

export function recursion({ make, code, options, ranges, inputs, intro, summary }) {
  return {
    options, ranges, inputs, code,
    actions: [{ id: 'run', label: '▶ 追蹤遞迴', primary: true }],
    demo: 'run',
    intro,
    size(v, s) {
      return [Math.max(760, s.t.leaves * 78), Math.max(140, s.t.depth * s.gap + 100)];
    },
    init(v) {
      const t = prepare(make(v));
      return { t, gap: t.depth > 6 ? 54 : 66, seen: new Set(), done: new Set() };
    },
    view(s, v) {
      const [w] = this.size(v, s);
      const pos = layoutTree(s.t.root, { width: w, gapY: s.gap, top: 30 });
      const bw = Math.min(150, Math.max(70, w / s.t.leaves - 8));
      const items = [];
      for (const n of s.t.all) {
        if (!s.seen.has(n.id)) continue;
        const p = pos.get(n.id);
        const done = s.done.has(n.id);
        items.push(box(n.id, p.x, p.y, n.name, { w: bw, h: 30, c: done ? 'ok' : 'a', sub: done && n.ret !== undefined ? `↑ ${n.ret}` : undefined, from: p.parent ? [pos.get(p.parent.id).x, pos.get(p.parent.id).y] : undefined }));
        if (p.parent) items.push(edge('e' + n.id, p.parent.id, n.id, { arrow: true, c: done ? 'ok' : undefined }));
      }
      items.push(label('legend', 8, this.size(v, s)[1] - 8, '藍框 = 還在呼叫堆疊上　綠框 = 已回傳', { anchor: 'start', sub: true }));
      return items;
    },
    run(a, v, s, rec) {
      s.seen.clear();
      s.done.clear();
      let calls = 0;
      const vars = (d) => ({ 呼叫次數: calls, 堆疊深度: d });
      rec('準備呼叫。每一次呼叫會多一個框；框沒變綠之前，都還佔著堆疊空間。', { vars: vars(0) });
      const visit = (n, d) => {
        calls++;
        s.seen.add(n.id);
        rec(n.call ?? `呼叫 <code>${esc(n.name)}</code>`, { line: n.line, c: { [n.id]: 'hl' }, vars: vars(d) });
        n.kids.forEach((k) => visit(k, d + 1));
        s.done.add(n.id);
        rec(n.back ?? `<code>${esc(n.name)}</code> 回傳 <b>${esc(n.ret ?? '')}</b>`, { line: n.backLine ?? n.line, c: { [n.id]: 'hl' }, vars: vars(d) });
      };
      visit(s.t.root, 1);
      rec(summary ? summary(v, calls, s.t.depth + 1) : `完成。共 <b>${calls}</b> 次呼叫，堆疊最深 <b>${s.t.depth + 1}</b> 層。`, { vars: vars(0) });
    },
  };
}
