/* 三份互動筆記的共用資料：SEO 文案、知識節點索引、統計數字。
   知識節點直接從章節頁原始碼解析，章節改了搜尋與首頁會跟著更新。 */
const sources = import.meta.glob<string>('../../pages/notes/{computer-network,computer-organization,data-structure}/*.astro', {
	query: '?raw',
	import: 'default',
	eager: true,
});

export const AUTHOR = { name: 'Rduan (陳宥端)', url: 'https://rduan.org/' };
export const SCHOOL = '國立臺北科技大學資訊工程系';

export const courses = {
	'computer-network': {
		name: '計算機網路',
		en: 'Computer Networking',
		short: '計網筆記',
		seoTitle: '計算機網路互動筆記｜用動畫看懂 TCP、路由、子網路',
		description: '用動畫與圖解學計算機網路 (Computer Networking)：延遲、HTTP、DNS、TCP 壅塞控制、子網路、路由演算法、CSMA/CD，可逐步播放操作，附知識節點搜尋與考試重點。',
		keywords: ['計算機網路', 'Computer Networking', '網路概論', 'TCP', 'HTTP', 'DNS', '子網路 CIDR', 'Dijkstra', 'CSMA/CD', '動畫筆記'],
		tryWords: ['TCP', 'NAT', 'DHCP', 'CRC'],
		pages: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6'],
		labels: ['Ch1 網路概論', 'Ch2 應用層', 'Ch3 傳輸層', 'Ch4 資料平面', 'Ch5 控制平面', 'Ch6 鏈結層'],
	},
	'computer-organization': {
		name: '計算機組織',
		en: 'Computer Organization',
		short: '計組筆記',
		seoTitle: '計算機組織互動筆記｜用動畫看懂 Pipeline 與 Hazard',
		description: '用動畫與圖解學計算機組織 (Computer Organization)：MIPS 單週期 Datapath、Control Signals、Pipeline、Forwarding、Stall、Branch Prediction，可逐步播放，附知識節點搜尋與考試重點。',
		keywords: ['計算機組織', 'Computer Organization', 'MIPS', 'Datapath', 'Pipeline', 'Data Hazard', 'Forwarding', 'Branch Prediction', '動畫筆記'],
		tryWords: ['Forwarding', 'Stall', 'Datapath', 'Branch'],
		pages: ['single', 'pipeline', 'datahazard', 'controlhazard'],
		labels: ['階段 1 單週期處理器', '階段 2 Pipelined 處理器', '階段 3 Data Hazard', '階段 4 控制流程與例外'],
	},
	'data-structure': {
		name: '資料結構',
		en: 'Data Structures',
		short: '資結筆記',
		seoTitle: '資料結構互動筆記｜用動畫看懂 Stack、樹、Heap、雜湊',
		description: '用動畫學資料結構 (Data Structures)：遞迴、Big-O、Stack、Queue、Linked List、二元搜尋樹、Heap、Hash Table，每個操作都能逐步播放、倒回、自己輸入資料。',
		keywords: ['資料結構', 'Data Structures', '演算法', 'Big-O', 'Stack', 'Queue', 'Linked List', 'Binary Search Tree', 'Heap', 'Hash Table', '動畫筆記'],
		tryWords: ['Stack', 'Heap', 'BST', 'Hash'],
		pages: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7'],
		labels: ['Ch1 遞迴', 'Ch2 分析', 'Ch3 陣列・堆疊・佇列', 'Ch4 鏈結串列', 'Ch5 樹', 'Ch6 優先佇列', 'Ch7 映射・雜湊'],
	},
};

export type CourseId = keyof typeof courses;

export interface Node {
	title: string;
	chapter: string;
	url: string;
	level: number;
	text: string;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const plain = (html: string) =>
	html
		.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ')
		.replace(/<\/?(b|i|em|strong|code|sub|sup|span|a)\b[^>]*>/g, '')
		.replace(/<[A-Za-z\/!][^>]*>/g, ' ')
		.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
		.replace(/&(\w+);/g, (all, name) => entities[name] ?? all)
		.replace(/\s+/g, ' ')
		.trim();

const source = (course: CourseId, page: string) => sources[`../../pages/notes/${course}/${page}.astro`] ?? '';

/* h2 的錨點掛在外層 section，h3／h4 掛在自己身上 */
const heading = /<section class="topic" id="([^"]+)">\s*<h2[^>]*>([\s\S]*?)<\/h2>|<h([34]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\3>/g;

export function nodesOf(course: CourseId): Node[] {
	const { pages, labels } = courses[course];
	return pages.flatMap((page, i) => {
		const body = source(course, page).replace(/^---[\s\S]*?\n---/, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
		const found = [...body.matchAll(heading)];
		return found.map((m, k) => ({
			title: plain((m[2] ?? m[5]).replace(/<small>[\s\S]*?<\/small>|<span class="star"[\s\S]*?<\/span>/g, '')),
			chapter: labels[i],
			url: `/notes/${course}/${page}/#${m[1] ?? m[4]}`,
			level: m[1] ? 2 : Number(m[3]),
			text: plain(body.slice(m.index + m[0].length, found[k + 1]?.index ?? body.length)),
		}));
	});
}

export function statsOf(course: CourseId) {
	const all = courses[course].pages.map((p) => source(course, p)).join('\n');
	return {
		chapters: courses[course].pages.length,
		sims: (all.match(/data-sim=/g) ?? []).length,
		nodes: nodesOf(course).length,
	};
}
