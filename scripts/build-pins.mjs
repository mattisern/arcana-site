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
// The acts live in data/acts/<date>.json. Since 2026-11-30 the file is
// the Wizard's own act for the day, fetched from the relay by
// scripts/fetch-act.mjs just before this runs; a file committed by
// hand for a date still wins. Its shape:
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
// TIKTOK AND INSTAGRAM get a SLIDESHOW, not one card (2026-11-30): one
// still picture from an account nobody follows reaches almost nobody
// there; several pictures to swipe are what those two show to
// strangers. Four pictures, 1080 x 1350, English:
//   1. a first picture that makes someone stop  (three kinds, below)
//   2. the act                                   pins/<date>-s-act.png
//   3. why this act                              pins/<date>-s-why.png
//   4. where the app is                          slides/app-en.png
// THE THREE FIRST PICTURES are three guesses at what stops a thumb,
// posted apart so the numbers can say which is right:
//   a. a moment a person knows ("For the thing you keep putting off.",
//      from data/hooks.json)                     pins/<date>-s-hook-a.png
//   b. what it is, plainly ("A spell for courage. Two minutes.
//      Nothing to buy.")                         pins/<date>-s-hook-b.png
//   c. the Wizard's own public line for the day ("Lake without wind";
//      only when the act has one)                pins/<date>-s-hook-c.png
//
// THE PAINTINGS (2026-12-01; Mattis: "Are you using images from our
// fantastic library?"). The app shows a painting beside every piece of
// advice, picked by the Wizard's kind of advice. The posts do the same:
// the pin has the painting on top with the act under it, and each
// slideshow's first picture is a painting with the line low on it. The
// painting's title, painter and year are on the picture in small
// letters. data/paintings.json is the list (and says which of the
// app's paintings are left out of posts, and why); the copies are in
// paintings/. An act with no `category` (one written by hand), or a
// kind with no painting, is drawn in the plain dress as before. The
// act, the why and the pieces from the old books stay words on black.
//
// THE LAST PICTURE SAYS WHAT ARCANA IS (Mattis, 2026-12-01: "most
// scrollers WONT know what Arcana is, so we cant lead with 'arcanas
// library...' if they dont know what arcana is"). On every slideshow
// the last picture's big line is WHAT_ARCANA_IS, his sentence: what
// the app is for and where to get it, starting at the reader. What
// ties it to this post goes under it, small. The rules every post
// follows are in the app's repository, docs/posts.md; change a rule
// there and here, then the pictures already drawn.
//
// A picture that already exists is left alone. Run by
// .github/workflows/sky.yml.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// THE APP'S NAME, OUTSIDE THE APP: Natural Magic (Mattis, 2026-12-06:
// "Its decided", and "focus on the outwards marketing stuff and make
// all that say Natural Magic"). The app and its two store pages were
// still named "Arcana: Real Magic" that day, and a person who reads
// "Natural Magic" on a picture and searches a store would find
// nothing. So while data/name.json has `listedAs`, a post's last
// picture and the words under a post name that too. The line goes
// away by itself: scripts/store-name.mjs empties `listedAs` on the
// first night both stores show the new name, and the three last
// pictures are drawn again without it.
const NAMES = JSON.parse(readFileSync(join(ROOT, 'data', 'name.json'), 'utf8'));
export const APP_NAME = NAMES.name;
export const LISTED_AS = NAMES.listedAs || '';
// Only on pictures. The old name is kept on one line.
export const STILL_LISTED = LISTED_AS ? `For now the stores list it under its old name, ${LISTED_AS.replaceAll(' ', '\u00a0')}.` : '';
const ACTS = join(ROOT, 'data', 'acts');
const PINS = join(ROOT, 'pins');
const FONTS = join(ROOT, 'fonts');

// LITTLE TEXT AT THE TOP AND THE BOTTOM (Mattis, 2026-12-01: "i think
// there is a little bit too much text in the header and footer";
// docs/posts.md rule 15 in the app's repository). Around what a
// picture says there is the mark at the top and ONE line at the
// bottom, the name. No "on the next picture" lines, and no heading
// that repeats what the picture before already said. Kept: "For
// courage" on a picture that stands alone, a painting's credit, and
// the headings of the old-books pictures, which say whose words are
// whose.
//
// A picture that stands alone (a pin) has nothing after it to say
// what the app is, so its one line is the name, which says "magic"
// itself and is not translated (until 2026-12-06 it was "Arcana" with
// "real magic" in the picture's language). The phones and the stores
// are named in the words under the post and on a slideshow's last
// picture, both of them, never one alone.
export const PIN_LANGS = {
  en: { htmlLang: 'en', name: APP_NAME },
  es: { htmlLang: 'es', name: APP_NAME },
  sv: { htmlLang: 'sv', name: APP_NAME },
  pt: { htmlLang: 'pt-BR', name: APP_NAME },
};

// The two shapes a picture is drawn in. `act` scales the act's size;
// the rest are pixels.
export const SHAPES = {
  pin: { w: 1000, h: 1500, pad: '150px 104px 120px', act: 1, why: 34, gap: 64, kicker: 72, mark: 84 },
  instagram: { w: 1080, h: 1350, pad: '96px 104px 80px', act: 0.9, why: 32, gap: 44, kicker: 52, mark: 76 },
};
// Instagram is one account, so one language.
export const INSTAGRAM_LANG = 'en';

export const esc = (s) =>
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

// ---------------------------------------------------------------
// The paintings.

const PAINTINGS = join(ROOT, 'data', 'paintings.json');
const PAINTING_FILES = join(ROOT, 'paintings');

/**
 * The painting for an act, or undefined: from the paintings of the
 * Wizard's kind of advice, by the day. `slot` 0 is the pin and first
 * picture a; 1 and 2 are first pictures b and c, so the three
 * slideshows of one day open on three different paintings.
 * post-pins.mjs asks this too, to name the painting under the post.
 */
export function paintingFor(act, slot = 0) {
  if (!act?.category || !act.date || !existsSync(PAINTINGS)) return undefined;
  const pool = (JSON.parse(readFileSync(PAINTINGS, 'utf8')).paintings ?? []).filter(
    (p) => p.category === act.category && existsSync(join(PAINTING_FILES, `${p.id}.jpg`))
  );
  if (!pool.length) return undefined;
  const day = Math.floor(Date.parse(`${act.date}T12:00:00Z`) / 86_400_000);
  const p = pool[(day * 3 + slot) % pool.length];
  return { ...p, file: join(PAINTING_FILES, `${p.id}.jpg`), credit: `${p.title} · ${p.artist}, ${p.circa}` };
}

// Where a crop looks: the painting's own `at` when the list gives one;
// else high on a tall painting (faces sit high) and a little above the
// middle of a wide one.
const lookAt = (p) => p.at ?? (p.w / p.h < 1.15 ? 'center 15%' : 'center 40%');

export const FACES = () => {
  const font = (file) => pathToFileURL(join(FONTS, file)).href;
  return `
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: normal; src: url('${font('EBGaramond_400Regular.ttf')}'); }
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: italic; src: url('${font('EBGaramond_400Regular_Italic.ttf')}'); }
  @font-face { font-family: 'Newsreader'; font-weight: 500; font-style: normal; src: url('${font('Newsreader_500Medium.ttf')}'); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { color: #EDE9E3; font-family: 'EB Garamond', Georgia, serif; -webkit-font-smoothing: antialiased; background: #0B0A09; overflow: hidden; }
  .caps { font-family: Newsreader, Georgia, serif; font-weight: 500; text-transform: uppercase; }`;
};
export const MARK = (size) =>
  `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="#D8B778" stroke-width="1" aria-hidden="true"><mask id="m"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask><g mask="url(#m)"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g><rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect></svg>`;

// The pin with a painting: the painting on top, fading into the page,
// the act and its Why under it.
function paintingPinHtml({ lang, c, painting }) {
  const tight = whyScale(c.why);
  return `<!doctype html>
<html lang="${PIN_LANGS[lang].htmlLang}">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: 1000px; height: 1500px; }
  .art { height: 560px; background: url('${pathToFileURL(painting.file).href}') ${lookAt(painting)} / cover no-repeat; position: relative; }
  .art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(11,10,9,0) 72%, rgba(11,10,9,1) 100%); }
  .body { height: 940px; display: grid; grid-template-rows: auto 1fr auto; justify-items: center; text-align: center; padding: 16px 84px 44px; }
  .kicker { font-size: 23px; letter-spacing: 0.32em; text-indent: 0.32em; color: #D8B778; }
  .middle { align-self: center; display: grid; justify-items: center; }
  h1 { font-weight: 400; font-size: ${Math.round(actSize(c.act) * 0.9 * (tight < 1 ? 0.94 : 1))}px; line-height: 1.16; letter-spacing: 0.005em; text-wrap: balance; }
  .why { margin-top: 36px; padding-top: 30px; border-top: 1px solid #211E1B; width: 100%;
         font-size: ${Math.round(33 * tight)}px; line-height: 1.42; color: #A5A099; text-wrap: pretty; }
  .foot { display: grid; justify-items: center; gap: 16px; width: 100%; }
  .credit { font-size: 12px; letter-spacing: 0.16em; text-indent: 0.16em; line-height: 1.5; color: #57534E; text-wrap: balance; }
</style>
</head>
<body>
  <div class="art"></div>
  <div class="body">
    <div class="kicker caps">${esc(c.for)}</div>
    <div class="middle">
      <h1>${esc(c.act)}</h1>
      <div class="why">${esc(c.why)}</div>
    </div>
    <div class="foot">
      ${MARK(44)}
      <div class="credit caps">${esc(painting.credit)}</div>
    </div>
  </div>
</body>
</html>
`;
}

// A slideshow's first picture with a painting: the painting fills the
// top four fifths and fades to the page under it, with the line set
// low, over the fade. (Filling the whole picture put the lower half of
// every painting under the words, and many keep their people there.)
// A shade under the mark at the top, so it shows on a bright sky.
function paintingHookHtml({ big, small, painting }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: ${SLIDE.w}px; height: ${SLIDE.h}px; }
  .art { position: absolute; left: 0; right: 0; top: 0; height: 1060px; background: url('${pathToFileURL(painting.file).href}') ${lookAt(painting)} / cover no-repeat; }
  .shade { position: absolute; left: 0; right: 0; top: 0; height: 1062px; background: linear-gradient(180deg, rgba(11,10,9,0.62) 0px, rgba(11,10,9,0.08) 210px, rgba(11,10,9,0) 420px, rgba(11,10,9,0) 640px, rgba(11,10,9,0.62) 860px, rgba(11,10,9,1) 1060px); }
  .brand { position: absolute; top: 56px; left: 0; right: 0; display: grid; justify-items: center; gap: 14px; }
  .brand .caps { font-size: 20px; letter-spacing: 0.32em; text-indent: 0.32em; text-shadow: 0 1px 12px rgba(0,0,0,0.7); }
  .low { position: absolute; left: 96px; right: 96px; bottom: 44px; display: grid; justify-items: center; text-align: center; }
  h1 { font-weight: 400; font-size: ${sizeFor(big, [[60, 78], [40, 88], [0, 100]])}px; line-height: 1.1; text-wrap: balance; text-shadow: 0 2px 24px rgba(0,0,0,0.6); }
  .small { margin-top: 30px; font-size: 36px; color: #D9D4CC; text-shadow: 0 1px 12px rgba(0,0,0,0.6); }
  .credit { margin-top: 56px; font-size: 15px; letter-spacing: 0.2em; text-indent: 0.2em; line-height: 1.5; color: #A5A099; text-wrap: balance; }
</style>
</head>
<body>
  <div class="art"></div>
  <div class="shade"></div>
  <div class="brand">${MARK(54)}</div>
  <div class="low">
    <h1>${esc(big)}</h1>
    ${small ? `<div class="small">${esc(small)}</div>` : ''}
    <div class="credit caps">${esc(painting.credit)}</div>
  </div>
</body>
</html>
`;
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

// The Wizard's Why runs to about sixty words, twice a hand-written
// one. A longer Why is set smaller, and the act above it a step
// smaller too, so the two always fit the picture.
function whyScale(text) {
  const n = [...text].length;
  if (n > 420) return 0.76;
  if (n > 340) return 0.82;
  if (n > 260) return 0.9;
  return 1;
}

function html({ lang, c, shape = 'pin' }) {
  const d = SHAPES[shape];
  const tight = whyScale(c.why);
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
  html, body { width: ${d.w}px; height: ${d.h}px; background: #0B0A09; overflow: hidden; }
  body { color: #EDE9E3; font-family: 'EB Garamond', Georgia, serif; -webkit-font-smoothing: antialiased;
         display: grid; grid-template-rows: auto 1fr auto; justify-items: center; padding: ${d.pad}; text-align: center; }
  .top { display: grid; justify-items: center; }
  .kicker { margin-top: ${d.kicker}px; font-family: Newsreader, Georgia, serif; font-weight: 500; font-size: 24px;
            letter-spacing: 0.32em; text-indent: 0.32em; text-transform: uppercase; color: #D8B778; }
  .middle { align-self: center; display: grid; justify-items: center; padding-bottom: 40px; }
  h1 { font-weight: 400; font-size: ${Math.round(actSize(c.act) * d.act * (tight < 1 ? 0.92 : 1))}px; line-height: 1.16; letter-spacing: 0.005em; text-wrap: balance; }
  .why { margin-top: ${d.gap}px; padding-top: ${d.gap - 8}px; border-top: 1px solid #211E1B; width: 100%;
         font-size: ${Math.round(d.why * tight)}px; line-height: 1.42; color: #A5A099; text-wrap: pretty; }
</style>
</head>
<body>
  <div class="top">
    <svg viewBox="0 0 48 48" width="${d.mark}" height="${d.mark}" fill="none" stroke="#D8B778" stroke-width="1" aria-hidden="true">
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
</body>
</html>
`;
}

// ---------------------------------------------------------------
// The slideshow's pictures.

const SLIDE = { w: 1080, h: 1350 };
// His sentence (2026-12-01), with "the" before App Store. Only the
// app's name in it changed on 2026-12-06, from "Arcana: Real Magic".
export const WHAT_ARCANA_IS =
  `If you want to learn how to practice the occult, based on the historical tradition, download ${APP_NAME} on the App Store or Google Play.`;
export const SLIDE_LANG = 'en';
const SLIDES = join(ROOT, 'slides');
const HOOKS = join(ROOT, 'data', 'hooks.json');

/** "For courage" -> "courage": the quality as a plain word. */
export function qualityWord(c) {
  return String(c.for ?? '').replace(/^\S+\s+/, '').trim().toLowerCase();
}

/** The week's line for a quality from data/hooks.json, or undefined. */
function situation(act) {
  if (!existsSync(HOOKS)) return undefined;
  const lines = JSON.parse(readFileSync(HOOKS, 'utf8'))[act.quality];
  if (!Array.isArray(lines) || !lines.length) return undefined;
  const week = Math.floor(Date.parse(`${act.date}T12:00:00Z`) / (7 * 86_400_000));
  return lines[week % lines.length];
}

/**
 * The first pictures this act can have, by kind: { a, b, c }, each
 * { big, small } or missing. post-pins.mjs asks this too, so the two
 * scripts always agree on which slideshows exist.
 */
export function hooksFor(act) {
  const c = actCopy(act, SLIDE_LANG);
  if (!c) return {};
  const word = qualityWord(c);
  const hooks = {};
  const moment = situation(act);
  if (moment) hooks.a = { big: moment, small: `One act of real magic, ${c.for.toLowerCase()}` };
  hooks.b = { big: `A spell for ${word}.`, small: 'Two minutes. Nothing to buy.' };
  if (c.share) hooks.c = { big: c.share, small: `Today's magic, ${c.for.toLowerCase()}` };
  return hooks;
}

export function sizeFor(text, steps) {
  const n = [...text].length;
  for (const [over, size] of steps) if (n > over) return size;
  return steps[steps.length - 1][1];
}

function slideHtml({ kicker, big, bigSize, small, smallSize = 34, extraKicker, extra, w = SLIDE.w, h = SLIDE.h }) {
  const font = (file) => pathToFileURL(join(FONTS, file)).href;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: normal; src: url('${font('EBGaramond_400Regular.ttf')}'); }
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: italic; src: url('${font('EBGaramond_400Regular_Italic.ttf')}'); }
  @font-face { font-family: 'Newsreader'; font-weight: 500; font-style: normal; src: url('${font('Newsreader_500Medium.ttf')}'); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${w}px; height: ${h}px; background: #0B0A09; overflow: hidden; }
  body { color: #EDE9E3; font-family: 'EB Garamond', Georgia, serif; -webkit-font-smoothing: antialiased;
         display: grid; grid-template-rows: auto 1fr auto; justify-items: center; padding: 110px ${w < 1080 ? 96 : 104}px 84px; text-align: center; }
  .top { display: grid; justify-items: center; min-height: 150px; }
  .kicker { margin-top: 52px; font-family: Newsreader, Georgia, serif; font-weight: 500; font-size: 24px;
            letter-spacing: 0.32em; text-indent: 0.32em; text-transform: uppercase; color: #D8B778; }
  .middle { align-self: center; display: grid; justify-items: center; padding-bottom: 30px; }
  h1 { font-weight: 400; font-size: ${bigSize}px; line-height: 1.14; letter-spacing: 0.005em; text-wrap: balance; }
  .small { margin-top: 52px; font-size: ${smallSize}px; line-height: 1.42; color: #A5A099; text-wrap: pretty; }
  .extra { margin-top: 46px; padding-top: 38px; border-top: 1px solid #211E1B; width: 100%; display: grid; justify-items: center; gap: 18px; }
  .extra .kicker { margin-top: 0; font-size: 20px; }
  .extra .line { font-size: 34px; line-height: 1.36; color: #EDE9E3; text-wrap: balance; }
</style>
</head>
<body>
  <div class="top">
    <svg viewBox="0 0 48 48" width="76" height="76" fill="none" stroke="#D8B778" stroke-width="1" aria-hidden="true">
      <mask id="m"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask>
      <g mask="url(#m)"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g>
      <rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect>
    </svg>
    ${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}
  </div>
  <div class="middle">
    <h1>${esc(big)}</h1>
    ${small ? `<div class="small">${esc(small)}</div>` : ''}
    ${extra ? `<div class="extra"><div class="kicker">${esc(extraKicker)}</div><div class="line">${esc(extra)}</div></div>` : ''}
  </div>
</body>
</html>
`;
}

// THE LAST PICTURE OF EVERY SLIDESHOW: his sentence, then the app's home
// in a phone (Mattis, 2026-12-06: "can we moving forward include a
// screenshot of the app (with a phone around it so to say) on the last
// slide?"). The screen is slides/home-screen.png, a copy of the store's
// own picture of home (the app repository's
// store/screenshots/2-today.png), so it is never a screen of something
// not released; `release-post.mjs draw` takes a newer one by itself.
// There is no second line under his sentence any more: the screen shows
// what that line said, and the picture has fewer words. The phone runs
// off the bottom edge and fades out, so the act on the screen is big
// enough to read. Without the screen file the picture is his sentence
// alone, as before.
export const HOME_SCREEN = join(SLIDES, 'home-screen.png');
export const LAST_SLIDES = ['app-en.png', 'app-library-en.png', 'app-plain-en.png'].map((f) => join(SLIDES, f));
export function lastSlideHtml() {
  if (!existsSync(HOME_SCREEN)) return slideHtml({ big: WHAT_ARCANA_IS, bigSize: 60 });
  const phone = 640;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: ${SLIDE.w}px; height: ${SLIDE.h}px; overflow: hidden; }
  body { display: grid; grid-template-rows: auto auto 1fr; justify-items: center; padding: 84px 96px 0; text-align: center; }
  h1 { margin-top: 44px; max-width: 880px; font-weight: 400; font-size: 46px; line-height: 1.2; letter-spacing: 0.005em; text-wrap: balance; }
  .phone { position: relative; margin-top: 64px; width: ${phone}px; height: 1300px; padding: 11px; border-radius: 84px; background: #26221F;
           box-shadow: inset 0 0 0 1.5px #7A7063, 0 0 0 1px #3A352F; }
  .screen { width: 100%; height: 100%; border-radius: 74px; overflow: hidden; background: #000; }
  .screen img { display: block; width: 100%; }
  .island { position: absolute; left: 50%; top: 27px; width: ${Math.round(phone * 0.27)}px; height: ${Math.round(phone * 0.078)}px; margin-left: -${Math.round(phone * 0.135)}px; border-radius: 40px; background: #000; }
  .fade { position: absolute; left: 0; right: 0; bottom: 0; height: 330px; background: linear-gradient(to bottom, rgba(11, 10, 9, 0) 0%, #0B0A09 80%); }
</style>
</head>
<body>
  ${MARK(64)}
  <h1>${esc(WHAT_ARCANA_IS)}</h1>
  <div class="phone"><div class="screen"><img src="${pathToFileURL(HOME_SCREEN).href}" alt=""></div><div class="island"></div></div>
  <div class="fade"></div>
</body>
</html>
`;
}

/** Draw the last pictures that are not there. Returns how many it drew. */
export function drawLastSlides({ chrome = findChrome() } = {}) {
  mkdirSync(SLIDES, { recursive: true });
  let drawn = 0;
  for (const out of LAST_SLIDES) {
    if (existsSync(out)) continue;
    shoot({ page: lastSlideHtml(), out, w: SLIDE.w, h: SLIDE.h, chrome });
    drawn += 1;
  }
  return drawn;
}

export function shoot({ page, out, w, h, chrome }) {
  if (!chrome) throw new Error('no Chrome found to draw with (set CHROME_BIN)');
  const work = mkdtempSync(join(tmpdir(), 'arcana-pins-'));
  try {
    const file = join(work, 'page.html');
    writeFileSync(file, page);
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=${w},${h}`,
        '--allow-file-access-from-files',
        '--virtual-time-budget=3000',
        `--user-data-dir=${join(work, 'profile')}`,
        `--screenshot=${out}`,
        pathToFileURL(file).href,
      ],
      { stdio: 'ignore', timeout: 120_000 }
    );
    if (!existsSync(out)) throw new Error(`Chrome wrote no picture: ${out}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/**
 * Draw the day's slideshow pictures that are not there yet. `dir` and
 * `appDir` let a preview draw somewhere else. Returns how many it drew.
 */
export function drawSlides({ act, dir = PINS, appDir = SLIDES, chrome = findChrome() }) {
  const c = actCopy(act, SLIDE_LANG);
  if (!c) return 0;
  const pages = [];
  const hooks = hooksFor(act);
  for (const [kind, hook] of Object.entries(hooks)) {
    const painting = paintingFor(act, Math.max(0, 'abc'.indexOf(kind)));
    if (painting) {
      pages.push({
        out: join(dir, `${act.date}-s-hook-${kind}.png`),
        page: paintingHookHtml({ big: hook.big, small: hook.small, painting }),
      });
      continue;
    }
    pages.push({
      out: join(dir, `${act.date}-s-hook-${kind}.png`),
      page: slideHtml({
        big: hook.big,
        bigSize: sizeFor(hook.big, [[60, 84], [40, 96], [0, 108]]),
        small: hook.small,
        smallSize: 38,
      }),
    });
  }
  pages.push({
    out: join(dir, `${act.date}-s-act.png`),
    page: slideHtml({
      big: c.act,
      bigSize: sizeFor(c.act, [[190, 56], [150, 62], [110, 68], [0, 76]]),
    }),
  });
  pages.push({
    out: join(dir, `${act.date}-s-why.png`),
    page: slideHtml({
      big: c.why,
      bigSize: sizeFor(c.why, [[420, 36], [340, 40], [260, 44], [180, 50], [0, 56]]),
    }),
  });
  mkdirSync(appDir, { recursive: true });
  pages.push({
    out: join(appDir, 'app-en.png'),
    page: lastSlideHtml(),
  });
  let drawn = 0;
  for (const { out, page } of pages) {
    if (existsSync(out)) continue;
    shoot({ page, out, w: SLIDE.w, h: SLIDE.h, chrome });
    drawn += 1;
  }
  return drawn;
}

// ---------------------------------------------------------------
// FROM THE OLD BOOKS (data/lore.json): one a day, in turn, beside the
// day's act. A highlight from a grimoire or a piece of knowledge about
// magic, with its author and book named (Mattis, 2026-11-30: "it can
// also show highlights from grimoires, and knowledge about magic in
// general… quotes, spells, ideas, resonances"). The file's own first
// lines hold the rule that matters: nothing in it is written from
// memory.
//
// A PASSAGE COMES WITH AN ACT (docs/posts.md in the app's repository,
// rule 2, agreed 2026-12-01: "a passage alone is only reading"). Every
// piece that is posted has `act`: Arcana's own small act that follows
// from the passage. It is shown under its own heading and said to be
// Arcana's, never the book's. A piece without an act, or with `hold`
// (one of its lines says something that is in none of the library's
// books), is not posted.
//
// Five pictures to swipe on TikTok and Instagram (the line that makes
// someone stop, the words from the book with their source, what it
// means, the act, what Arcana is) and one tall picture for
// Pinterest. They are drawn once per item, into lore/, not once per
// day: the items come round again, and the pictures are reused.

const LORE = join(ROOT, 'data', 'lore.json');
const LORE_PICS = join(ROOT, 'lore');

/** Today's item (UTC day), with its source line made, or undefined. */
export function todaysLore(now = new Date()) {
  if (!existsSync(LORE)) return undefined;
  const lore = JSON.parse(readFileSync(LORE, 'utf8'));
  // Only pieces that may be posted: an act, and nothing held back.
  const items = (Array.isArray(lore.items) ? lore.items : []).filter((candidate) => candidate.act && !candidate.hold);
  if (!items.length) return undefined;
  // A piece made today (scripts/fetch-lore.mjs adds one a day, from the
  // relay) is today's. With none, the earlier pieces take turns.
  const today = now.toISOString().slice(0, 10);
  const item =
    items.find((candidate) => candidate.date === today) ??
    items[Math.floor(now.getTime() / 86_400_000) % items.length];
  if (!item?.id || !item.hook || !item.text || !item.say || !item.act) return undefined;
  const book = item.source ? lore.sources?.[item.source] : undefined;
  // A hand-made piece names its book by key; a fetched one carries its
  // source line whole.
  return { ...item, credit: item.credit ?? [book, item.where].filter(Boolean).join(' · ') };
}

/**
 * THE TOP LINE OF A PIECE: WHOSE WORDS FOLLOW, NEVER THE KIND OF PICTURE.
 * Mattis, 2026-12-06: "The copy on the "from the old books" on the top
 * is too literal; it says like "from the old books" and "from the books"
 * and such." Until then every picture had a heading that named what it
 * was ("From the old books of magic", "From the book", "What it means",
 * "An act from this"). Now the first picture and the pin name the author
 * and the book's own year ("Agrippa · 1533") and the other pictures have
 * the mark alone: the quote stands in quote marks with its source under
 * it, and the act picture's bottom line says the act is Arcana's.
 *
 * Read from the piece's source line, so a new book in the relay's
 * library needs nothing here. The author is the part before the first
 * comma; a name in brackets wins ("Frater Perdurabo (Aleister Crowley)
 * and Soror Virakam" is Aleister Crowley; the full line is on the next
 * picture). The year is the first one before "translated by": a
 * translation's year is not the book's, so Iamblichus gets none.
 */
export function whose(credit) {
  const book = String(credit ?? '').split(' · ')[0];
  const first = book.split(',')[0].trim();
  if (!first) return undefined;
  const author = first.match(/\(([^)]+)\)/)?.[1] ?? first;
  const year = book.slice(first.length).split(/,\s*translated by/)[0].match(/\b1\d{3}\b/)?.[0];
  return [author, year].filter(Boolean).join(' · ');
}

/** Where an item's pictures live on the site, in the order shown. */
export function lorePictures(item) {
  return {
    slides: [
      `lore/${item.id}-hook.png`,
      `lore/${item.id}-text.png`,
      `lore/${item.id}-say.png`,
      `lore/${item.id}-act.png`,
      'slides/app-library-en.png',
    ],
    pin: `lore/${item.id}-pin.png`,
  };
}

/** Draw an item's pictures that are not there yet. Returns how many it drew. */
export function drawLore({ item, dir = LORE_PICS, appDir = SLIDES, chrome = findChrome() }) {
  // TRAP: a hand-made piece in data/lore.json has no `credit`; todaysLore
  // puts it together from `source` and `where`. Drawn straight from the
  // file, the pictures lose the author line and the source under the quote
  // (done by mistake on 2026-12-06 and drawn again the same day).
  if (item.credit === undefined) throw new Error(`${item.id}: no credit line; take the piece from todaysLore, not from the file`);
  mkdirSync(dir, { recursive: true });
  mkdirSync(appDir, { recursive: true });
  const pages = [
    {
      out: join(dir, `${item.id}-hook.png`),
      page: slideHtml({
        kicker: whose(item.credit),
        big: item.hook,
        bigSize: sizeFor(item.hook, [[60, 84], [40, 96], [0, 108]]),
      }),
    },
    {
      out: join(dir, `${item.id}-text.png`),
      page: slideHtml({
        big: item.text,
        bigSize: sizeFor(item.text, [[190, 50], [140, 56], [90, 64], [0, 76]]),
        small: item.credit,
        smallSize: 30,
      }),
    },
    {
      out: join(dir, `${item.id}-say.png`),
      page: slideHtml({
        big: item.say,
        bigSize: sizeFor(item.say, [[200, 48], [150, 54], [100, 60], [0, 68]]),
      }),
    },
    {
      out: join(dir, `${item.id}-act.png`),
      page: slideHtml({
        big: item.act,
        bigSize: sizeFor(item.act, [[190, 50], [150, 56], [110, 62], [0, 70]]),
        small: `The act is ${APP_NAME}’s own, not the book’s.`,
        smallSize: 30,
      }),
    },
    {
      out: join(appDir, 'app-library-en.png'),
      page: lastSlideHtml(),
    },
    {
      out: join(dir, `${item.id}-pin.png`),
      w: 1000,
      h: 1500,
      page: slideHtml({
        w: 1000,
        h: 1500,
        kicker: whose(item.credit),
        big: item.hook,
        bigSize: sizeFor(item.hook, [[60, 76], [40, 88], [0, 100]]),
        small: [item.text, item.credit].filter(Boolean).join(' — '),
        smallSize: sizeFor(item.text, [[190, 28], [120, 31], [0, 34]]),
        extraKicker: `${APP_NAME}’s own act`,
        extra: item.act,
      }),
    },
  ];
  let drawn = 0;
  for (const { out, page, w = SLIDE.w, h = SLIDE.h } of pages) {
    if (existsSync(out)) continue;
    shoot({ page, out, w, h, chrome });
    drawn += 1;
  }
  return drawn;
}

export function findChrome() {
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
export function drawPin({ lang, c, out, shape = 'pin', painting, chrome = findChrome() }) {
  if (!chrome) throw new Error('no Chrome found to draw with (set CHROME_BIN)');
  const work = mkdtempSync(join(tmpdir(), 'arcana-pins-'));
  try {
    const page = join(work, `${lang}.html`);
    writeFileSync(page, painting && shape === 'pin' ? paintingPinHtml({ lang, c, painting }) : html({ lang, c, shape }));
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=${SHAPES[shape].w},${SHAPES[shape].h}`,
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
  const lore = todaysLore();
  if (lore) console.log(`from the old books (${lore.id}): ${drawLore({ item: lore })} picture(s) drawn`);
  const act = todaysAct();
  if (!act) {
    console.log('no act written for today: no pictures of an act');
    return;
  }
  mkdirSync(PINS, { recursive: true });
  let drawn = 0;
  for (const lang of Object.keys(PIN_LANGS)) {
    const c = actCopy(act, lang);
    if (!c) continue;
    const out = join(PINS, `${act.date}-${lang}.png`);
    if (existsSync(out)) continue;
    drawPin({ lang, c, out, painting: paintingFor(act) });
    drawn += 1;
  }
  drawn += drawSlides({ act });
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
