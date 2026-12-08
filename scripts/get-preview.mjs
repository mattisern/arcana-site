// THE FRONT PAGE'S PREVIEW PICTURE: preview.png, 1200 x 630.
//
//   node scripts/get-preview.mjs
//
// When a link to the site is posted on Threads, in a message or
// anywhere else that shows a card for a link, this is the picture on
// the card (Mattis, 2026-12-06: "add a preview picture to the download
// page"; since 2026-12-07 the front page is that page, and every link
// posted outside the app points to it). It shows the mark, the name,
// and one line that says what a person learns. get/preview.png is the
// same drawing, kept as a file because cards already made point to
// it; this script no longer writes it. It does NOT carry the line
// about the stores' old name: that line ends by itself, and a standing
// picture would keep it.
//
// Drawn once and kept. After changing the name (data/name.json) or the
// line below, run this again and commit the picture. Places that show
// link cards keep the old picture for a while.

import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_NAME, findChrome, shoot } from './build-pins.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'preview.png');
const W = 1200;
const H = 630;
// Set on two lines (2026-12-07). His line since 2026-12-08, the same as
// under the name on the front page ("Yes, same line").
const LINE = ['Learn the craft of alchemy,', 'correspondence, and dreams.'];
const WHERE = 'For iPhone and Android';

const font = (file) => pathToFileURL(join(ROOT, 'fonts', file)).href;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: normal; src: url('${font('EBGaramond_400Regular.ttf')}'); }
  @font-face { font-family: 'Newsreader'; font-weight: 500; font-style: normal; src: url('${font('Newsreader_500Medium.ttf')}'); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; height: ${H}px; background: #0B0A09; overflow: hidden; }
  body { color: #EDE9E3; font-family: 'EB Garamond', Georgia, serif; -webkit-font-smoothing: antialiased;
         display: grid; align-content: center; justify-items: center; text-align: center; }
  .wordmark { margin-top: 30px; font-size: 30px; letter-spacing: 0.32em; text-indent: 0.32em;
              font-variant-caps: all-small-caps; color: #A5A099; }
  h1 { margin-top: 26px; font-weight: 400; font-size: 75px; line-height: 1.1; white-space: nowrap; }
  .where { margin-top: 44px; font-family: Newsreader, Georgia, serif; font-weight: 500; font-size: 19px;
           letter-spacing: 0.26em; text-indent: 0.26em; text-transform: uppercase; color: #D8B778; }
</style>
</head>
<body>
  <svg viewBox="0 0 48 48" width="96" height="96" fill="none" stroke="#D8B778" stroke-width="1" aria-hidden="true">
    <mask id="m"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask>
    <g mask="url(#m)"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g>
    <rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect>
  </svg>
  <div class="wordmark">${APP_NAME}</div>
  <h1>${LINE.join('<br>')}</h1>
  <div class="where">${WHERE}</div>
</body>
</html>`;

shoot({ page: html, out: OUT, w: W, h: H, chrome: findChrome() });
console.log(`drawn: ${OUT}`);
