// THE DAILY SKY PAGES.
//
// Arcana's relay writes one reading of the public sky per day, in four
// languages, for the app (GET /astrology: no key, nothing about a
// person). This script keeps that day's reading in data/sky/<date>.json
// and writes every page from the kept files: one page per day per
// language, a front page per language with the newest day, a feed per
// language, sitemap.xml and robots.txt.
//
// Every page is rebuilt on every run, so a change to the look reaches
// the old days too. Nothing here calls a language model and nothing
// costs money.
//
//   node scripts/build-sky.mjs            fetch today's reading, rebuild
//   node scripts/build-sky.mjs --no-fetch rebuild from data/sky only
//
// Run daily by .github/workflows/sky.yml. Node 18 or newer, no packages.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { learnPages } from './build-learn.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data', 'sky');
// THE SITE'S ADDRESS IS practicingmagic.app (since 2026-12-07). The
// files are served by GitHub Pages at arcana.lightly.io, and a small
// Worker in the app's repository (relay/naturalmagic-redirect) shows
// every page under practicingmagic.app and under naturalmagic.app.
// All three answer; the pages name practicingmagic.app as their own
// (the canonical link, the sitemap, the feeds), so search engines
// keep one.
const SITE = 'https://practicingmagic.app';
const RELAY = 'https://arcana-relay.lightly-arcana.workers.dev/astrology';
const APP_ID = '6791719419';
const APP_URL = `https://apps.apple.com/app/id${APP_ID}`;
// The front pages list this many earlier days; older days stay reachable
// through the previous-day links and the sitemap.
const EARLIER_SHOWN = 60;
const FEED_DAYS = 20;

const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

// One entry per language the relay writes. `path` is the folder the
// pages live in. The first sentence under "app" is the App Store
// listing's own first sentence in that language (store.config.json in
// the app repository): change it there first.
const LANGS = {
  en: {
    path: 'sky',
    htmlLang: 'en',
    locale: 'en-GB',
    name: 'English',
    sky: 'The sky',
    skyOn: (d) => `The sky on ${d}`,
    day: 'The day',
    why: 'Why',
    planets: 'Where the planets are',
    retrograde: 'retrograde',
    inSign: (sign) => `in ${sign}`,
    app: 'The app',
    appLine: 'Practicing Magic is where you learn to practice real magic: working with mind, symbol, and correspondence to create what you desire — in real life.',
    pageLine: 'This page shows the day’s sky as the app reads it. It is made new every day.',
    get: 'Get Practicing Magic for iPhone',
    earlier: 'Earlier days',
    newest: 'Newest day',
    prev: 'Previous day',
    next: 'Next day',
    home: 'Home',
    privacy: 'Privacy',
    feedTitle: 'Practicing Magic — the sky, day by day',
    whyLabel: /^Why:\s*/i,
    bodies: BODIES,
    signs: SIGNS,
  },
  es: {
    path: 'es/cielo',
    htmlLang: 'es',
    locale: 'es-ES',
    name: 'Español',
    sky: 'El cielo',
    skyOn: (d) => `El cielo del ${d}`,
    day: 'El día',
    why: 'Por qué',
    planets: 'Dónde están los planetas',
    retrograde: 'retrógrado',
    inSign: (sign) => `en ${sign}`,
    app: 'La app',
    appLine: 'Practicing Magic es donde aprendes a practicar magia de verdad: trabajar con mente, símbolo y correspondencia para crear lo que deseas — en la vida real.',
    pageLine: 'Esta página muestra el cielo del día tal como lo lee la app. Se hace de nuevo cada día.',
    get: 'Descarga Practicing Magic para iPhone',
    earlier: 'Días anteriores',
    newest: 'El día más reciente',
    prev: 'Día anterior',
    next: 'Día siguiente',
    home: 'Inicio',
    privacy: 'Privacidad',
    feedTitle: 'Practicing Magic — el cielo, día a día',
    whyLabel: /^Por qué:\s*/i,
    bodies: ['Sol', 'Luna', 'Mercurio', 'Venus', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Neptuno', 'Plutón'],
    signs: ['Aries', 'Tauro', 'Géminis', 'Cáncer', 'Leo', 'Virgo', 'Libra', 'Escorpio', 'Sagitario', 'Capricornio', 'Acuario', 'Piscis'],
  },
  sv: {
    path: 'sv/himlen',
    htmlLang: 'sv',
    locale: 'sv-SE',
    name: 'Svenska',
    sky: 'Himlen',
    skyOn: (d) => `Himlen ${d}`,
    day: 'Dagen',
    why: 'Varför',
    planets: 'Var planeterna står',
    retrograde: 'retrograd',
    inSign: (sign) => `i ${sign}`,
    app: 'Appen',
    appLine: 'Practicing Magic är där du lär dig att utöva riktig magi: ett hantverk med sinne, symbol och motsvarigheter för att skapa det du önskar — på riktigt, i livet.',
    pageLine: 'Den här sidan visar dagens himmel så som appen läser den. Den görs ny varje dag.',
    get: 'Hämta Practicing Magic till iPhone',
    earlier: 'Tidigare dagar',
    newest: 'Senaste dagen',
    prev: 'Föregående dag',
    next: 'Nästa dag',
    home: 'Hem',
    privacy: 'Integritet',
    feedTitle: 'Practicing Magic — himlen, dag för dag',
    whyLabel: /^Varför:\s*/i,
    bodies: ['Solen', 'Månen', 'Merkurius', 'Venus', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus', 'Pluto'],
    signs: ['Väduren', 'Oxen', 'Tvillingarna', 'Kräftan', 'Lejonet', 'Jungfrun', 'Vågen', 'Skorpionen', 'Skytten', 'Stenbocken', 'Vattumannen', 'Fiskarna'],
  },
  pt: {
    path: 'pt/ceu',
    htmlLang: 'pt-BR',
    locale: 'pt-BR',
    name: 'Português',
    sky: 'O céu',
    skyOn: (d) => `O céu de ${d}`,
    day: 'O dia',
    why: 'Por quê',
    planets: 'Onde estão os planetas',
    retrograde: 'retrógrado',
    inSign: (sign) => `em ${sign}`,
    app: 'O app',
    appLine: 'Practicing Magic é onde você aprende a praticar magia de verdade: trabalhar com mente, símbolo e correspondência para criar o que você deseja — na vida real.',
    pageLine: 'Esta página mostra o céu do dia como o app o lê. É feita de novo todos os dias.',
    get: 'Baixe o Practicing Magic para iPhone',
    earlier: 'Dias anteriores',
    newest: 'O dia mais recente',
    prev: 'Dia anterior',
    next: 'Dia seguinte',
    home: 'Início',
    privacy: 'Privacidade',
    feedTitle: 'Practicing Magic — o céu, dia a dia',
    whyLabel: /^Por qu[eê]:\s*/i,
    bodies: ['Sol', 'Lua', 'Mercúrio', 'Vênus', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Netuno', 'Plutão'],
    signs: ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'],
  },
};
const LANG_KEYS = Object.keys(LANGS);

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function longDate(date, lang) {
  return new Intl.DateTimeFormat(LANGS[lang].locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

const langUrl = (lang) => `${SITE}/${LANGS[lang].path}/`;
const dayUrl = (lang, date) => `${SITE}/${LANGS[lang].path}/${date}/`;

/** A reading is usable in a language when it has the three lines the page is made of. */
function copyOf(reading, lang) {
  const c = reading?.copy?.[lang];
  if (!c || !c.headline || !c.moon || !c.meaning) return undefined;
  return c;
}

function validReading(reading) {
  return !!reading && DATE_KEY.test(reading.date ?? '') && LANG_KEYS.some((l) => copyOf(reading, l));
}

async function fetchToday() {
  const response = await fetch(RELAY, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`relay answered ${response.status}`);
  const reading = await response.json();
  if (!validReading(reading)) throw new Error('relay answered a reading without a date or text');
  return reading;
}

function loadReadings() {
  if (!existsSync(DATA)) return [];
  return readdirSync(DATA)
    .filter((f) => DATE_KEY.test(f.replace(/\.json$/, '')) && f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(DATA, f), 'utf8')))
    .filter(validReading);
}

// The planet signs carry U+FE0E so a phone draws them as plain text in
// the page's own colour, never as a coloured emoji.
const TEXT_STYLE = '\uFE0E';

function planetRows(reading, lang) {
  const L = LANGS[lang];
  const rows = (reading.facts?.positions ?? [])
    .map((p) => {
      const body = L.bodies[BODIES.indexOf(p.body)];
      const sign = L.signs[SIGNS.indexOf(p.sign)];
      if (!body || !sign) return '';
      const degree = Number.isFinite(p.degree) ? ` ${Math.floor(p.degree)}°` : '';
      const retro = p.retrograde ? `, ${L.retrograde}` : '';
      return `      <li><span class="glyph" aria-hidden="true">${esc(p.glyph ?? '')}${p.glyph ? TEXT_STYLE : ''}</span><span class="body">${esc(body)}</span><span class="place">${esc(L.inSign(sign))}${degree}${retro}</span></li>`;
    })
    .filter(Boolean);
  return rows.length ? `    <ul class="planets">\n${rows.join('\n')}\n    </ul>` : '';
}

const MARK = (id, size, stroke, width) => `<svg class="mark" viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="${stroke}" stroke-width="${width}" aria-hidden="true">
      <mask id="${id}"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask>
      <g mask="url(#${id})"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g>
      <rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect>
    </svg>`;

// The privacy page's dress, unchanged, plus the few rules these pages
// add (the headline as a sentence, the planet rows, the day links).
const STYLE = `  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #0B0A09; }
  body { color: #EDE9E3; font-family: 'EB Garamond', Garamond, Georgia, serif;
         -webkit-font-smoothing: antialiased; }
  a { color: #EDE9E3; text-decoration: none; }
  a:hover { color: #D8B778; }

  .page { display: grid; justify-items: center; padding: 120px 32px 60px; }

  .hero { display: grid; justify-items: center; text-align: center; margin-bottom: 110px; width: min(720px, 100%); }
  .mark { margin-bottom: 44px; overflow: visible; }
  .wordmark { font-weight: 400; font-size: 21px; letter-spacing: 0.32em; text-indent: 0.32em;
              font-variant-caps: all-small-caps; font-feature-settings: 'c2sc' 1, 'smcp' 1;
              color: #A5A099; }
  .wordmark a { color: #A5A099; }
  .wordmark a:hover { color: #D8B778; }
  .kicker { margin-top: 40px; font-family: Newsreader, Georgia, serif; font-size: 11px; font-weight: 500;
            letter-spacing: 0.32em; text-indent: 0.32em; text-transform: uppercase; color: #A5A099;
            line-height: 1.7; text-wrap: balance; }
  h1 { margin: 22px 0 0; font-weight: 400; font-size: clamp(38px, 6vw, 58px);
       line-height: 1.08; letter-spacing: 0.01em; text-wrap: balance; }
  .tagline { margin-top: 28px; font-style: italic; font-size: clamp(19px, 2.2vw, 23px); color: #A5A099; }

  .sections { width: min(560px, 100%); }
  section { padding: 56px 0; border-top: 1px solid #211E1B; }
  section:last-of-type { border-bottom: 1px solid #211E1B; }
  h2 { margin: 0 0 26px; font-family: Newsreader, Georgia, serif; font-size: 11px; font-weight: 500;
       letter-spacing: 0.32em; text-transform: uppercase; color: #D8B778; text-wrap: balance; }
  p { margin: 0; font-size: 20px; line-height: 1.6; color: #EDE9E3; text-wrap: pretty; }
  p + p { margin-top: 22px; }
  section p a { border-bottom: 1px solid #57534E; }
  section p a:hover { border-color: #D8B778; }

  .planets { list-style: none; margin: 0; padding: 0; font-size: 20px; line-height: 1.6; }
  .planets li { display: grid; grid-template-columns: 34px 1fr auto; align-items: baseline;
                padding: 9px 0; border-top: 1px solid #1A1815; }
  .planets li:first-child { border-top: 0; padding-top: 0; }
  .planets .glyph { color: #A5A099; font-family: 'Apple Symbols', 'Segoe UI Symbol', 'Noto Sans Symbols 2', 'Noto Sans Symbols', serif; }
  .planets .place { color: #A5A099; text-align: right; }

  .days { list-style: none; margin: 0; padding: 0; font-size: 20px; line-height: 1.6; }
  .days li { padding: 9px 0; border-top: 1px solid #1A1815; }
  .days li:first-child { border-top: 0; padding-top: 0; }
  .days .when { display: block; font-family: Newsreader, Georgia, serif; font-style: italic; font-size: 15px; color: #57534E; }

  .between { margin-top: 56px; width: min(560px, 100%); display: flex; justify-content: space-between; gap: 26px;
             font-family: Newsreader, Georgia, serif; font-size: 10px; font-weight: 500;
             letter-spacing: 0.28em; text-transform: uppercase; }
  .between a { color: #A5A099; }
  .between a:hover { color: #D8B778; }

  .foot { margin-top: 110px; display: grid; justify-items: center; gap: 26px; padding-top: 44px;
          border-top: 1px solid #1A1815; width: min(560px, 100%); text-align: center; }
  .foot .mark { margin-bottom: 0; }
  .updated { font-family: Newsreader, Georgia, serif; font-style: italic; font-size: 15px; color: #57534E; }
  .footer-meta { display: flex; flex-wrap: wrap; justify-content: center; gap: 18px 26px; align-items: baseline;
                 font-family: Newsreader, Georgia, serif;
                 font-size: 10px; font-weight: 500; letter-spacing: 0.28em; text-transform: uppercase; }
  .footer-meta span { color: #3C3833; }
  .footer-meta a { color: #57534E; }
  .footer-meta a:hover { color: #D8B778; }

  @media (max-width: 480px) {
    .page { padding: 88px 24px 48px; }
    .hero { margin-bottom: 72px; }
    section { padding: 44px 0; }
    p, .planets, .days { font-size: 19px; }
    .kicker { letter-spacing: 0.24em; text-indent: 0.24em; }
  }`;

/**
 * One page. `front` is the language's front page: the newest day, then
 * the earlier days as a list. A day's own page has links to the days
 * beside it instead.
 */
function page({ reading, lang, front, readings }) {
  const L = LANGS[lang];
  const c = copyOf(reading, lang);
  const date = reading.date;
  const when = longDate(date, lang);
  const url = front ? langUrl(lang) : dayUrl(lang, date);
  const title = `${c.headline} — ${L.skyOn(when)} | Practicing Magic`;
  const description = `${c.moon} ${c.meaning}`.replace(/\s+/g, ' ').slice(0, 300);
  const whyText = (c.practice ?? '').replace(L.whyLabel, '').trim();
  const whyParts = [c.situation, whyText].filter(Boolean);
  const inLang = readings.filter((r) => copyOf(r, lang));
  const at = inLang.findIndex((r) => r.date === date);
  const prev = at > 0 ? inLang[at - 1] : undefined;
  const next = at >= 0 && at < inLang.length - 1 ? inLang[at + 1] : undefined;

  const alternates = LANG_KEYS.filter((l) => copyOf(reading, l))
    .map((l) => `<link rel="alternate" hreflang="${LANGS[l].htmlLang}" href="${front ? langUrl(l) : dayUrl(l, date)}">`)
    .concat(copyOf(reading, 'en') ? [`<link rel="alternate" hreflang="x-default" href="${front ? langUrl('en') : dayUrl('en', date)}">`] : [])
    .join('\n');

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: c.headline,
    description,
    inLanguage: L.htmlLang,
    datePublished: date,
    dateModified: date,
    mainEntityOfPage: url,
    image: `${SITE}/icon-1024.png`,
    author: { '@type': 'Organization', name: 'Practicing Magic', url: `${SITE}/` },
    publisher: { '@type': 'Organization', name: 'Practicing Magic', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: `${SITE}/icon-1024.png` } },
  };

  const earlier = front
    ? inLang
        .filter((r) => r.date < date)
        .reverse()
        .slice(0, EARLIER_SHOWN)
    : [];
  const earlierSection = earlier.length
    ? `
    <section>
      <h2>${esc(L.earlier)}</h2>
      <ul class="days">
${earlier
  .map((r) => `        <li><a href="/${L.path}/${r.date}/">${esc(copyOf(r, lang).headline)}</a><span class="when">${esc(longDate(r.date, lang))}</span></li>`)
  .join('\n')}
      </ul>
    </section>`
    : '';

  const between = front
    ? ''
    : `
  <div class="between">
    <span>${prev ? `<a href="/${L.path}/${prev.date}/" rel="prev">← ${esc(L.prev)}</a>` : ''}</span>
    <span>${next ? `<a href="/${L.path}/${next.date}/" rel="next">${esc(L.next)} →</a>` : `<a href="/${L.path}/">${esc(L.newest)}</a>`}</span>
  </div>`;

  const planets = planetRows(reading, lang);
  const otherLangs = LANG_KEYS.filter((l) => l !== lang && copyOf(reading, l))
    .map((l) => `<a href="${front ? `/${LANGS[l].path}/` : `/${LANGS[l].path}/${date}/`}" lang="${LANGS[l].htmlLang}" hreflang="${LANGS[l].htmlLang}">${esc(LANGS[l].name)}</a>`)
    .join('');

  return `<!doctype html>
<html lang="${L.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0B0A09">
<meta name="apple-itunes-app" content="app-id=${APP_ID}">
<link rel="canonical" href="${url}">
${alternates}
<link rel="alternate" type="application/atom+xml" title="${esc(L.feedTitle)}" href="/${L.path}/feed.xml">
<meta property="og:title" content="${esc(c.headline)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:site_name" content="Practicing Magic">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/icon-1024.png">
<meta name="twitter:card" content="summary">
<link rel="icon" href="/icon-1024.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,500;1,6..72,300&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
${STYLE}
</style>
</head>
<body>
<div class="page">

  <div class="hero">
    ${MARK('arcana-mark', 40, '#D8B778', 1)}
    <div class="wordmark"><a href="/">Practicing Magic</a></div>
    <div class="kicker"><time datetime="${date}">${esc(when)}</time></div>
    <h1>${esc(c.headline)}</h1>
    <div class="tagline">${esc(c.moon)}</div>
  </div>

  <div class="sections">

    <section>
      <h2>${esc(L.day)}</h2>
      <p>${esc(c.meaning)}</p>
    </section>
${
  whyParts.length
    ? `
    <section>
      <h2>${esc(L.why)}</h2>
${whyParts.map((t) => `      <p>${esc(t)}</p>`).join('\n')}
    </section>
`
    : ''
}${
    planets
      ? `
    <section>
      <h2>${esc(L.planets)}</h2>
${planets}
    </section>
`
      : ''
  }
    <section>
      <h2>${esc(L.app)}</h2>
      <p>${esc(L.appLine)}</p>
      <p>${esc(L.pageLine)}</p>
      <p><a href="${APP_URL}">${esc(L.get)}</a></p>
    </section>
${earlierSection}
  </div>
${between}
  <div class="foot">
    ${MARK('arcana-mark-foot', 26, '#57534E', 1.4)}
    <div class="footer-meta">${otherLangs}</div>
    <div class="footer-meta"><span>Practicing Magic · MMXXVI</span><a href="/">${esc(L.home)}</a><a href="/privacy/">${esc(L.privacy)}</a><a href="https://lightly.io" target="_blank" rel="noopener">By Lightly</a></div>
  </div>

</div>
</body>
</html>
`;
}

function feed(lang, readings) {
  const L = LANGS[lang];
  const inLang = readings.filter((r) => copyOf(r, lang)).reverse().slice(0, FEED_DAYS);
  if (!inLang.length) return undefined;
  const entries = inLang
    .map((r) => {
      const c = copyOf(r, lang);
      return `  <entry>
    <title>${esc(c.headline)}</title>
    <link href="${dayUrl(lang, r.date)}"/>
    <id>${dayUrl(lang, r.date)}</id>
    <updated>${r.date}T00:00:00Z</updated>
    <summary>${esc(`${c.moon} ${c.meaning}`)}</summary>
  </entry>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${L.htmlLang}">
  <title>${esc(L.feedTitle)}</title>
  <link href="${langUrl(lang)}"/>
  <link rel="self" href="${langUrl(lang)}feed.xml"/>
  <id>${langUrl(lang)}</id>
  <updated>${inLang[0].date}T00:00:00Z</updated>
  <author><name>Practicing Magic</name></author>
${entries}
</feed>
`;
}

function sitemap(readings) {
  const urls = [`${SITE}/`, `${SITE}/privacy/`];
  // The pages people find through a search engine (scripts/build-learn.mjs).
  const learn = learnPages();
  const dated = learn.length
    ? [{ loc: `${SITE}/learn/`, lastmod: learn.map((p) => p.updated).sort().pop() }, ...learn.map((p) => ({ loc: p.url, lastmod: p.updated }))]
    : [];
  for (const lang of LANG_KEYS) {
    const inLang = readings.filter((r) => copyOf(r, lang));
    if (!inLang.length) continue;
    dated.push({ loc: langUrl(lang), lastmod: inLang[inLang.length - 1].date });
    for (const r of inLang) dated.push({ loc: dayUrl(lang, r.date), lastmod: r.date });
  }
  return `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
${dated.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

async function main() {
  const noFetch = process.argv.includes('--no-fetch');
  mkdirSync(DATA, { recursive: true });
  let fetched;
  if (!noFetch) {
    fetched = await fetchToday();
    write(join(DATA, `${fetched.date}.json`), `${JSON.stringify(fetched, null, 2)}\n`);
  }
  const readings = loadReadings();
  if (!readings.length) throw new Error('no readings in data/sky');

  // The generated folders are rebuilt whole, so a day whose file was
  // removed from data/sky leaves no page behind.
  for (const lang of LANG_KEYS) rmSync(join(ROOT, LANGS[lang].path), { recursive: true, force: true });

  let pages = 0;
  for (const lang of LANG_KEYS) {
    const inLang = readings.filter((r) => copyOf(r, lang));
    if (!inLang.length) continue;
    const base = join(ROOT, LANGS[lang].path);
    for (const reading of inLang) {
      write(join(base, reading.date, 'index.html'), page({ reading, lang, front: false, readings }));
      pages += 1;
    }
    write(join(base, 'index.html'), page({ reading: inLang[inLang.length - 1], lang, front: true, readings }));
    const xml = feed(lang, readings);
    if (xml) write(join(base, 'feed.xml'), xml);
  }
  write(join(ROOT, 'sitemap.xml'), sitemap(readings));
  write(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

  // The new day's addresses, one per line, for the workflow to hand to
  // the search engines that take them.
  if (fetched) {
    const fresh = LANG_KEYS.filter((l) => copyOf(fetched, l)).flatMap((l) => [langUrl(l), dayUrl(l, fetched.date)]);
    write(join(ROOT, 'data', 'fresh-urls.txt'), `${fresh.join('\n')}\n`);
  }
  console.log(`${readings.length} day(s), ${pages} page(s)${fetched ? `, fetched ${fetched.date}` : ''}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
