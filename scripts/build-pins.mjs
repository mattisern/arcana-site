// THE DAY'S PICTURES: ONE ACT OF MAGIC, NOT THE SKY.
//
// Arcana is an app for real magic. What it posts is a piece of magic a
// person can do today: one small, specific act, for one quality
// ("For courage"). Never a horoscope and never general sky advice;
// the sky only decides which act suits the day. (Mattis, 2026-11-30:
// "What CoStar did for Astrology, we will do for Real Magic". The
// first day's pins carried the sky reading's headline, which was
// astrology, and were replaced by this the same day.)
//
// The acts live in data/acts/<date>.json, written ahead of time and
// read by a person before they are published:
//   { "date": "2026-12-01", "quality": "Courage",
//     "copy": { "en": { "for": "For courage", "act": "…", "why": "…" } } }
// A day with no file gets no picture and no post. A language missing
// from the file is skipped.
//
// One picture per language, 1000 x 1500, in the site's own dress
// (near-black, EB Garamond, the gold mark), written to
// pins/<date>-<lang>.png. No date on the picture: an act is as good
// next month as today. Drawn by the Chrome already on the machine,
// headless and with an empty profile, from the fonts in fonts/.
//
//   node scripts/build-pins.mjs
//
// A picture that already exists is left alone. Run by
// .github/workflows/sky.yml.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ACTS = join(ROOT, 'data', 'acts');
const PINS = join(ROOT, 'pins');
const FONTS = join(ROOT, 'fonts');

export const PIN_LANGS = {
  en: { htmlLang: 'en', foot: 'Real magic · on the App Store' },
  es: { htmlLang: 'es', foot: 'Magia de verdad · en el App Store' },
  sv: { htmlLang: 'sv', foot: 'Riktig magi · i App Store' },
  pt: { htmlLang: 'pt-BR', foot: 'Magia de verdade · na App Store' },
};

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** Today's act (UTC day), or undefined when none was written for today. */
export function todaysAct(now = new Date()) {
  const date = now.toISOString().slice(0, 10);
  const file = join(ACTS, `${date}.json`);
  if (!existsSync(file)) return undefined;
  const act = JSON.parse(readFileSync(file, 'utf8'));
  return act?.date === date ? act : undefined;
}

/** The lines a language needs to be drawn and posted. */
export function actCopy(act, lang) {
  const c = act?.copy?.[lang];
  if (!c?.for || !c?.act || !c?.why) return undefined;
  return c;
}

// The act is one to three short sentences, with its Why under it,
// smaller (his word, 2026-11-30: "maybe the why should be there,
// under, smaller?"). A longer act gets a smaller size so the two
// together never run off the picture.
function actSize(text) {
  const n = [...text].length;
  if (n > 190) return 52;
  if (n > 150) return 58;
  if (n > 110) return 64;
  return 72;
}

function html({ lang, c }) {
  const font = (file) => pathToFileURL(join(FONTS, file)).href;
  return `<!doctype html>
<html lang="${PIN_LANGS[lang].htmlLang}">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: normal; src: url('${font('EBGaramond_400Regular.ttf')}'); }
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: italic; src: url('${font('EBGaramond_400Regular_Italic.ttf')}'); }
  @font-face { font-family: 'Newsreader'; font-weight: 500; font-style: normal; src: url('${font('Newsreader_500Medium.ttf')}'); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1000px; height: 1500px; background: #0B0A09; overflow: hidden; }
  body { color: #EDE9E3; font-family: 'EB Garamond', Georgia, serif; -webkit-font-smoothing: antialiased;
         display: grid; grid-template-rows: auto 1fr auto; justify-items: center; padding: 150px 104px 120px; text-align: center; }
  .top { display: grid; justify-items: center; }
  .kicker { margin-top: 72px; font-family: Newsreader, Georgia, serif; font-weight: 500; font-size: 24px;
            letter-spacing: 0.32em; text-indent: 0.32em; text-transform: uppercase; color: #D8B778; }
  .middle { align-self: center; display: grid; justify-items: center; padding-bottom: 40px; }
  h1 { font-weight: 400; font-size: ${actSize(c.act)}px; line-height: 1.16; letter-spacing: 0.005em; text-wrap: balance; }
  .why { margin-top: 64px; padding-top: 56px; border-top: 1px solid #211E1B; width: 100%;
         font-size: 34px; line-height: 1.42; color: #A5A099; text-wrap: pretty; }
  .foot { display: grid; justify-items: center; gap: 30px; width: 100%; }
  .rule { width: 100%; height: 1px; background: #211E1B; }
  .wordmark { font-size: 40px; letter-spacing: 0.32em; text-indent: 0.32em; font-variant-caps: all-small-caps; color: #A5A099; }
  .where { font-family: Newsreader, Georgia, serif; font-weight: 500; font-size: 18px; letter-spacing: 0.28em;
           text-indent: 0.28em; text-transform: uppercase; color: #57534E; }
</style>
</head>
<body>
  <div class="top">
    <svg viewBox="0 0 48 48" width="84" height="84" fill="none" stroke="#D8B778" stroke-width="1" aria-hidden="true">
      <mask id="m"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask>
      <g mask="url(#m)"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g>
      <rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect>
    </svg>
    <div class="kicker">${esc(c.for)}</div>
  </div>
  <div class="middle">
    <h1>${esc(c.act)}</h1>
    <div class="why">${esc(c.why)}</div>
  </div>
  <div class="foot">
    <div class="rule"></div>
    <div class="wordmark">Arcana</div>
    <div class="where">${esc(PIN_LANGS[lang].foot)}</div>
  </div>
</body>
</html>
`;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates.find((c) => existsSync(c));
}

/** Draw one language's picture to `out`. Used by the job and by local previews. */
export function drawPin({ lang, c, out, chrome = findChrome() }) {
  if (!chrome) throw new Error('no Chrome found to draw with (set CHROME_BIN)');
  const work = mkdtempSync(join(tmpdir(), 'arcana-pins-'));
  try {
    const page = join(work, `${lang}.html`);
    writeFileSync(page, html({ lang, c }));
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1000,1500',
        '--allow-file-access-from-files',
        '--virtual-time-budget=3000',
        `--user-data-dir=${join(work, 'profile')}`,
        `--screenshot=${out}`,
        pathToFileURL(page).href,
      ],
      { stdio: 'ignore', timeout: 120_000 }
    );
    if (!existsSync(out)) throw new Error(`Chrome wrote no picture for ${lang}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function main() {
  const act = todaysAct();
  if (!act) {
    console.log('no act written for today: no pictures');
    return;
  }
  mkdirSync(PINS, { recursive: true });
  let drawn = 0;
  for (const lang of Object.keys(PIN_LANGS)) {
    const c = actCopy(act, lang);
    if (!c) continue;
    const out = join(PINS, `${act.date}-${lang}.png`);
    if (existsSync(out)) continue;
    drawPin({ lang, c, out });
    drawn += 1;
  }
  console.log(`${act.date}: ${drawn} picture(s) drawn`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
