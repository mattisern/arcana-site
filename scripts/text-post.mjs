#!/usr/bin/env node
// A written post for Instagram, for Mattis to post by hand: his
// picture fills the whole 1080 x 1350, a black square stands in the
// middle, his text stands in white on the square (his wish,
// 2026-12-26). Draws only; sends nothing.
//
//   node scripts/text-post.mjs <picture> <text file> <out.jpg-or-png>
//
// The text file is plain text. An empty line starts a new paragraph.
// A line of only --- starts the next picture (out-2, out-3, ...), on
// the same background. A last paragraph that starts with a dash is
// drawn smaller, in italics (who said it). A first paragraph that
// starts with # is a headline: larger, in italics, with more room
// under it. A paragraph right after it that starts with ## is a
// small line under the headline (what the reader is to do).
//
// Options, after the three paths:
//   at=50%,30%   which part of the picture stays in view when it is cut
//   square=800   the square's side in pixels (800)
//   margin=50    in place of square: the black fills the picture but for
//                this many pixels of it on all four sides
//   gap=1.4      the space between paragraphs, in letter heights (0.7)
//   top=60       where the square's top edge stands (the middle, when
//                left out), so the picture's main figure stays in view
//
// The text is set in the app's typeface and made as large as fits
// the square, between 34 and 76 pixels.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1080;
const H = 1350;
const [pictureArg, textArg, outArg, ...rest] = process.argv.slice(2);
if (!pictureArg || !textArg || !outArg) {
  console.error('use: node scripts/text-post.mjs <picture> <text file> <out> [at=50%,50%] [square=800] [top=275]');
  process.exit(1);
}
const opts = Object.fromEntries(rest.map((s) => s.split('=')));
const side = Number(opts.square ?? 800);
const margin = opts.margin === undefined ? null : Number(opts.margin);
const boxW = margin === null ? side : W - 2 * margin;
const boxH = margin === null ? side : H - 2 * margin;
const top = margin !== null ? margin : opts.top === undefined ? (H - side) / 2 : Number(opts.top);
const gap = Number(opts.gap ?? 0.7);
const at = (opts.at ?? '50%,50%').replace(',', ' ');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const font = (file) => pathToFileURL(join(ROOT, 'fonts', file)).href;

function page(text) {
  const paras = text.trim().split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const body = paras
    .map((p, i) => {
      const who = i === paras.length - 1 && paras.length > 1 && /^[—–-]\s*/.test(p);
      const head = i === 0 && /^#(?!#)\s*/.test(p);
      const sub = i === 1 && /^##\s*/.test(p);
      const words = who ? p.replace(/^[—–-]\s*/, '') : head || sub ? p.replace(/^##?\s*/, '') : p;
      return `<p class="${who ? 'who' : sub ? 'sub' : head ? 'head' : ''}">${esc(words).replace(/\n/g, '<br>')}</p>`;
    })
    .join('');
  return `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: 'CG'; font-weight: 300; font-style: italic; src: url('${font('CormorantGaramond_300Light_Italic.ttf')}'); }
  @font-face { font-family: 'CG'; font-weight: 400; font-style: normal; src: url('${font('CormorantGaramond_400Regular.ttf')}'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
  .bg { position: absolute; inset: 0; background: url('${pathToFileURL(resolve(pictureArg)).href}') ${at} / cover no-repeat; }
  .sq { position: absolute; left: ${(W - boxW) / 2}px; top: ${top}px; width: ${boxW}px; height: ${boxH}px; background: #000; display: flex; align-items: center; justify-content: center; padding: 76px; }
  .tx { font-family: 'CG'; font-weight: 400; color: #fff; text-align: center; line-height: 1.22; font-size: 76px; }
  .tx p + p { margin-top: ${gap}em; }
  .tx p.head { font-style: italic; font-weight: 300; font-size: 1.3em; line-height: 1.1; margin-bottom: 0.9em; }
  .tx p.head:has(+ p.sub) { margin-bottom: 0; }
  .tx p.sub { font-style: italic; font-weight: 300; font-size: 0.8em; opacity: 0.85; margin-top: 0.5em; margin-bottom: 1.5em; }
  .tx p.who { font-style: italic; font-weight: 300; font-size: 0.62em; margin-top: 1.3em; opacity: 0.85; }
  </style><div class="bg"></div><div class="sq"><div class="tx" id="tx">${body}</div></div>
  <script>
    document.fonts.ready.then(() => {
      const tx = document.getElementById('tx');
      const roomW = ${boxW} - 152;
      const roomH = ${boxH} - 152;
      let size = 76;
      while (size > 34 && (tx.scrollHeight > roomH || tx.scrollWidth > roomW)) { size -= 2; tx.style.fontSize = size + 'px'; }
      document.title = 'size ' + size + (tx.scrollHeight > roomH ? ' TOO LONG' : '');
    });
  </script>`;
}

function findChrome() {
  const places = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('no Chrome found; set CHROME to its path');
  return found;
}

function shoot(chrome, html, out) {
  const work = mkdtempSync(join(tmpdir(), 'text-post-'));
  try {
    const file = join(work, 'page.html');
    writeFileSync(file, html);
    const base = ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`, '--allow-file-access-from-files', '--virtual-time-budget=3000', `--user-data-dir=${join(work, 'profile')}`];
    execFileSync(chrome, [...base, `--screenshot=${out}`, pathToFileURL(file).href], { stdio: 'ignore' });
    // The page's title says which size the text got, and whether it still does not fit.
    const dom = execFileSync(chrome, [...base, '--dump-dom', pathToFileURL(file).href], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    return (dom.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? '';
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (!existsSync(pictureArg)) throw new Error(`no picture at ${pictureArg}`);
const parts = readFileSync(textArg, 'utf8').split(/^\s*---\s*$/m).map((s) => s.trim()).filter(Boolean);
const chrome = findChrome();
const ext = extname(outArg);
parts.forEach((text, i) => {
  const out = resolve(i === 0 ? outArg : outArg.slice(0, -ext.length) + `-${i + 1}` + ext);
  const said = shoot(chrome, page(text), out);
  console.log(`${out}  ${said}`);
});
