# maschinenlesbar-org.github.io

The website of **maschinenlesbar.org**, served at <https://maschinenlesbar.org/>
(English) and <https://maschinenlesbar.org/de/> (Deutsch): the start page of the search engine
for politics and government, the list of tools, and a blog. The search itself runs at
<https://suche.maschinenlesbar.org/> and has the same header, colours and kind of entry.

This repository also holds what all websites of maschinenlesbar.org share, see
[The kit](#the-kit-files-shared-by-all-websites). It uses [Jekyll](https://jekyllrb.com/) and one
[banira](https://sebs.github.io/banira/) web component, the copy button.

## Layout

```
site/_data/i18n/{en,de}.yml all text of the start page, the tools page and the blog's frame
                            (same keys in both, or the build fails: _plugins/i18n.rb)
site/_data/tools.json       the 34 tools: title, source, description, example, access. This list
                            makes the tools page, each tool's start page and robots.txt
site/_data/example.json     the example results on the start page
site/_layouts/              default.html (head), home.html, tools.html, blog.html, post.html, and
                            redirect.html for old addresses (/search/, /wrappers/, /open-source/)
site/_includes/             lang.html (t, home, blog_home, feed for the page's language), day.html,
                            feed.xml (Atom), structured-data.html (schema.org)
site/_posts/, site/de/_posts/  the blog posts
site/robots.txt             robots.txt for all of maschinenlesbar.org, with every site's sitemap
site/404.html               the not-found page for the whole domain (both languages, noindex)
site/favicon.*, site/apple-touch-icon.png
                            the icons, also for every other site under the domain
site/assets/img/social-*.png the link previews (1200×630), drawn by site/scripts/social-image.html
kit/                        the originals of the files shared by all websites
site/kit.json               version and checksums of the shared files copied into this site
.github/workflows/pages.yml builds site/ and deploys it to GitHub Pages
```

## Texts

Say what it is and what it does, in plain words: no slogans, no claims that were not checked. The
texts of the start page exist twice: here and, shorter, on the search's own start page
(`portal/pages.py` in the search's repository).

"Wonach Sie suchen, speichern wir nicht" has to stay true: neither the search nor the server's web
log keeps the words.

## Adding a tool

Add an entry to `site/_data/tools.json`, copy the kit (`node kit/sync.mjs`), and commit here and in
the tool's repository. `access` is left out if nobody needs an account; `documents` is the
provider's website, if the search has it.

## Writing a post

An English post is `site/_posts/YYYY-MM-DD-slug.md`, its German translation
`site/de/_posts/YYYY-MM-DD-slug.md` (the slug may differ). Front matter is a `title` and a
`ref` shared by both versions, which links them through the language switch and `hreflang`:

```markdown
---
title: Hello, world
ref: hello-world
seo_title: "Hello, world: what search engines and link previews show"   # optional
description: One sentence of at most ~155 characters for search results.  # recommended
image: /assets/img/a-1200x630-preview.png                                # optional
---

The first paragraph is the excerpt on the blog index and in the feed.
```

Layout, language and permalink (`/blog/YYYY/MM/slug/`, `/de/blog/YYYY/MM/slug/`) come from
the defaults in `site/_config.yml`. A post without a translation simply has no language
switch. Pushing it to `main` publishes it.

Discord and Bluesky are linked in the footer of every website; the addresses are in
`kit/common/_data/shell.yml`. The Discord invite must be one that never expires. The search has them
in `portal/pages.py`.

## Build and preview locally

Needs Node.js ≥ 22.12, Ruby 3.4 and Bundler.

```bash
cd site
npm ci && bundle install
npm run serve        # http://127.0.0.1:4000/
npm run build        # into site/_site/
npm test             # banira test + lint for the components
```

## The kit: files shared by all websites

This site, the 34 CLI sites and the search share files. Their originals are in `kit/`, and every
repository has copies, so each builds on its own.

```
kit/VERSION          a whole number, raised with every change of the kit or of tools.json
kit/common/          copied to all websites: the look (assets/css/style.css), header and footer
                     (_includes/site-*.html, texts in _data/shell.yml), copy button, build files
kit/cli/             copied to the CLI sites as well: layouts, texts, build scripts
kit/sync.mjs         copies and checks; it never commits or publishes
kit/sync.test.mjs    its tests
```

The search gets `style.css` and `tools.json` (tools with `documents`, for the line below its results), in
`portal/static/`; its header is in `portal/pages.py` and has to
be changed with `site-header.html`. The login page repeats the colours and the menu
(`portal/keycloak/theme/`).

- **Header:** the first row is the same everywhere: Suche, Tools, Blog, Anmelden. A tool has a second
  row with its own pages (`sub` in `site-header.html`).
- **Entries:** search results, tools and blog posts are one component, `.list`: title, below it where
  it comes from (`.from`), then a line or two.

To change a shared file:

1. Edit it in `kit/` and raise `kit/VERSION`.
2. Copy it to one site and build that: `node kit/sync.mjs fim-portal-cli`. While trying things
   out, `--force` copies again without a new version.
3. Copy it to all: `node kit/sync.mjs`. It stops at a copy that was edited in its repository
   instead of overwriting it.
4. Commit in every repository. Pushing `main` publishes a CLI site when `site/` changed, without
   a release of the program.

`node kit/sync.mjs --check` lists version and edited files of every site. An edited copy is an
error, an older version only a note. Each site also checks its own copies before it is built
(`npm run check:kit`). The script expects the repositories where they are in the workspace:
the CLIs in `../../cli/`, the search in `../../search/` (or the folder in
`SEARCH_DIR`).

## Publishing

Pushes to `main` that touch `site/` deploy automatically. One-time repo setting:
**Settings → Pages → Build and deployment → Source → "GitHub Actions"**.

## License

Licensed under **AGPL-3.0-or-later** — see [LICENSING.md](LICENSING.md). No
external code contributions are accepted ([CONTRIBUTING.md](CONTRIBUTING.md)).
