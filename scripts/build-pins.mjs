// THE DAY'S PICTURES. One picture per language for the newest day in
// data/sky: the day's line, the moon under it, in the site's own dress
// (near-black, EB Garamond, the gold mark). 1000 x 1500, the shape
// Pinterest shows best. Written to pins/<date>-<lang>.png, where the
// posting tool fetches them by their public address.
//
// Drawn by the Chrome that is already on the machine (GitHub's runner
// has one; so does a Mac), headless and with an empty profile, from a
// small HTML page. The fonts are the files in fonts/, so the picture
// looks the same everywhere.
//
//   node scripts/build-pins.mjs
//
// A picture that already exists is left alone. Run by
// .github/workflows/sky.yml after build-sky.mjs.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data', 'sky');
const PINS = join(ROOT, 'pins');
const FONTS = join(ROOT, 'fonts');

export const PIN_LANGS = {
  en: { htmlLang: 'en', locale: 'en-GB', foot: 'Real magic · on the App Store' },
  es: { htmlLang: 'es', locale: 'es-ES', foot: 'Magia de verdad · en el App Store' },
  sv: { htmlLang: 'sv', locale: 'sv-SE', foot: 'Riktig magi · i App Store' },
  pt: { htmlLang: 'pt-BR', locale: 'pt-BR', foot: 'Magia de verdade · na App Store' },
};

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export function newestReading() {
  const files = readdirSync(DATA)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();
  if (!files.length) return undefined;
  return JSON.parse(readFileSync(join(DATA, files[files.length - 1]), 'utf8'));
}

function shortDate(date, lang) {
  // "Monday 30 November": the comma some languages add is dropped, the
  // line is set in capitals.
  return new Intl.DateTimeFormat(PIN_LANGS[lang].locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(/,/g, '');
}

// A long line gets a smaller size so it never runs off the picture.
function headlineSize(text) {
  const n = [...text].length;
  if (n > 44) return 88;
  if (n > 30) return 104;
  return 124;
}

function html({ lang, date, headline, moon }) {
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
         display: grid; grid-template-rows: auto 1fr auto; justify-items: center; padding: 150px 96px 120px; text-align: center; }
  .top { display: grid; justify-items: center; }
  .kicker { margin-top: 72px; font-family: Newsreader, Georgia, serif; font-weight: 500; font-size: 22px;
            letter-spacing: 0.32em; text-indent: 0.32em; text-transform: uppercase; color: #A5A099; }
  .middle { align-self: center; display: grid; justify-items: center; padding-bottom: 40px; }
  h1 { font-weight: 400; font-size: ${headlineSize(headline)}px; line-height: 1.04; letter-spacing: 0.005em; text-wrap: balance; }
  .moon { margin-top: 56px; font-style: italic; font-size: 44px; color: #A5A099; text-wrap: balance; }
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
    <div class="kicker">${esc(shortDate(date, lang))}</div>
  </div>
  <div class="middle">
    <h1>${esc(headline)}</h1>
    <div class="moon">${esc(moon)}</div>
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

function main() {
  const reading = newestReading();
  if (!reading) throw new Error('no readings in data/sky');
  const chrome = findChrome();
  if (!chrome) throw new Error('no Chrome found to draw with (set CHROME_BIN)');
  mkdirSync(PINS, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'arcana-pins-'));
  let drawn = 0;
  try {
    for (const lang of Object.keys(PIN_LANGS)) {
      const c = reading.copy?.[lang];
      if (!c?.headline || !c?.moon) continue;
      const out = join(PINS, `${reading.date}-${lang}.png`);
      if (existsSync(out)) continue;
      const page = join(work, `${lang}.html`);
      writeFileSync(page, html({ lang, date: reading.date, headline: c.headline, moon: c.moon }));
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
      drawn += 1;
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`${reading.date}: ${drawn} picture(s) drawn`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
