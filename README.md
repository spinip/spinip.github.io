# spinip.github.io

SpinIP landing page and blog — https://spinip.github.io

- English landing page + Chinese landing page at `/zh/`
- Hosts `install.sh` for the one-liner: `curl -fsSL https://spinip.github.io/install.sh | sh`
- Source of truth for `install.sh` lives in [spinip/spinip](https://github.com/spinip/spinip); copies here are synced on release

## The blog is written in Markdown

```
content/blog/en/<date>-<slug>.md    #  English source
content/blog/zh/<date>-<slug>.md    #  Chinese source, same slug -> hreflang pair
src/layout.html                     #  the chrome every page wears (placeholders)
src/style.css                       #  sidebar, top bar, prose
src/site.json                       #  nav, groups, repo URL, ad slot
src/llms.txt                        #  hand-written, copied to the site root on build
scripts/build.mjs                   #  the only producer of the pages
```

Build:

```bash
npm install
npm run build      # -> blog/**, zh/blog/**, style.css, sitemap.xml, robots.txt, llms.txt
```

`npm run build` writes the pages into the repository root, because that is what
GitHub Pages serves. The sources (`content/`, `src/`, `scripts/`) are excluded
from indexing by `robots.txt`.

Frontmatter drives everything the template needs:

```yaml
---
title: "Your speed is one path, not an average"
desc: "One sentence, used for the meta description, og:description and the index card."
date: 2026-12-20
group: guides        # guides | notes  (sidebar group)
order: 1             # order inside the group
sub: "multi-CDN steering, seen from one chair"   # the line under the title in the sidebar
---
```

The sidebar is the article switcher: it lists every post by group, and the
title carries the scenario, so the sidebar alone tells you what the site
covers. The ad slot is reserved at the bottom-left of the sidebar
(`ad.slot` in `src/site.json`); it stays collapsed until it is filled.

Related: [spinip/spinip](https://github.com/spinip/spinip) (product) · [spinip/mneme](https://github.com/spinip/mneme) (private master notes)
