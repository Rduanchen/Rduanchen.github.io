// 筆記頁頂端的細 header：返回網站、返回筆記列表、亮暗切換。
(() => {
  if (document.getElementById('site-bar')) return;
  const root = document.documentElement;
  const ownToggle = document.querySelector('[data-set-theme]'); // 互動版筆記自帶切換鈕

  const style = document.createElement('style');
  style.textContent = `
    :root{--bar:30px}
    html{scroll-padding-top:var(--bar)}
    html body{padding-top:var(--bar)}
    #site-bar{position:fixed;inset:0 0 auto 0;height:var(--bar);z-index:100;display:flex;align-items:center;gap:16px;padding:0 14px;
      font:13px/1 system-ui,-apple-system,"Segoe UI","Microsoft JhengHei",sans-serif;background:#fff;color:#3f3f46;border-bottom:1px solid #e4e4e7}
    :root[data-theme=dark] #site-bar{background:#09090b;color:#d4d4d8;border-bottom-color:#27272a}
    #site-bar a{color:inherit;text-decoration:none;white-space:nowrap}
    #site-bar a:hover{text-decoration:underline}
    #site-bar button{all:unset;cursor:pointer;margin-left:auto;padding:4px 6px;border-radius:4px}
    #site-bar button:focus-visible,#site-bar a:focus-visible{outline:2px solid #0ea5e9}
    /* 頁面原有的固定元素往下讓出 header 的高度 */
    html body .site-header{top:var(--bar)}
    html body .side{top:calc(var(--header) + var(--bar) + 20px)}
    html body .topic{scroll-margin-top:calc(var(--header) + 16px)}
    @media (min-width:851px){html body>header{top:var(--bar)}html body nav#toc{top:calc(85px + var(--bar))}}
    @media print{#site-bar{display:none}html body{padding-top:0}}
  `;

  const bar = document.createElement('div');
  bar.id = 'site-bar';
  bar.innerHTML = '<a href="/zh-tw/">← 回 Rduan 網站</a><a href="/zh-tw/notes/">筆記列表</a>';

  if (!ownToggle) {
    const button = document.createElement('button');
    button.type = 'button';
    const label = () => {
      const dark = root.dataset.theme === 'dark';
      button.textContent = dark ? '☀ 亮色' : '☾ 暗色';
      button.setAttribute('aria-label', dark ? '切換為亮色模式' : '切換為暗色模式');
    };
    button.onclick = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch {}
      label();
    };
    label();
    bar.append(button);
  }

  document.head.append(style);
  document.body.prepend(bar);
})();
