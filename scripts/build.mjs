/**
 * Build the spinip.github.io pages from Markdown sources.
 *
 *   content/blog/<lang>/<date>-<slug>.md   ->  blog/<date>-<slug>/index.html
 *                                             zh/blog/<date>-<slug>/index.html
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
  en: { htmlLang: 'en', ogLocale: 'en_US', alt: 'zh', dir: '' },
  zh: { htmlLang: 'zh-Hans', ogLocale: 'zh_CN', alt: 'en', dir: '/zh' },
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

// heading anchors: # Title -> <h2 id="title">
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
  });
});

// ---------------------------------------------------------------- sources

function isoDate(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function loadPosts(lang) {
  const dir = join(ROOT, 'content/blog', lang);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const file = join(dir, f);
      const { data, content } = matter(readFileSync(file, 'utf8'));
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
        html: md.render(content),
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

function sidebarHtml(lang, currentStem, outline) {
  const out = [];
  if (outline && outline.length) {
    out.push(`    <h3>${esc(lang === 'zh' ? '本页' : 'On this page')}</h3>`);
    for (const h of outline) {
      out.push(`    <a class="item anchor" href="#${h.id}">${esc(h.text)}</a>`);
    }
  }
  for (const g of site.groups) {
    out.push(`    <h3>${esc(g[lang])}</h3>`);
    for (const p of posts[lang].filter((x) => x.group === g.id)) {
      const cur = p.stem === currentStem ? ' current' : '';
      out.push(`    <a class="item${cur}" href="${LANGS[lang].dir}/blog/${p.stem}/">${esc(p.title)}</a>`);
    }
  }
  out.push('    <h3>' + esc(lang === 'zh' ? '项目' : 'Project') + '</h3>');
  for (const l of site.project[lang]) {
    out.push(`    <a class="item ext" href="${l.href}">${esc(l.label)}</a>`);
  }
  return out.join('\n');
}

function navHtml(lang) {
  return site.nav[lang].map((l) => `    <a href="${l.href}">${esc(l.label)}</a>`).join('\n');
}

function fill(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : ''));
}

function page({ lang, stem, title, desc, body, jsonld, ogType, outline, canonical, altCanonical }) {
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
    sidebar: sidebarHtml(lang, stem, outline),
    nav: navHtml(lang),
    site: SITE,
    repo: site.repo,
    homeHref: lang === 'zh' ? '/zh/' : '/',
    blogHref: lang === 'zh' ? '/zh/blog/' : '/blog/',
    blogLabel: lang === 'zh' ? '博客' : 'Blog',
    switchHref: altUrl,
    switchLabel: sw.label,
    switchHreflang: sw.hreflang,
    switchAria: sw.aria,
    toggleAria: lang === 'zh' ? '展开或收起侧栏' : 'Toggle sidebar',
    adSlot: site.ad.slot,
  };
  return fill(layout, vars);
}

// ---------------------------------------------------------------- pages

function articlePage(lang, p) {
  const L = LANGS[lang];
  const url = urlFor(lang, p.stem);
  const dateLine = p.date;
  const body = `<article class="prose">
  <h1>${esc(p.title)}</h1>
  <p class="meta">${esc(dateLine)}</p>
${p.html}
</article>`;
  const jsonld = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BlogPosting',
          '@id': `${url}#post`,
          headline: p.title,
          description: p.desc,
          datePublished: p.date,
          inLanguage: lang,
          url,
          publisher: { '@id': `${SITE}/#app` },
          mainEntityOfPage: { '@id': `${url}#post` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'SpinIP', item: `${SITE}/` },
            { '@type': 'ListItem', position: 2, name: lang === 'zh' ? '博客' : 'Blog', item: `${SITE}${L.dir}/blog/` },
            { '@type': 'ListItem', position: 3, name: p.title },
          ],
        },
      ],
    },
    null,
    2,
  );
  return page({ lang, stem: p.stem, title: p.title, desc: p.desc, body, jsonld, ogType: 'article' });
}

function indexPage(lang) {
  const L = LANGS[lang];
  const stem = 'index';
  const title = lang === 'zh' ? '博客' : 'Blog';
  const desc =
    lang === 'zh'
      ? '从一台机器测量 CDN 边缘的场景指南，以及背后的设计与结算笔记。'
      : 'Field guides for measuring CDN edges from one machine, plus the design and ship notes behind them.';
  const blocks = [];
  for (const g of site.groups) {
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
      </div>
    </li>`,
  )
  .join('\n')}
  </ul>`);
  }
  const body = `<article class="prose">
  <h1>${esc(title)}</h1>
  <p class="meta">${posts[lang].length} posts · ${esc(site.tagline)}</p>
${blocks.join('\n')}
</article>`;
  const jsonld = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Blog',
          '@id': `${SITE}${L.dir}/blog/#blog`,
          url: `${SITE}${L.dir}/blog/`,
          name: `SpinIP ${title}`,
          inLanguage: lang,
          description: desc,
          publisher: { '@id': `${SITE}/#app` },
          blogPost: posts[lang].map((p) => ({
            '@type': 'BlogPosting',
            headline: p.title,
            description: p.desc,
            datePublished: p.date,
            url: urlFor(lang, p.stem),
          })),
        },
      ],
    },
    null,
    2,
  );
  return page({ lang, stem, title, desc, body, jsonld, ogType: 'website' });
}

// ---------------------------------------------------------------- pages

function loadPage(lang) {
  const file = join(ROOT, 'content/pages', lang, 'index.md');
  if (!existsSync(file)) return null;
  const { data, content } = matter(readFileSync(file, 'utf8'));
  const html = md.render(content);
  const outline = [...html.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)].map((m) => ({
    id: m[2],
    text: m[3].replace(/<[^>]+>/g, ''),
    level: Number(m[1]),
  }));
  return { title: data.title || site.name, desc: data.desc || '', html, outline };
}

function landingPage(lang) {
  const p = loadPage(lang);
  if (!p) return null;
  const L = LANGS[lang];
  const url = `${SITE}${L.dir}/`;
  const altUrl = `${SITE}${LANGS[L.alt].dir}/`;
  const body = `<article class="prose landing">
  <h1>${esc(p.title)}</h1>
${p.html}
</article>`;
  const jsonld = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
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
    },
    null,
    2,
  );
  return page({
    lang,
    stem: '__home__',
    title: p.title,
    desc: p.desc,
    body,
    jsonld,
    ogType: 'website',
    outline: p.outline,
    canonical: url,
    altCanonical: altUrl,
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

const newest = (lang) => {
  const times = posts[lang].map((p) => p.mtime.getTime());
  return new Date(times.length ? Math.max(...times) : Date.now()).toISOString().slice(0, 10);
};

function altsFor(stem) {
  const en = byStem.en.get(stem);
  const zh = byStem.zh.get(stem);
  const list = [];
  if (en) list.push({ hreflang: 'en', href: urlFor('en', stem) });
  if (zh) list.push({ hreflang: 'zh', href: urlFor('zh', stem) });
  list.push({ hreflang: 'x-default', href: urlFor('en', stem) });
  return list;
}

for (const lang of ['en', 'zh']) {
  const L = LANGS[lang];
  const homeAlts = [
    { hreflang: 'en', href: `${SITE}/` },
    { hreflang: 'zh', href: `${SITE}/zh/` },
    { hreflang: 'x-default', href: `${SITE}/` },
  ];
  sitemapEntries.push(
    `  <url>\n    <loc>${SITE}${L.dir}/</loc>\n    <lastmod>${newest(lang)}</lastmod>\n` +
      homeAlts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />\n`).join('') +
      `  </url>\n`,
  );
  const blogAlts = [
    { hreflang: 'en', href: `${SITE}/blog/` },
    { hreflang: 'zh', href: `${SITE}/zh/blog/` },
    { hreflang: 'x-default', href: `${SITE}/blog/` },
  ];
  sitemapEntries.push(
    `  <url>\n    <loc>${SITE}${L.dir}/blog/</loc>\n    <lastmod>${newest(lang)}</lastmod>\n` +
      blogAlts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />\n`).join('') +
      `  </url>\n`,
  );
}

for (const stem of new Set([...byStem.en.keys(), ...byStem.zh.keys()])) {
  const p = byStem.en.get(stem) || byStem.zh.get(stem);
  const lastmod = p.mtime.toISOString().slice(0, 10);
  const alts = altsFor(stem);
  sitemapEntries.push(
    `  <url>\n    <loc>${urlFor('en', stem)}</loc>\n    <lastmod>${lastmod}</lastmod>\n` +
      alts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />\n`).join('') +
      `  </url>\n`,
  );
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
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (!byStem[lang].has(entry.name)) {
      rmSync(join(dir, entry.name), { recursive: true, force: true });
      console.log(`removed stale ${L.dir}/blog/${entry.name}`);
    }
  }
}

console.log(`built ${posts.en.length} en + ${posts.zh.length} zh posts -> ${OUT}`);
