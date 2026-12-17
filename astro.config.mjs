// @ts-check
import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';

import vue from '@astrojs/vue';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';

import sitemap from '@astrojs/sitemap';

// `astro dev` does not resolve folder URLs to the index.html files in public/ (GitHub Pages does).
const publicNotesIndex = {
  name: 'public-notes-index',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [path, query] = (req.url ?? '').split('?');
      if (path.startsWith('/notes/')) {
        const file = `${path.replace(/\/$/, '')}/index.html`;
        if (existsSync(new URL(`./public${file}`, import.meta.url))) {
          req.url = query ? `${file}?${query}` : file;
        }
      }
      next();
    });
  },
};

const site = 'https://rduan.org';

// Static note pages live in public/, so the sitemap integration cannot discover them on its own.
const notePages = readdirSync(new URL('./public/notes', import.meta.url), { recursive: true })
  .map((file) => String(file).replaceAll('\\', '/'))
  .filter((file) => file.endsWith('index.html'))
  .map((file) => `${site}/notes/${file.replace('index.html', '')}`);

// Chinese-only posts are also served under /blog/, but their canonical URL is the /zh-tw/ one.
const isFallbackPost = (page) => {
  const slug = new URL(page).pathname.match(/^\/blog\/([^/]+)\/$/)?.[1];
  return !!slug && !existsSync(new URL(`./src/content/blog/${slug}/en.md`, import.meta.url));
};

// https://astro.build/config
export default defineConfig({
  integrations: [vue(), mdx(), sitemap({
    customPages: notePages,
    filter: (page) => !isFallbackPost(page),
    i18n: { defaultLocale: 'en', locales: { en: 'en', 'zh-tw': 'zh-TW' } },
  })],
  site,
  vite: {
    plugins: [tailwindcss(), publicNotesIndex]
  },

  i18n: {
    defaultLocale: "en",
    locales: ["en", "zh-tw"],
    routing: {
      // false 代表預設語言 (en) 不會顯示 /en/ 前綴
      prefixDefaultLocale: false
    }
  }
});