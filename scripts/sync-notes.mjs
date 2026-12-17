// Builds the standalone interactive-note projects and copies them into public/notes/.
// Usage: node scripts/sync-notes.mjs [name ...]   (default: all)
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';

const names = process.argv.length > 2 ? process.argv.slice(2) : ['computer-network', 'data-structure'];

for (const name of names) {
  const source = resolve('../../ntut-note', name);
  const base = `/notes/${name}`;
  const out = resolve('public' + base);

  rmSync(out, { recursive: true, force: true });
  execSync(`npx astro build --base ${base} --outDir "${out}"`, { cwd: source, stdio: 'inherit' });

  // The notes hard-code root links such as href="/ch1", so prefix them with the base.
  for (const file of readdirSync(out, { recursive: true }).filter((f) => /\.(html|js)$/.test(f))) {
    const path = join(out, file);
    let text = readFileSync(path, 'utf8')
      .replace(/(["'`])\/(ch(?=\d|\$\{)|favicon\.(?:svg|ico))/g, `$1${base}/$2`)
      .replace(/href="\/"/g, `href="${base}/"`);
    if (file.endsWith('.html')) {
      const url = `https://rduan.org${base}/${file.replaceAll('\\', '/').replace('index.html', '')}`;
      const title = text.match(/<title>(.*?)<\/title>/)?.[1];
      text = text.replace('</head>', `<meta name="description" content="${title}：北科資工課堂筆記，附互動模擬。"><link rel="canonical" href="${url}"><script defer src="/notes/site-bar.js"></script></head>`);
    }
    writeFileSync(path, text);
  }
}
