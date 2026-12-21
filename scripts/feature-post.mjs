#!/usr/bin/env node
// A post about one feature of the app, for Mattis to post by hand
// (docs/posts.md in the app's repo, rule 23). Draws the pictures a
// folder's post.json describes into that folder; sends nothing.
//
//   node scripts/feature-post.mjs hearth-post
//
// Four kinds of picture, all 1080 x 1350, all set in the APP'S
// typeface (Cormorant Garamond), because a line in the site's
// typeface over an app screen looked wrong to him:
//
//   "cover"     a first picture that has to stop a thumb: a painting
//               fills the whole picture, with one `big` line and
//               under it a `gold` line in gold, both large, at the
//               `words` end ('top' or 'bottom'), which is shaded.
//               `zoom` and `at` place the painting as in "centre".
//               `art` takes a picture file from the post's own folder
//               in place of a painting from the archive. `box` gives
//               the painting only the lower so many pixels, the words
//               standing on black over it; `fade` softens its top
//               edge; `shade` 0 leaves the painting unshaded.
//   "screen"    the first picture: one app screen fills the picture
//               from `top` (in the capture's own pixels, so the
//               screen's header can be cut away), under one `line`.
//               `hide` (picture pixels) covers a title that
//               stands under the line, in the app's own ground
//               (`ground`, as 'r,g,b', for a screen in another black).
//               `foot` is the height of the fade to black at the
//               bottom (240; smaller when a drawing reaches low).
//               `label` (one word in small capitals over the line),
//               `small` (a second, smaller sentence) and `head` (the
//               height the words get, 300) are for a picture that
//               explains what the screen is.
//   "painting"  every picture after it: a painting from the app's
//               archive fills the top `box` pixels and fades to
//               black; the app screen stands whole in a phone, low
//               on one `side`, so the painting's figures stay in
//               view; `big` and `small` stand beside the phone.
//               `list` adds short lines under them, one name each.
//               `label` is one word in small capitals over `big`
//               (the name of the way a picture is about).
//   "centre"    the last picture: a painting fills the whole picture,
//               dimmed; the phone stands whole in the middle, larger;
//               `big` stands over it. `zoom` (percent of the
//               picture's width) and `at` place the painting. `label`
//               and `small` as in "painting", for a picture about one
//               part of a feature with its phone in the middle.
//
// No picture names its painting: his word, 2026-12-11, "too much text
// for humans".
//
// The captures are 1320 x 2868 simulator screenshots in
// <folder>/shots. In the lines, a no-break space keeps two words on
// one line.
//
// AFTER A CHANGE: raise "v" in post.json and put the same number in
// the page's picture addresses (?v=N). The site keeps a picture for
// four hours under one address, so without it the page shows the
// old picture. And never ask the site for the new address
// before the deploy is done: it then keeps the OLD file under the new
// address for four hours (2026-12-11, twice). Check a deploy with a
// throwaway query (?x=123), not with ?v=N.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1080;
const H = 1350;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
const font = (file) => pathToFileURL(join(ROOT, 'fonts', file)).href;
const BASE = `
  @font-face { font-family: 'CG'; font-weight: 300; font-style: italic; src: url('${font('CormorantGaramond_300Light_Italic.ttf')}'); }
  @font-face { font-family: 'CG'; font-weight: 400; font-style: normal; src: url('${font('CormorantGaramond_400Regular.ttf')}'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #070605; }`;

function painting(id) {
  const p = JSON.parse(readFileSync(join(ROOT, 'data', 'paintings.json'), 'utf8')).paintings.find((x) => x.id === id);
  if (!p) throw new Error(`no painting "${id}" in data/paintings.json`);
  return { url: pathToFileURL(join(ROOT, 'paintings', `${id}.jpg`)).href };
}

function screenHtml(folder, { shot, top = 0, label, line, small, size = 84, head = 300, hide = 0, ground = '11,10,9', foot = 240 }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
  img { position: absolute; left: 0; top: ${-Math.round(top * W / 1320)}px; width: ${W}px; }
  .foot { position: absolute; left: 0; right: 0; bottom: 0; height: ${foot}px; background: linear-gradient(0deg, #070605 0%, rgba(7,6,5,0) 100%); }
  .words { position: absolute; left: 100px; right: 100px; top: 56px; height: ${head}px; display: grid; align-content: center; justify-items: center; text-align: center; font-family: 'CG'; }
  h1 { font-weight: 300; font-style: italic; color: #EFE7D9; text-wrap: balance; line-height: 1.06; letter-spacing: 0.005em; font-size: ${size}px; }
  h3 { margin-bottom: 22px; font-weight: 400; font-size: 27px; letter-spacing: 0.3em; text-transform: uppercase; color: #D9A05B; }
  h2 { margin-top: 24px; font-weight: 300; font-style: italic; font-size: 46px; line-height: 1.14; color: #C8B39C; text-wrap: balance; }
  .head { position: absolute; left: 0; right: 0; top: 0; height: ${hide}px; background: linear-gradient(180deg, rgb(${ground}) 0%, rgb(${ground}) 86%, rgba(${ground},0) 100%); }
</style></head><body><img src="${pathToFileURL(join(folder, shot)).href}" alt=""><div class="foot"></div>${hide ? '<div class="head"></div>' : ''}<div class="words">${label ? `<h3>${esc(label)}</h3>` : ''}<h1>${esc(line)}</h1>${small ? `<h2>${esc(small)}</h2>` : ''}</div></body></html>`;
}

function coverHtml(folder, { painting: id, art, at = 'center', zoom, box = H, fade = 0, big, gold, size = 108, words = 'top', shade = 0.9 }) {
  const url = art ? pathToFileURL(join(folder, art)).href : painting(id).url;
  const top = words === 'top';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
  .art { position: absolute; left: 0; right: 0; bottom: 0; height: ${box}px; background: url('${url}') ${at} / ${zoom ? `${zoom}% auto` : 'cover'} no-repeat;${fade ? ` -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 ${fade}px); mask-image: linear-gradient(180deg, transparent 0, #000 ${fade}px);` : ''} }
  .shade { position: absolute; left: 0; right: 0; ${top ? 'top' : 'bottom'}: 0; height: 760px; background: linear-gradient(${top ? 180 : 0}deg, rgba(7,6,5,${shade}) 0%, rgba(7,6,5,${shade * 0.86}) 42%, rgba(7,6,5,0) 100%); }
  .words { position: absolute; left: ${box < H ? 50 : 70}px; right: ${box < H ? 50 : 70}px; ${top ? `top: ${box < H ? 64 : 84}px` : 'bottom: 90px'}; text-align: center; font-family: 'CG'; text-shadow: 0 2px 26px rgba(7,6,5,0.95), 0 0 6px rgba(7,6,5,0.7); }
  h1 { font-weight: 300; font-style: italic; font-size: ${size}px; line-height: 1.03; letter-spacing: 0.005em; color: #F4EDE0; text-wrap: balance; }
  h1.gold { margin-top: 14px; color: #E9B863; }
</style></head><body><div class="art"></div>${shade ? '<div class="shade"></div>' : ''}
  <div class="words"><h1>${esc(big)}</h1>${gold ? `<h1 class="gold">${esc(gold)}</h1>` : ''}</div>
</body></html>`;
}

function paintingHtml(folder, { painting: id, at = 'center 40%', box = 840, shot, side = 'right', label, big, small, list, size = 76, phone = 350 }) {
  const p = painting(id);
  const phoneH = Math.round((phone - 22) * 2868 / 1320) + 22;
  const edge = 56;
  const gap = 44;
  const phoneLeft = side === 'right' ? W - edge - phone : edge;
  const colLeft = side === 'right' ? 76 : edge + phone + gap;
  const colWidth = W - 76 - edge - phone - gap;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
  .art { position: absolute; left: 0; top: 0; width: ${W}px; height: ${box}px; background: url('${p.url}') ${at} / cover no-repeat; }
  .fade { position: absolute; left: 0; right: 0; top: ${box - 330}px; height: 332px; background: linear-gradient(180deg, rgba(7,6,5,0) 0%, rgba(7,6,5,0.72) 55%, #070605 100%); }
  .words { position: absolute; left: ${colLeft}px; width: ${colWidth}px; top: ${box - 110}px; bottom: 64px; display: grid; align-content: center; text-align: left; font-family: 'CG'; }
  h1 { font-weight: 300; font-style: italic; font-size: ${size}px; line-height: ${size < 60 ? 1.14 : 1.05}; letter-spacing: 0.005em; color: #EFE7D9; }
  h3 { margin-bottom: 20px; font-weight: 400; font-size: 27px; letter-spacing: 0.3em; text-transform: uppercase; color: #D9A05B; }
  h2 { margin-top: 22px; font-weight: 300; font-style: italic; font-size: 44px; line-height: 1.14; color: #C8B39C; }
  ul { margin-top: 30px; list-style: none; } li { font-weight: 300; font-style: italic; font-size: 43px; line-height: 1.12; color: #C8B39C; margin-top: 16px; }
  .phone { position: absolute; left: ${phoneLeft}px; bottom: 64px; width: ${phone}px; height: ${phoneH}px; padding: 9px; border-radius: 56px; background: #1C1916; box-shadow: inset 0 0 0 1.5px #6B6257, 0 0 0 1px #2E2A25, 0 30px 80px rgba(0,0,0,0.8), 0 0 50px rgba(0,0,0,0.55); }
  .screen { width: 100%; height: 100%; border-radius: 48px; overflow: hidden; background: #000; }
  .screen img { display: block; width: 100%; }
  .island { position: absolute; left: 50%; top: 19px; width: ${Math.round(phone * 0.27)}px; height: ${Math.round(phone * 0.078)}px; margin-left: -${Math.round(phone * 0.135)}px; border-radius: 40px; background: #000; }
</style></head><body><div class="art"></div><div class="fade"></div>
  <div class="words">${label ? `<h3>${esc(label)}</h3>` : ''}<h1>${esc(big)}</h1>${small ? `<h2>${esc(small)}</h2>` : ''}${list ? `<ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
  <div class="phone"><div class="screen"><img src="${pathToFileURL(join(folder, shot)).href}" alt=""></div><div class="island"></div></div>
</body></html>`;
}

function centreHtml(folder, { painting: id, at = 'center', zoom, shot, label, big, small, size = 47, dim = 0.5, phone = 430 }) {
  const p = painting(id);
  const phoneH = Math.round((phone - 22) * 2868 / 1320) + 22;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
  .art { position: absolute; inset: 0; background: url('${p.url}') ${at} / ${zoom ? `${zoom}% auto` : 'cover'} no-repeat; }
  .dim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7,6,5,${Math.min(0.92, dim + 0.3)}) 0%, rgba(7,6,5,${dim + 0.12}) 30%, rgba(7,6,5,${dim}) 60%, rgba(7,6,5,${dim + 0.2}) 100%); }
  .words { position: absolute; left: 80px; right: 80px; top: 44px; height: ${H - phoneH - 44 - 62 - 30}px; display: grid; align-content: center; justify-items: center; text-align: center; font-family: 'CG'; text-shadow: 0 2px 22px rgba(7,6,5,0.9), 0 0 4px rgba(7,6,5,0.6); }
  h1 { font-weight: 300; font-style: italic; font-size: ${size}px; line-height: ${size < 60 ? 1.13 : 1.05}; letter-spacing: 0.005em; color: #F4EDE0; text-wrap: balance; }
  h3 { margin-bottom: 18px; font-weight: 400; font-size: 27px; letter-spacing: 0.3em; text-transform: uppercase; color: #D9A05B; }
  h2 { margin-top: 16px; font-weight: 300; font-style: italic; font-size: 44px; line-height: 1.14; color: #D9C8B2; text-wrap: balance; }
  .phone { position: absolute; left: ${(W - phone) / 2}px; bottom: 62px; width: ${phone}px; height: ${phoneH}px; padding: 11px; border-radius: 66px; background: #1C1916; box-shadow: inset 0 0 0 1.5px #6B6257, 0 0 0 1px #2E2A25, 0 30px 90px rgba(0,0,0,0.75), 0 0 60px rgba(0,0,0,0.5); }
  .screen { width: 100%; height: 100%; border-radius: 56px; overflow: hidden; background: #000; }
  .screen img { display: block; width: 100%; }
  .island { position: absolute; left: 50%; top: 22px; width: ${Math.round(phone * 0.27)}px; height: ${Math.round(phone * 0.078)}px; margin-left: -${Math.round(phone * 0.135)}px; border-radius: 40px; background: #000; }
</style></head><body><div class="art"></div><div class="dim"></div>
  <div class="words">${label ? `<h3>${esc(label)}</h3>` : ''}<h1>${esc(big)}</h1>${small ? `<h2>${esc(small)}</h2>` : ''}</div>
  <div class="phone"><div class="screen"><img src="${pathToFileURL(join(folder, shot)).href}" alt=""></div><div class="island"></div></div>
</body></html>`;
}

function findChrome() {
  const places = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('no Chrome found; set CHROME to its path');
  return found;
}

// Headless Chrome sometimes writes no file on the first try.
function shoot(chrome, html, out) {
  rmSync(out, { force: true });
  for (let i = 0; i < 4 && !existsSync(out); i += 1) {
    const work = mkdtempSync(join(tmpdir(), 'feature-post-'));
    try {
      const file = join(work, 'p.html');
      writeFileSync(file, html);
      execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`, '--allow-file-access-from-files', '--virtual-time-budget=3000', `--user-data-dir=${join(work, 'profile')}`, `--screenshot=${out}`, pathToFileURL(file).href], { stdio: 'ignore' });
    } catch { /* try again */ } finally { rmSync(work, { recursive: true, force: true }); }
  }
  if (!existsSync(out)) throw new Error(`not drawn: ${out}`);
}

const name = process.argv[2];
if (!name) throw new Error('usage: node scripts/feature-post.mjs <folder>');
const folder = resolve(ROOT, name);
const post = JSON.parse(readFileSync(join(folder, 'post.json'), 'utf8'));
const chrome = findChrome();
for (const picture of post.pictures) {
  const html = ({ cover: coverHtml, screen: screenHtml, painting: paintingHtml, centre: centreHtml })[picture.kind](folder, picture);
  shoot(chrome, html, join(folder, picture.file));
  console.log(`drawn ${name}/${picture.file}`);
}
console.log(`\nThe page's picture addresses must end in ?v=${post.v}.`);
