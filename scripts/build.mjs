/**
 * Build the spinip.github.io pages from Markdown sources.
 *
 *   content/blog/<lang>/<date>-<slug>.md   ->  blog/<date>-<slug>/index.html
 *                                             zh/blog/<date>-<slug>/index.html
 *   content/pages/<lang>/index.md           ->  index.html / zh/index.html
 *   src/layout.html + src/style.css         ->  the chrome every page wears
 *   src/site.json                            ->  site constants (nav, groups, repo)
 *
 * Output lands in the served root (GitHub Pages serves this repo root), so
 * the Markdown sources and the build script sit next to the pages they
 * produce. robots.txt keeps /content/, /src/ and /scripts/ out of the index.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import { createHighlighter } from 'shiki';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.SPINIP_SITE || 'https://spinip.github.io';
const OUT = process.env.SPINIP_OUT || ROOT;

const site = JSON.parse(readFileSync(join(ROOT, 'src/site.json'), 'utf8'));
const layout = readFileSync(join(ROOT, 'src/layout.html'), 'utf8');
const css = readFileSync(join(ROOT, 'src/style.css'), 'utf8');

const LANGS = {
  en: { htmlLang: 'en', ogLocale: 'en_US', alt: 'zh', dir: '', label: 'English' },
  zh: { htmlLang: 'zh-Hans', ogLocale: 'zh_CN', alt: 'en', dir: '/zh', label: '中文' },
};

const ORG = {
  '@type': 'Organization',
  '@id': `${SITE}/#app`,
  name: site.name,
  url: `${SITE}/`,
};

// ---------------------------------------------------------------- markdown

const highlighter = await createHighlighter({
  themes: ['github-dark'],
  langs: ['bash', 'yaml', 'json', 'text'],
});

const LANG_ALIAS = { sh: 'bash', shell: 'bash', console: 'bash', zsh: 'bash', yml: 'yaml' };

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
  highlight(code, lang) {
    const l = LANG_ALIAS[lang] || lang;
    const known = highlighter.getLoadedLanguages().includes(l);
    return highlighter.codeToHtml(code, {
      lang: known ? l : 'text',
      theme: 'github-dark',
    });
  },
});

// tables scroll on their own instead of stretching the page
md.renderer.rules.table_open = () => '<div class="tablewrap"><table>';
md.renderer.rules.table_close = () => '</table></div>';

// heading anchors: ## Title -> <h2 id="title" tabindex="-1">
md.core.ruler.push('heading_anchor', (state) => {
  const seen = new Map();
  state.tokens.forEach((tok, i) => {
    if (tok.type !== 'heading_open') return;
    const inline = state.tokens[i + 1];
    const text = inline.content || '';
    let id = text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');
    const n = seen.get(id) || 0;
    seen.set(id, n + 1);
    if (n) id = `${id}-${n}`;
    tok.attrSet('id', id);
    tok.attrSet('tabindex', '-1');
  });
});

// ---------------------------------------------------------------- sources

function isoDate(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function outlineOf(html) {
  return [...html.matchAll(/<h([23])[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({
    id: m[2],
    text: m[3].replace(/<[^>]+>/g, ''),
    level: Number(m[1]),
  }));
}

function loadPosts(lang) {
  const dir = join(ROOT, 'content/blog', lang);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const file = join(dir, f);
      const { data, content } = matter(readFileSync(file, 'utf8'));
      const html = md.render(content);
      return {
        lang,
        stem: f.replace(/\.md$/, ''),
        file,
        mtime: statSync(file).mtime,
        title: data.title || site.name,
        desc: data.desc || '',
        date: isoDate(data.date),
        group: data.group || 'notes',
        order: Number(data.order ?? 100),
        html,
        outline: outlineOf(html),
      };
    })
    .sort((a, b) => a.order - b.order || a.stem.localeCompare(b.stem));
}

const posts = { en: loadPosts('en'), zh: loadPosts('zh') };
const byStem = {
  en: new Map(posts.en.map((p) => [p.stem, p])),
  zh: new Map(posts.zh.map((p) => [p.stem, p])),
};

// ---------------------------------------------------------------- chrome

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function urlFor(lang, stem) {
  return `${SITE}${LANGS[lang].dir}/blog/${stem}/`;
}

function blogUrl(lang) {
  return `${SITE}${LANGS[lang].dir}/blog/`;
}

function homeUrl(lang) {
  return `${SITE}${LANGS[lang].dir}/`;
}

const ICONS = {
  home: '<svg class="ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2.5 7 8 2.5 13.5 7v6.5a1 1 0 0 1-1 1h-3V10h-4v4.5h-3a1 1 0 0 1-1-1z" stroke-linejoin="round"/></svg>',
  list: '<svg class="ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" stroke-linecap="round"/></svg>',
};

const CHEV = '<svg class="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 4 4 4-4 4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * The sidebar has two independent regions:
 *   - an outline panel (the current page's sections), fixed height, own scroll
 *   - the nav tree (pages + collapsible groups), own scroll
 * Their shapes never change between pages, so clicking a menu entry never
 * moves the menu.
 */
function sidebarHtml(lang, currentStem, currentPath, outline) {
  const dir = LANGS[lang].dir;
  const homeHref = dir ? '/zh/' : '/';
  const blogHref = dir ? '/zh/blog/' : '/blog/';

  // region 1: the outline of the current page
  const o = [];
  o.push(`  <div class="outline-panel">`);
  o.push(`    <p class="panelhead">${esc(lang === 'zh' ? '本页' : 'On this page')}</p>`);
  for (const h of outline || []) {
    o.push(`    <a class="item anchor${h.level === 3 ? ' sub' : ''}" href="#${h.id}">${esc(h.text)}</a>`);
  }
  o.push(`  </div>`);

  // region 2: the nav tree
  const n = [];
  const homeCur = currentPath === homeHref;
  n.push(`    <a class="item lvl1${homeCur ? ' current' : ''}" href="${homeHref}">${ICONS.home}${lang === 'zh' ? '首页' : 'Home'}</a>`);
  const blogCur = currentPath === blogHref;
  n.push(`    <a class="item lvl1${blogCur ? ' current' : ''}" href="${blogHref}">${ICONS.list}${lang === 'zh' ? '博客' : 'Blog'}</a>`);
  for (const g of site.groups) {
    const items = posts[lang].filter((x) => x.group === g.id);
    const hasCurrent = items.some((p) => p.stem === currentStem);
    n.push(`    <button class="item group" data-group="${g.id}" aria-expanded="true">${CHEV}<span>${esc(g[lang])}</span></button>`);
    for (const p of items) {
      const cur = p.stem === currentStem;
      n.push(`    <a class="item lvl2${cur ? ' current' : ''}" href="${dir}/blog/${p.stem}/">${esc(p.title)}</a>`);
    }
  }
  n.push(`    <div class="sep"></div>`);
  n.push(`    <p class="grouplabel">${esc(lang === 'zh' ? '项目' : 'Project')}</p>`);
  for (const l of site.project[lang]) {
    n.push(`    <a class="item lvl1 ext" href="${l.href}">${esc(l.label)}</a>`);
  }
  o.push(`  <nav class="side-nav">`);
  o.push(...n);
  o.push(`  </nav>`);
  return o.join('\n');
}

function navHtml(lang, currentHref) {
  return site.nav[lang]
    .map((l) => {
      const cur = l.href === currentHref ? ' aria-current="page"' : '';
      return `    <a href="${l.href}"${cur}>${esc(l.label)}</a>`;
    })
    .join('\n');
}

function fill(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : ''));
}

function page({ lang, stem, title, desc, body, jsonld, ogType, canonical, altCanonical, currentHref, currentPath, navw, sidebarOutline }) {
  const L = LANGS[lang];
  const altUrl = altCanonical || urlFor(L.alt, stem);
  const sw = site.switch[lang];
  const vars = {
    htmlLang: L.htmlLang,
    title: esc(title),
    desc: esc(desc),
    canonical: canonical || urlFor(lang, stem),
    altCanonical: altUrl,
    altHtmlLang: LANGS[L.alt].htmlLang,
    xDefaultCanonical: canonical || urlFor('en', stem),
    ogType,
    ogLocale: L.ogLocale,
    ogLocaleAlt: LANGS[L.alt].ogLocale,
    jsonld,
    body,
    sidebar: sidebarHtml(lang, stem, currentPath, sidebarOutline),
    product: site.product[lang],
    nav: navHtml(lang, currentHref),
    site: SITE,
    repo: site.repo,
    homeHref: L.dir ? '/zh/' : '/',
    blogHref: L.dir ? '/zh/blog/' : '/blog/',
    blogLabel: lang === 'zh' ? '博客' : 'Blog',
    switchHref: altUrl,
    switchLabel: sw.label,
    switchHreflang: sw.hreflang,
    switchAria: sw.aria,
    toggleAria: lang === 'zh' ? '展开或收起侧栏' : 'Toggle sidebar',
    skipLabel: lang === 'zh' ? '跳到正文' : 'Skip to content',
    navLabel: lang === 'zh' ? '主导航' : 'Main',
    sidebarLabel: lang === 'zh' ? '侧栏目录' : 'Sidebar',
    resizeLabel: lang === 'zh' ? '拖动调整侧栏宽度（左右方向键也可）' : 'Resize the sidebar (arrow keys work too)',
    adSlot: site.ad.slot,
    navw: String(navw || 272),
  };
  return fill(layout, vars);
}

function jsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

// ---------------------------------------------------------------- articles

function postListHtml(lang, groups) {
  const L = LANGS[lang];
  const blocks = [];
  for (const g of site.groups) {
    if (groups && !groups.includes(g.id)) continue;
    const items = posts[lang].filter((p) => p.group === g.id);
    if (!items.length) continue;
    blocks.push(`  <p class="groupname">${esc(g[lang])}</p>
  <ul class="postlist">
${items
  .map(
    (p) => `    <li>
      <div class="post">
        <h2><a href="${L.dir}/blog/${p.stem}/">${esc(p.title)}</a></h2>
        <p>${esc(p.desc)}</p>
        <span class="chip">${esc(p.date)}</span>
      </div>
    </li>`,
  )
  .join('\n')}
  </ul>`);
  }
  return blocks.join('\n');
}

function articlePage(lang, p) {
  const L = LANGS[lang];
  const url = urlFor(lang, p.stem);
  const list = posts[lang];
  const idx = list.findIndex((x) => x.stem === p.stem);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

  const nav = [];
  nav.push(`  <a class="back" href="${L.dir}/blog/">${lang === 'zh' ? '← 返回博客' : '← Back to the blog'}</a>`);
  if (prev) {
    nav.push(
      `  <a href="${L.dir}/blog/${prev.stem}/"><span class="k">${lang === 'zh' ? '上一篇' : 'Previous'}</span>${esc(prev.title)}</a>`,
    );
  }
  if (next) {
    nav.push(
      `  <a href="${L.dir}/blog/${next.stem}/"><span class="k">${lang === 'zh' ? '下一篇' : 'Next'}</span>${esc(next.title)}</a>`,
    );
  }

  const body = `<article class="prose">
  <p class="crumbs"><a href="${L.dir ? '/zh/' : '/'}">SpinIP</a> › <a href="${L.dir}/blog/">${lang === 'zh' ? '博客' : 'Blog'}</a> › ${esc(p.title)}</p>
  <h1>${esc(p.title)}</h1>
  <p class="meta">${esc(p.date)}</p>
${p.html}
  <nav class="postnav" aria-label="${lang === 'zh' ? '继续读' : 'Keep reading'}">
${nav.join('\n')}
  </nav>
</article>`;

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      {
        '@type': 'BlogPosting',
        '@id': `${url}#post`,
        headline: p.title,
        description: p.desc,
        datePublished: p.date,
        dateModified: p.mtime.toISOString().slice(0, 10),
        inLanguage: lang,
        url,
        author: { '@id': `${SITE}/#app` },
        publisher: { '@id': `${SITE}/#app` },
        isPartOf: { '@id': `${blogUrl(lang)}#blog` },
        mainEntityOfPage: { '@id': `${url}#post` },
      },
      {
        '@type': 'Blog',
        '@id': `${blogUrl(lang)}#blog`,
        url: blogUrl(lang),
        name: lang === 'zh' ? 'SpinIP 博客' : 'SpinIP Blog',
        inLanguage: lang,
        publisher: { '@id': `${SITE}/#app` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SpinIP', item: homeUrl(lang) },
          { '@type': 'ListItem', position: 2, name: lang === 'zh' ? '博客' : 'Blog', item: blogUrl(lang) },
          { '@type': 'ListItem', position: 3, name: p.title, item: url },
        ],
      },
    ],
  };

  return page({
    lang,
    stem: p.stem,
    title: p.title,
    desc: p.desc,
    body,
    jsonld: jsonLd(ld),
    ogType: 'article',
    currentHref: L.dir ? '/zh/blog/' : '/blog/',
    currentPath: L.dir ? '/zh/blog/' : '/blog/',
    sidebarOutline: p.outline,
  });
}

// ---------------------------------------------------------------- index

function indexPage(lang) {
  const L = LANGS[lang];
  const indexOutline = site.groups.map((g) => ({ id: 'group-' + g.id, text: g[lang], level: 2 }));
  const title = lang === 'zh' ? '博客' : 'Blog';
  const desc =
    lang === 'zh'
      ? '从一台机器测量 CDN 边缘的场景指南，以及背后的设计与结算笔记。'
      : 'Field guides for measuring CDN edges from one machine, plus the design and ship notes behind them.';
  const body = `<article class="prose">
  <h1>${esc(title)}</h1>
  <p class="meta">${posts[lang].length} ${lang === 'zh' ? '篇文章' : 'posts'} · ${esc(site.tagline[lang])}</p>
${postListHtml(lang, null)}
</article>`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      {
        '@type': 'Blog',
        '@id': `${blogUrl(lang)}#blog`,
        url: blogUrl(lang),
        name: `SpinIP ${title}`,
        inLanguage: lang,
        description: desc,
        publisher: { '@id': `${SITE}/#app` },
        blogPost: posts[lang].map((p) => ({
          '@type': 'BlogPosting',
          '@id': `${urlFor(lang, p.stem)}#post`,
          headline: p.title,
          description: p.desc,
          datePublished: p.date,
          dateModified: p.mtime.toISOString().slice(0, 10),
          url: urlFor(lang, p.stem),
          author: { '@id': `${SITE}/#app` },
        })),
      },
    ],
  };
  return page({
    lang,
    stem: 'index',
    title,
    desc,
    body,
    jsonld: jsonLd(ld),
    ogType: 'website',
    canonical: blogUrl(lang),
    altCanonical: blogUrl(L.alt),
    currentHref: L.dir ? '/zh/blog/' : '/blog/',
    currentPath: L.dir ? '/zh/blog/' : '/blog/',
    sidebarOutline: indexOutline,
  });
}

// ---------------------------------------------------------------- pages

const landings = {};

function loadPage(lang) {
  const file = join(ROOT, 'content/pages', lang, 'index.md');
  if (!existsSync(file)) return null;
  const { data, content } = matter(readFileSync(file, 'utf8'));
  const html = md.render(content);
  const p = { title: data.title || site.name, desc: data.desc || '', html, outline: outlineOf(html) };
  landings[lang] = p.outline;
  return p;
}

function landingPage(lang) {
  const p = loadPage(lang);
  if (!p) return null;
  const L = LANGS[lang];
  const url = homeUrl(lang);
  const body = `<article class="prose landing">
${p.html}
</article>`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      {
        '@type': 'WebSite',
        '@id': `${url}#website`,
        url,
        name: site.name,
        inLanguage: lang,
        description: p.desc,
        publisher: { '@id': `${SITE}/#app` },
      },
    ],
  };
  return page({
    lang,
    stem: '__home__',
    title: p.title,
    desc: p.desc,
    body,
    jsonld: jsonLd(ld),
    ogType: 'website',
    outline: p.outline,
    outlineLabel: lang === 'zh' ? '概览' : 'Overview',
    canonical: url,
    altCanonical: homeUrl(L.alt),
    currentHref: L.dir ? '/zh/' : '/',
    currentPath: L.dir ? '/zh/' : '/',
    sidebarOutline: p.outline,
  });
}

// ---------------------------------------------------------------- outputs

function write(rel, content) {
  const path = join(OUT, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

for (const lang of ['en', 'zh']) {
  const L = LANGS[lang];
  loadPage(lang); // the landing outline is part of the sidebar tree on every page
  for (const p of posts[lang]) {
    write(`${L.dir}/blog/${p.stem}/index.html`, articlePage(lang, p));
  }
  write(`${L.dir}/blog/index.html`, indexPage(lang));
  const landing = landingPage(lang);
  if (landing) write(`${L.dir}/index.html`, landing);
}

write('style.css', css);

// ---------------------------------------------------------------- sitemap

const sitemapEntries = [];

function entry(loc, lastmod, alts) {
  sitemapEntries.push(
    `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n` +
      alts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />\n`).join('') +
      `  </url>\n`,
  );
}

const newest = (lang) => {
  const times = posts[lang].map((p) => p.mtime.getTime());
  return new Date(times.length ? Math.max(...times) : Date.now()).toISOString().slice(0, 10);
};

for (const lang of ['en', 'zh']) {
  const L = LANGS[lang];
  entry(
    homeUrl(lang),
    newest(lang),
    [
      { hreflang: 'en', href: homeUrl('en') },
      { hreflang: 'zh-Hans', href: homeUrl('zh') },
      { hreflang: 'x-default', href: homeUrl('en') },
    ],
  );
  entry(
    blogUrl(lang),
    newest(lang),
    [
      { hreflang: 'en', href: blogUrl('en') },
      { hreflang: 'zh-Hans', href: blogUrl('zh') },
      { hreflang: 'x-default', href: blogUrl('en') },
    ],
  );
}

for (const stem of new Set([...byStem.en.keys(), ...byStem.zh.keys()])) {
  const alts = [];
  if (byStem.en.has(stem)) alts.push({ hreflang: 'en', href: urlFor('en', stem) });
  if (byStem.zh.has(stem)) alts.push({ hreflang: 'zh-Hans', href: urlFor('zh', stem) });
  alts.push({ hreflang: 'x-default', href: urlFor('en', stem) });
  for (const lang of ['en', 'zh']) {
    const p = byStem[lang].get(stem);
    if (!p) continue;
    entry(urlFor(lang, stem), p.mtime.toISOString().slice(0, 10), alts);
  }
}

write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries.join('')}</urlset>
`,
);

write(
  'robots.txt',
  `User-agent: *
Disallow: /content/
Disallow: /src/
Disallow: /scripts/
Allow: /llms.txt
Allow: /install.sh

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: ${SITE}/sitemap.xml
`,
);

if (existsSync(join(ROOT, 'src/llms.txt'))) {
  copyFileSync(join(ROOT, 'src/llms.txt'), join(OUT, 'llms.txt'));
}

// drop pages whose source is gone
for (const lang of ['en', 'zh']) {
  const L = LANGS[lang];
  const dir = join(OUT, `${L.dir}/blog`);
  if (!existsSync(dir)) continue;
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (!item.isDirectory()) continue;
    if (!byStem[lang].has(item.name)) {
      rmSync(join(dir, item.name), { recursive: true, force: true });
      console.log(`removed stale ${L.dir}/blog/${item.name}`);
    }
  }
}

console.log(`built ${posts.en.length} en + ${posts.zh.length} zh posts -> ${OUT}`);
