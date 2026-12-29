#!/usr/bin/env node
// The pages people find through a search engine (Mattis, 2026-12-29:
// "new thread: SEO marketing!", and "Yes, run it" to the plan in the
// app repository's docs/business.md, "Search: where it stands and the
// plan"). Each page answers one thing people type into Google, from
// the old books, and ends with the app.
//
//   node scripts/build-learn.mjs
//
// reads every data/learn/<slug>.html and writes learn/<slug>/index.html
// and learn/index.html (the list). The folder learn/ is rebuilt whole.
// scripts/build-sky.mjs puts the same pages in sitemap.xml, through
// learnPages() below, because that script writes the sitemap every
// night.
//
// A SOURCE FILE is the page's body as plain HTML, under one comment
// that holds its facts as JSON:
//
//   <!--{ "order": 1, "title": "…", "description": "…", "kicker": "…",
//         "h1": "…", "lede": "…", "updated": "2026-12-29",
//         "list": "one line for the list page" }-->
//
// THE RULES FOR THE WORDS, so the next page keeps them:
// - Every quotation was read in the named book for this page, and
//   keeps the old spelling. Nothing is quoted from memory. A line
//   that could not be read in its source is left out.
// - The title is what a person types, not the app's name. The app's
//   name stands once at the foot with its own line, and that line
//   never says "magic" or "practice" again.
// - No promise of a result, nothing about health or money.
//
// THE LOOK is the front page's: Cormorant Garamond on #070605, amber
// #E99E5E. Unlike the front page these pages do not wait for the font
// and do not fade in: they are for reading, and a search engine and a
// slow phone both get the words at once.
//
// THE STORE LINKS carry one name for all these pages, "seo", so the
// stores count the installs that came through them (Google Play as
// the install referrer, the App Store as the campaign; the provider
// number is the front page's PT). One name and not one per page:
// Apple shows a name only once five people have installed through it.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'data', 'learn');
const OUT = join(ROOT, 'learn');
const SITE = 'https://practicingmagic.app';
const PT = '129181871';
const TAG = 'seo';
const IOS = `https://apps.apple.com/app/apple-store/id6791719419?pt=${PT}&amp;ct=${TAG}&amp;mt=8`;
const ANDROID = `https://play.google.com/store/apps/details?id=io.lightly.arcana&amp;referrer=${encodeURIComponent(`utm_source=${TAG}&utm_medium=search&utm_campaign=arcana`)}`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Every page's facts, in the order of the list. Used by build-sky.mjs for the sitemap too. */
export function learnPages() {
  if (!existsSync(SRC)) return [];
  return readdirSync(SRC)
    .filter((f) => f.endsWith('.html'))
    .map((f) => {
      const text = readFileSync(join(SRC, f), 'utf8');
      const m = /^<!--(\{[\s\S]*?\})-->\s*/.exec(text);
      if (!m) throw new Error(`${f}: no facts comment at the top`);
      const facts = JSON.parse(m[1]);
      for (const key of ['order', 'title', 'description', 'kicker', 'h1', 'lede', 'updated', 'list']) {
        if (facts[key] === undefined) throw new Error(`${f}: "${key}" is missing`);
      }
      const slug = f.replace(/\.html$/, '');
      return { ...facts, slug, url: `${SITE}/learn/${slug}/`, body: text.slice(m[0].length) };
    })
    .sort((a, b) => a.order - b.order);
}

const MARK = (size) => `<svg aria-hidden="true" viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="#E99E5E" stroke-width="1" style="overflow: visible;">
      <mask id="m${size}"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask>
      <g mask="url(#m${size})"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g>
      <rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect>
    </svg>`;

const NAME = `P<span class="sc">racticing</span> M<span class="sc">agic</span>`;

const STYLE = `
  html, body { margin: 0; padding: 0; background: #070605; }
  * { box-sizing: border-box; }
  body { color: #EFE7D9; font-family: 'Cormorant Garamond', Garamond, Georgia, serif; font-size: 22px; line-height: 1.5; -webkit-text-size-adjust: 100%; }
  a { color: #E99E5E; text-decoration: none; }
  a:hover, a:active { color: #EFE7D9; }
  a:focus-visible { outline: 1px solid #FAB36D; outline-offset: 4px; border-radius: 2px; }
  .sc { font-variant-caps: all-small-caps; font-feature-settings: 'c2sc' 1, 'smcp' 1; letter-spacing: 0.09em; }
  .top { display: flex; justify-content: center; padding: 44px 24px 0; }
  .top a { display: flex; align-items: center; gap: 14px; color: #EEDBC1; font-size: 22px; letter-spacing: 0.05em; padding: 8px 0; }
  .top a:hover { color: #FAB36D; }
  main { max-width: 680px; margin: 0 auto; padding: 72px 24px 0; }
  .kicker { font-size: 12px; font-weight: 500; line-height: 1.4; letter-spacing: 0.34em; text-transform: uppercase; color: #E99E5E; margin: 0 0 28px; }
  h1 { margin: 0; font-weight: 400; font-size: clamp(36px, 7.2vw, 58px); line-height: 1.08; letter-spacing: 0.01em; text-wrap: balance; }
  .lede { margin: 32px 0 0; font-style: italic; font-weight: 300; font-size: clamp(24px, 3.4vw, 28px); line-height: 1.4; text-wrap: pretty; }
  h2 { margin: 76px 0 0; font-weight: 400; font-size: clamp(28px, 4.6vw, 36px); line-height: 1.15; text-wrap: balance; }
  h3 { margin: 44px 0 0; font-weight: 500; font-size: 24px; line-height: 1.2; }
  p, ul, ol, dl, blockquote, table { margin: 22px 0 0; }
  ul, ol { padding-left: 1.2em; }
  li { margin-top: 10px; }
  li::marker { color: #E99E5E; }
  blockquote { margin-left: 0; margin-right: 0; padding-left: 22px; border-left: 1px solid #E99E5E; font-style: italic; color: #EEDBC1; }
  .src { margin-top: 10px; font-size: 16px; line-height: 1.4; letter-spacing: 0.04em; color: #C8B39C; font-style: normal; }
  q { quotes: '“' '”'; color: #EEDBC1; font-style: italic; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; vertical-align: top; padding: 14px 0; border-top: 1px solid #2A2118; }
  tr:last-child th, tr:last-child td { border-bottom: 1px solid #2A2118; }
  th { width: 30%; padding-right: 18px; font-size: 12px; font-weight: 500; line-height: 1.9; letter-spacing: 0.3em; text-transform: uppercase; color: #E99E5E; }
  td .src { display: block; margin-top: 6px; }
  .more { margin: 96px 0 0; padding: 0; list-style: none; }
  .more li { margin: 0; border-top: 1px solid #2A2118; }
  .more li:last-child { border-bottom: 1px solid #2A2118; }
  .more a { display: block; padding: 18px 0; color: #EFE7D9; }
  .more a:hover { color: #FAB36D; }
  .more span { display: block; font-size: 18px; color: #C8B39C; }
  .app { margin: 110px 0 0; padding: 96px 24px 40px; border-top: 1px solid #2A2118; display: grid; justify-items: center; text-align: center; }
  .app .name { margin: 36px 0 0; font-size: clamp(34px, 7vw, 52px); line-height: 1.05; letter-spacing: 0.05em; }
  .app .line { margin: 22px 0 0; font-style: italic; font-weight: 300; font-size: clamp(22px, 2.6vw, 26px); line-height: 1.3; max-width: 22em; text-wrap: balance; }
  .app .stores { margin: 44px 0 0; display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 4px 6px; font-size: 25px; line-height: 1.2; letter-spacing: 0.02em; }
  .app .stores a { padding: 8px 12px; }
  .app .stores span { color: #C8B39C; }
  footer { padding: 56px 24px 72px; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 36px; font-size: 18px; letter-spacing: 0.04em; }
  footer a { color: #EEDBC1; padding: 8px 0; }
  footer a:hover { color: #FAB36D; }
`;

function shell({ title, description, url, updated, kicker, h1, lede, body, more, article }) {
  const ld = article
    ? `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: h1,
        description,
        dateModified: updated,
        datePublished: article.published ?? updated,
        mainEntityOfPage: url,
        author: { '@type': 'Organization', name: 'Practicing Magic', url: `${SITE}/` },
        publisher: { '@type': 'Organization', name: 'Practicing Magic', url: `${SITE}/` },
      })}</script>\n`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#070605">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:site_name" content="Practicing Magic">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/preview.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="apple-itunes-app" content="app-id=6791719419, affiliate-data=pt=${PT}&amp;ct=${TAG}">
<link rel="icon" href="/icon-1024.png" type="image/png">
<!-- Written by scripts/build-learn.mjs from data/learn/. Change the source, not this file. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,300;1,400&amp;display=swap" rel="stylesheet">
<style>${STYLE}</style>
${ld}</head>
<body>
<div class="top"><a href="/">${MARK(22)}<span>${NAME}</span></a></div>
<main>
  <p class="kicker">${esc(kicker)}</p>
  <h1>${esc(h1)}</h1>
  <p class="lede">${esc(lede)}</p>
${body}
${more}
</main>
<div class="app">
  ${MARK(48)}
  <p class="name">${NAME}</p>
  <p class="line">Learn the craft of alchemy, correspondence, and dreams.</p>
  <div class="stores"><a href="${IOS}">App Store</a><span>&amp;</span><a href="${ANDROID}">Google Play</a></div>
</div>
<footer><a href="/learn/">Read more</a><a href="/privacy/">Privacy</a><a href="https://lightly.io" rel="noopener">By Lightly</a></footer>
</body>
</html>
`;
}

const moreList = (pages, heading) =>
  pages.length
    ? `  <h2>${heading}</h2>\n  <ul class="more" style="margin-top: 32px;">\n${pages
        .map((p) => `    <li><a href="/learn/${p.slug}/">${esc(p.h1)}<span>${esc(p.list)}</span></a></li>`)
        .join('\n')}\n  </ul>`
    : '';

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function main() {
  const pages = learnPages();
  rmSync(OUT, { recursive: true, force: true });
  for (const p of pages) {
    write(
      join(OUT, p.slug, 'index.html'),
      shell({ ...p, more: moreList(pages.filter((o) => o.slug !== p.slug), 'Read next'), article: { published: p.published } }),
    );
  }
  const newest = pages.map((p) => p.updated).sort().pop();
  write(
    join(OUT, 'index.html'),
    shell({
      title: 'Learn real magic: the old books, read plainly',
      description: 'Short pages on real magic as the old books teach it: the planets and their correspondences, each day of the week, and how to begin. Every line names its source.',
      url: `${SITE}/learn/`,
      updated: newest,
      kicker: 'Read',
      h1: 'Real magic, from the old books',
      lede: 'Short pages on the craft as it was written down. Every line names the book it comes from.',
      body: '',
      more: `  <ul class="more" style="margin-top: 56px;">\n${pages
        .map((p) => `    <li><a href="/learn/${p.slug}/">${esc(p.h1)}<span>${esc(p.list)}</span></a></li>`)
        .join('\n')}\n  </ul>`,
      article: null,
    }),
  );
  console.log(`learn: ${pages.length} pages and the list`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
