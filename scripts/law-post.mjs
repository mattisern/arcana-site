#!/usr/bin/env node
// A post that starts from something the person already does, for
// Mattis to post by hand (docs/posts.md in the app's repo, rule 24).
// Draws the pictures a folder's post.json describes into that folder;
// sends nothing.
//
//   node scripts/law-post.mjs hoodie-post            every picture
//   node scripts/law-post.mjs hoodie-post 3-act.png  only that one
//
// Four kinds of picture, all 1080 x 1350, all in the APP'S typeface
// (Cormorant Garamond), like scripts/feature-post.mjs:
//
//   "first"  the first picture: a painting, bright, filling the top
//            `box` pixels and fading to black over `fade`; `big` (the
//            thing the person already does) and `small` in amber at
//            the foot. It carries no mark. Look at the result: the
//            words must not cover a face.
//   "law"    the second picture: a close part of the same painting
//            across the top (`at`, `zoom`), the mark on it; `lead`,
//            then `quote` in quotation marks, then `credit`. The
//            quote is PROVED against `source` (a file under texts/)
//            letter for letter, or nothing is drawn.
//   "rite"   the third picture: the same strip; `big`, then `steps`
//            one under the other, then `for` (what the act is for),
//            and at the foot the line saying the act is the app's
//            own, not the book's.
//   "copy"   the last picture: a byte copy of a last picture he has
//            said yes to (`from`, a path in this repo). It is not
//            drawn again, so it cannot change.
//
// In `lead` and in a step, *words between stars* are set in amber.
// A no-break space (  in the JSON) keeps two words on one line;
// "\n" breaks a line.
//
// No picture names its painting: his word, 2026-12-11, "too much text
// for humans".
//
// AFTER A CHANGE: raise "v" in post.json and put the same number in
// the page's picture addresses (?v=N). The site keeps a picture for
// four hours under one address. Never ask the site for the new
// address before the deploy is done; check a deploy with a throwaway
// query (?x=123), not with ?v=N.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1080;
const H = 1350;
const NAME = JSON.parse(readFileSync(join(ROOT, 'data', 'name.json'), 'utf8')).name;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;').replace(/\n/g, '<br>');
// *words* become amber.
const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const font = (file) => pathToFileURL(join(ROOT, 'fonts', file)).href;
function art(id) {
  const known = JSON.parse(readFileSync(join(ROOT, 'data', 'paintings.json'), 'utf8')).paintings.some((x) => x.id === id);
  if (!known) throw new Error(`no painting "${id}" in data/paintings.json`);
  return pathToFileURL(join(ROOT, 'paintings', `${id}.jpg`)).href;
}
const MARK = (size) =>
  `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="#D8B778" stroke-width="1" aria-hidden="true"><mask id="m"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask><g mask="url(#m)"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g><rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect></svg>`;
const BASE = `
  @font-face { font-family: 'CG'; font-weight: 300; font-style: italic; src: url('${font('CormorantGaramond_300Light_Italic.ttf')}'); }
  @font-face { font-family: 'CG'; font-weight: 400; font-style: normal; src: url('${font('CormorantGaramond_400Regular.ttf')}'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #070605; font-family: 'CG'; }`;

function firstHtml({ painting, at = 'center', box = H, fade = 520, big, small, size = 98, smallSize = 54, foot = 84 }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
  .art { position: absolute; left: 0; top: 0; width: ${W}px; height: ${box}px; background: url('${art(painting)}') ${at} / cover no-repeat; }
  .fade { position: absolute; left: 0; right: 0; top: ${box - fade}px; height: ${fade + 2}px; background: linear-gradient(180deg, rgba(7,6,5,0) 0%, rgba(7,6,5,0.5) 38%, rgba(7,6,5,0.9) 72%, #070605 100%); }
  .words { position: absolute; left: 70px; right: 70px; bottom: ${foot}px; text-align: center; text-shadow: 0 2px 26px rgba(7,6,5,0.95), 0 0 6px rgba(7,6,5,0.7); }
  h1 { font-weight: 300; font-style: italic; font-size: ${size}px; line-height: 1.03; letter-spacing: 0.003em; color: #F4EDE0; text-wrap: balance; }
  h2 { margin-top: 26px; font-weight: 300; font-style: italic; font-size: ${smallSize}px; line-height: 1.1; color: #E99E5E; }
</style></head><body><div class="art"></div><div class="fade"></div>
  <div class="words"><h1>${esc(big)}</h1><h2>${esc(small)}</h2></div>
</body></html>`;
}

// The strip of painting across the top, the mark, and a column of
// words under it: the frame of the "law" and the "rite" pictures.
function stripHtml({ painting, at = 'center', zoom = 150, box = 470 }, css, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
  .art { position: absolute; left: 0; top: 0; width: ${W}px; height: ${box}px; background: url('${art(painting)}') ${at} / ${zoom}% auto no-repeat; }
  .fade { position: absolute; left: 0; right: 0; top: ${box - 260}px; height: 262px; background: linear-gradient(180deg, rgba(7,6,5,0) 0%, rgba(7,6,5,0.6) 55%, #070605 100%); }
  .shade { position: absolute; left: 0; right: 0; top: 0; height: 190px; background: linear-gradient(180deg, rgba(7,6,5,0.55) 0%, rgba(7,6,5,0) 100%); }
  .mark { position: absolute; left: 0; right: 0; top: 52px; text-align: center; }
  .col { position: absolute; left: 92px; right: 92px; top: ${box - 50}px; bottom: 96px; display: grid; align-content: center; justify-items: center; text-align: center; color: #EFE7D9; }
  em { font-weight: 300; font-style: italic; color: #E99E5E; }
  .foot { position: absolute; left: 0; right: 0; bottom: 58px; text-align: center; font-weight: 300; font-style: italic; font-size: 32px; color: #9C8B78; }
  ${css}
</style></head><body><div class="art"></div><div class="fade"></div><div class="shade"></div>
  <div class="mark">${MARK(58)}</div>
  ${body}
</body></html>`;
}

function lawHtml(p) {
  const text = readFileSync(join(ROOT, 'texts', p.source), 'utf8');
  if (!text.includes(p.quote)) throw new Error(`${p.file}: the quote is NOT in texts/${p.source}, letter for letter. Nothing drawn.`);
  return stripHtml(p, `
  .lead { font-weight: 300; font-style: italic; font-size: 66px; line-height: 1.1; text-wrap: balance; }
  .quote { margin-top: 48px; font-weight: 400; font-size: 65px; line-height: 1.15; text-wrap: balance; }
  .credit { margin-top: 50px; font-weight: 400; font-size: 29px; line-height: 1.4; letter-spacing: 0.14em; text-transform: uppercase; color: #C8B39C; }`,
  `<div class="col">
    <div class="lead">${rich(p.lead)}</div>
    <div class="quote">“${esc(p.quote)}”</div>
    <div class="credit">${esc(p.credit)}</div>
  </div>`);
}

function riteHtml(p) {
  return stripHtml({ box: 400, ...p }, `
  .big { font-weight: 300; font-style: italic; font-size: ${p.size ?? 88}px; line-height: 1.04; text-wrap: balance; }
  .steps { margin-top: 44px; font-weight: 400; font-size: ${p.stepSize ?? 54}px; line-height: 1.16; }
  .steps p + p { margin-top: 20px; }
  .for { margin-top: 42px; font-weight: 300; font-style: italic; font-size: 44px; line-height: 1.14; color: #E99E5E; text-wrap: balance; }`,
  `<div class="col">
    <div class="big">${esc(p.big)}</div>
    <div class="steps">${p.steps.map((s) => `<p>${rich(s)}</p>`).join('')}</div>
    <div class="for">${esc(p.for)}</div>
  </div>
  <div class="foot">The act is ${esc(NAME)}’s own, not the book’s.</div>`);
}

function findChrome() {
  const places = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('no Chrome found; set CHROME to its path');
  return found;
}
function shoot(chrome, html, out) {
  rmSync(out, { force: true });
  for (let i = 0; i < 4 && !existsSync(out); i += 1) {
    const work = mkdtempSync(join(tmpdir(), 'law-post-'));
    try {
      const file = join(work, 'p.html');
      writeFileSync(file, html);
      execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`, '--allow-file-access-from-files', '--virtual-time-budget=3000', `--user-data-dir=${join(work, 'profile')}`, `--screenshot=${out}`, pathToFileURL(file).href], { stdio: 'ignore' });
    } catch { /* again */ } finally { rmSync(work, { recursive: true, force: true }); }
  }
  if (!existsSync(out)) throw new Error(`not drawn: ${out}`);
}

const [name, ...only] = process.argv.slice(2);
if (!name) throw new Error('usage: node scripts/law-post.mjs <folder> [file …]');
const folder = join(ROOT, name);
const post = JSON.parse(readFileSync(join(folder, 'post.json'), 'utf8'));
const kinds = { first: firstHtml, law: lawHtml, rite: riteHtml };
let chrome;
for (const picture of [...post.pictures, ...(post.more ?? [])]) {
  if (only.length && !only.includes(picture.file)) continue;
  const out = join(folder, picture.file);
  mkdirSync(dirname(out), { recursive: true });
  if (picture.kind === 'copy') {
    copyFileSync(join(ROOT, picture.from), out);
    console.log(`copied ${name}/${picture.file}`);
    continue;
  }
  if (!kinds[picture.kind]) throw new Error(`${picture.file}: no kind "${picture.kind}"`);
  chrome ??= findChrome();
  shoot(chrome, kinds[picture.kind](picture), out);
  console.log(`drawn ${name}/${picture.file}`);
}
console.log(`\nThe page's picture addresses must end in ?v=${post.v}.`);
