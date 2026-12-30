// THE CIRCLE INVITATION'S PREVIEW PICTURE: circle/preview.png, 1200 x 630.
//
//   node scripts/circle-preview.mjs
//
// When a person sends a friend an invitation into their circle, the
// message shows a card for the link. This is the picture on that card
// (arcana [F270], 2026-12-31; before it the card showed the app's
// icon). It is the designer's frame i · 1 on the page "Circle
// invitation", drawn from that frame's own numbers: a ring of seven
// lights and one dotted empty place at the foot, where the invited
// person's own light will stand. No words in it. Ground #070605, the
// candle's glow from the lower edge, the lights in #EEDBC1 at three
// strengths. The ring is kept inside the middle 630, so a place that
// crops the picture to a square loses nothing.
//
// Drawn once and kept. After changing the drawing below, run this
// again and commit the picture. Places that show link cards keep the
// old picture for a while.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, shoot } from './build-pins.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'circle', 'preview.png');
const W = 1200;
const H = 630;

// The three strengths of light, as the frame draws them.
const strong = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="86" fill="url(#g)"></circle><circle cx="${x}" cy="${y}" r="30" fill="#EEDBC1"></circle>`;
const medium = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="50" fill="url(#g)" opacity="0.75"></circle><circle cx="${x}" cy="${y}" r="23" fill="#EEDBC1" opacity="0.88"></circle>`;
const dim = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="#EEDBC1" opacity="0.6"></circle>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; height: ${H}px; background: #070605; overflow: hidden; }
  svg { display: block; }
</style>
</head>
<body>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="g">
      <stop offset="0" stop-color="#EEDBC1" stop-opacity="0.62"></stop>
      <stop offset="0.45" stop-color="#EEDBC1" stop-opacity="0.2"></stop>
      <stop offset="1" stop-color="#EEDBC1" stop-opacity="0"></stop>
    </radialGradient>
    <radialGradient id="c" cx="50%" cy="100%" r="62%">
      <stop offset="0" stop-color="#9C5313" stop-opacity="0.55"></stop>
      <stop offset="0.55" stop-color="#53230A" stop-opacity="0.22"></stop>
      <stop offset="1" stop-color="#53230A" stop-opacity="0"></stop>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#070605"></rect>
  <rect width="${W}" height="${H}" fill="url(#c)"></rect>
  <ellipse cx="600" cy="300" rx="232" ry="188" fill="none" stroke="#EEDBC1" stroke-opacity="0.2" stroke-width="2.5"></ellipse>
  <circle cx="600" cy="488" r="38" fill="none" stroke="#EEDBC1" stroke-opacity="0.9" stroke-width="7" stroke-linecap="round" stroke-dasharray="0.1 19.9"></circle>
  ${strong(444, 439)}
  ${medium(368, 300)}
  ${strong(445, 160)}
  ${dim(600, 112)}
  ${strong(756, 161)}
  ${medium(832, 300)}
  ${strong(755, 440)}
</svg>
</body>
</html>`;

shoot({ page: html, out: OUT, w: W, h: H, chrome: findChrome() });
console.log(`drawn: ${OUT}`);
