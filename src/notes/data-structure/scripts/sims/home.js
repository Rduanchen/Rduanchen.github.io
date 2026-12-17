import { box, label, region } from '../kit.js';

/* 同樣的資料放進三種容器，拿出來的順序不同 */
const DATA = [5, 2, 8, 1, 9];
const KINDS = [
	{ p: 's', name: 'Stack（後進先出）', pick: (a) => a.length - 1 },
	{ p: 'q', name: 'Queue（先進先出）', pick: () => 0 },
	{ p: 'h', name: 'Priority Queue（最小先出）', pick: (a) => a.indexOf(Math.min(...a)) },
];
const home = {
	actions: [{ id: 'run', label: '▶ 放進去再拿出來', primary: true }],
	size: [760, 250],
	intro: '同樣依序放入 5, 2, 8, 1, 9，三種容器拿出來的順序會一樣嗎？先猜，再按播放。',
	init: () => ({ box: KINDS.map(() => []), out: KINDS.map(() => []) }),
	view(s) {
		const items = [];
		KINDS.forEach((k, r) => {
			const y = 45 + r * 82;
			items.push(label(k.p + 't', 12, y - 26, k.name, { anchor: 'start', bold: true }), region(k.p + 'r', 12, y - 18, 300, 46), label(k.p + 'o', 400, y - 26, '取出順序', { anchor: 'start', sub: true }));
			s.box[r].forEach((x, i) => items.push(box(k.p + x, 44 + i * 54, y + 5, x, { w: 46, h: 34, c: 'a', from: [44, y + 5] })));
			s.out[r].forEach((x, i) => items.push(box(k.p + x, 424 + i * 54, y + 5, x, { w: 46, h: 34, c: 'ok' })));
		});
		return items;
	},
	run(a, v, s, rec) {
		Object.assign(s, this.init());
		rec('三個容器都是空的。');
		for (const x of DATA) {
			s.box.forEach((b) => b.push(x));
			rec(`放入 ${x}。`, { hold: 700 });
		}
		for (let n = 0; n < DATA.length; n++) {
			KINDS.forEach((k, r) => s.out[r].push(s.box[r].splice(k.pick(s.box[r]), 1)[0]));
			rec(`第 ${n + 1} 次取出：stack 拿 <b>${s.out[0][n]}</b>、queue 拿 <b>${s.out[1][n]}</b>、priority queue 拿 <b>${s.out[2][n]}</b>。`, { hold: 1500 });
		}
		rec('資料一樣，<b>取出規則</b>決定了行為。第 3 章講 stack / queue，第 6 章講 priority queue。');
	},
};

export default { home };
