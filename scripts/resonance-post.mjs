// THE RESONANCE POST: ONE THING AND WHAT BELONGS WITH IT, AS A SLIDESHOW.
//
// Mattis, 2026-12-06: "I'd like to have resonances, like a color and
// what that resonates with, a planet and what that resonates with ..."
// and, on the first samples, "i think its better with slides, like the
// first one being / Red / the color of courage, fire ... / Then sliding
// gives more details on different resonances to red". The rule is
// docs/posts.md rule 21 in the app's repository; change it there
// first, then here.
//
// THE PICTURES, in resonances/<id>/:
//   1.png        the thing, big, and one line of what it stands for
//   2.png ...    one resonance each: a word, then a short quote from
//                the old book or one plain sentence of our own
//   use.png      what to do with it (Practicing Magic's own line)
//   pin.png      1000 x 1500, stands alone: the same as one list
// The slideshow ends with slides/app-plain-en.png.
//
// THE MARK, NOT THE NAME, ENDS EACH PICTURE (Mattis, 2026-12-06:
// "natural magic in the footer does not look like an app name now, we
// might need the symbol or something, or just dont have it there at
// all"). The two words alone read as an ordinary phrase. The name is
// in the last picture's sentence.
//
//   node scripts/resonance-post.mjs draw [id]
//       draws the pictures that are not there yet. LOOK at each one
//       before committing it. The nightly job never draws these.
//   node scripts/resonance-post.mjs check <saved page> [...]
//       reads every quote in the list against saved copies of the
//       pages named in `read`, and fails on one that is not there.
//   node scripts/resonance-post.mjs threads
//       prints the day's item as words for Threads. Sends nothing.
//   BUFFER_API_KEY=... node scripts/resonance-post.mjs send
//       on a resonance day (data/rotation.json) sends the next item:
//       a pin at once, a slideshow to Instagram and to TikTok at the
//       hours below. RESONANCE_POST_DRY=1 says what would go and sends
//       nothing; RESONANCE_POST_DRY=all does so for every item.
//
// ONCE: data/pins-posted/resonance-<id>.json records what Buffer
// accepted, per place. English only.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, FACES, findChrome, shoot } from './build-pins.mjs';
import { appUrl, CHANNEL_ID, createPost, fit, INSTAGRAM, instagramWords, isPublic, SITE, TARGETS, TIKTOK } from './post-pins.mjs';
import { allPaused, isDay } from './rotation.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIST = join(ROOT, 'data', 'resonances.json');
const PICTURES = join(ROOT, 'resonances');
const POSTED = join(ROOT, 'data', 'pins-posted');
const LAST = 'slides/app-plain-en.png';
// UTC hours. One whose hour has passed goes out at once.
const HOURS = { instagram: 15, tiktok: 20 };
const TAGS = {
  tiktok: '#witchtok #occult #correspondences #magic #realmagic',
  instagram: '#witchesofinstagram #occult #correspondences #magic #realmagic',
};
// Pinterest takes 500 through Buffer; Threads takes 500. See post-pins.mjs.
const TEXT_MAX = 480;
const TEXT_MAX_LONG = 1800;
const THREADS_MAX = 500;
const SLIDE = { w: 1080, h: 1350 };
const PIN = { w: 1000, h: 1500 };

const list = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : { items: [] });
const whole = (r) => r.id && r.name && r.line && r.with && r.use && r.bg && r.ink && Array.isArray(r.slides) && r.slides.length >= 2 && r.slides.every((s) => s.kicker && s.big && s.plain && (s.quote || s.say));
const items = () => (list().items ?? []).filter(whole);

const slideFiles = (r) => [`resonances/${r.id}/1.png`, ...r.slides.map((_, i) => `resonances/${r.id}/${i + 2}.png`), `resonances/${r.id}/use.png`];
const pictures = (r) => ({ slides: [...slideFiles(r), LAST], pin: `resonances/${r.id}/pin.png` });

const mark = (size, colour) =>
  `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="${colour}" stroke-width="1.2" aria-hidden="true"><mask id="m"><rect x="-2" y="-2" width="52" height="52" fill="white"></rect><rect x="19.9" y="19.9" width="8.2" height="8.2" transform="rotate(45 24 24)" fill="black" stroke="none"></rect></mask><g mask="url(#m)"><line x1="24" y1="0" x2="24" y2="48"></line><line x1="0" y1="24" x2="48" y2="24"></line><line x1="12.1" y1="12.1" x2="35.9" y2="35.9"></line><line x1="12.1" y1="35.9" x2="35.9" y2="12.1"></line></g><rect x="20.8" y="20.8" width="6.4" height="6.4" transform="rotate(45 24 24)"></rect></svg>`;

const base = (r, w, h) => `${FACES()}
  html, body { width: ${w}px; height: ${h}px; background: ${r.bg}; }
  body { color: ${r.ink}; padding: 110px 104px 84px; display: flex; flex-direction: column; align-items: center; text-align: center;
         --soft: color-mix(in srgb, ${r.ink} 76%, ${r.bg}); --line: color-mix(in srgb, ${r.ink} 34%, ${r.bg}); }
  .top { height: 90px; display: grid; place-items: center; flex: none; }
  .glyph { font-size: 84px; line-height: 1; color: ${r.mark ?? r.ink}; font-family: 'Apple Symbols', 'Segoe UI Symbol', 'DejaVu Sans', serif; }
  .kicker, .foot { color: var(--soft); }
  .kicker { font-size: 26px; letter-spacing: 0.34em; text-indent: 0.34em; }
  .mid { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; width: 100%; }
  h1 { font-weight: 400; line-height: 1.04; letter-spacing: -0.01em; text-wrap: balance; }
  .small { margin-top: 40px; font-size: 50px; line-height: 1.22; text-wrap: balance; }
  .rule { width: 120px; height: 1px; background: var(--line); margin-top: 56px; flex: none; }
  .quote { margin-top: 52px; font-style: italic; font-size: 44px; line-height: 1.28; text-wrap: balance; }
  .credit { margin-top: 22px; font-size: 24px; color: var(--soft); }
  .foot { font-size: 24px; letter-spacing: 0.26em; text-indent: 0.26em; margin-bottom: 44px; }
  .end { flex: none; opacity: 0.85; }`;

const page = (r, w, h, style, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${base(r, w, h)}
${style}
</style>
</head>
<body>
${body}
  <div class="end">${mark(54, r.mark ?? r.ink)}</div>
</body>
</html>
`;

const bigSize = (text, steps) => steps.find(([over]) => [...text].length > over)[1];

function firstHtml(r) {
  return page(r, SLIDE.w, SLIDE.h, `  h1 { font-size: ${bigSize(r.name, [[9, 190], [5, 240], [-1, 300]])}px; }\n  .small { font-style: italic; }`, `  <div class="top"><div class="glyph">${esc(r.glyph ?? '')}&#xFE0E;</div></div>
  <div class="mid"><h1>${esc(r.name)}</h1><div class="small">${esc(r.line)}</div></div>
  <div class="foot caps">What resonates with ${esc(r.name.toLowerCase())}  →</div>`);
}

function resonanceHtml(r, s, credit) {
  return page(r, SLIDE.w, SLIDE.h, `  h1 { font-size: ${bigSize(s.big, [[11, 150], [-1, 190]])}px; }`, `  <div class="top"><div class="kicker caps">${esc(s.kicker)}</div></div>
  <div class="mid"><h1>${esc(s.big)}</h1>${
    s.quote ? `<div class="rule"></div><div class="quote">${esc(s.quote)}</div><div class="credit">${esc(credit)}</div>` : `<div class="small">${esc(s.say)}</div>`
  }</div>`);
}

function useHtml(r) {
  return page(r, SLIDE.w, SLIDE.h, '  h1 { font-size: 96px; line-height: 1.1; }', `  <div class="top"><div class="kicker caps">What to do with it</div></div>
  <div class="mid"><h1>${esc(r.use)}</h1>${r.when ? `<div class="small">${esc(r.when)}</div>` : ''}</div>`);
}

// The pin stands alone, so it holds the whole thing as one list.
function pinHtml(r, credit) {
  const first = r.slides.find((s) => s.quote);
  return page(r, PIN.w, PIN.h, `  body { padding: 100px 96px 70px; }
  .glyph { font-size: 76px; }
  h1 { margin-top: 26px; font-size: ${bigSize(r.name, [[9, 120], [5, 150], [-1, 168]])}px; }
  .with { margin-top: 20px; font-style: italic; font-size: 46px; color: var(--soft); }
  .wide { width: 100%; height: 1px; background: var(--line); flex: none; }
  .list { margin: 46px 0; display: grid; gap: 12px; font-size: 52px; line-height: 1.12; }
  .quote { margin-top: 42px; font-size: 32px; color: var(--soft); }
  .credit { margin-top: 14px; font-size: 21px; }
  .use { margin-top: auto; margin-bottom: 34px; font-size: 40px; line-height: 1.2; text-wrap: balance; }`, `  <div class="glyph">${esc(r.glyph ?? '')}&#xFE0E;</div>
  <h1>${esc(r.name)}</h1>
  <div class="with">${esc(r.with)}</div>
  <div class="wide" style="margin-top:46px"></div>
  <div class="list">${r.slides.slice(1).map((s) => `<div>${esc(s.big)}</div>`).join('')}</div>
  <div class="wide"></div>
  ${first ? `<div class="quote">${esc(first.quote)}</div><div class="credit">${esc(credit)}</div>` : ''}
  <div class="use">${esc(r.use)}</div>`);
}

// Headless Chrome sometimes exits without a picture: try a few times.
function shootSure(options) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return shoot(options);
    } catch (error) {
      if (attempt >= 4) throw error;
    }
  }
}

function draw(id) {
  const { credit } = list();
  const all = items().filter((r) => !id || r.id === id);
  if (!all.length) throw new Error(id ? `no item "${id}" in data/resonances.json (or it is not whole)` : 'no items in data/resonances.json');
  const chrome = findChrome();
  let drawn = 0;
  for (const r of all) {
    mkdirSync(join(PICTURES, r.id), { recursive: true });
    const pages = [
      { out: '1.png', ...SLIDE, page: firstHtml(r) },
      ...r.slides.map((s, i) => ({ out: `${i + 2}.png`, ...SLIDE, page: resonanceHtml(r, s, credit) })),
      { out: 'use.png', ...SLIDE, page: useHtml(r) },
      { out: 'pin.png', ...PIN, page: pinHtml(r, credit) },
    ];
    for (const p of pages) {
      const out = join(PICTURES, r.id, p.out);
      if (existsSync(out)) continue;
      shootSure({ page: p.page, out, w: p.w, h: p.h, chrome });
      drawn += 1;
    }
  }
  console.log(`${drawn} picture(s) drawn`);
}

// A quote stands when each of its parts (between the …) is in the
// saved page, in order. The page's tags and the editor's notes in
// square brackets are taken out first; the last full stop of a quote
// may stand where the book has another mark.
function check(files) {
  if (!files.length) throw new Error('name the saved pages: node scripts/resonance-post.mjs check <file> [...]');
  const flat = (s) => s.replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1').trim();
  const text = flat(
    files
      .map((f) => readFileSync(f, 'latin1'))
      .join(' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z]+;/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
  );
  let bad = 0;
  let n = 0;
  for (const r of items()) {
    for (const s of r.slides.filter((slide) => slide.quote)) {
      n += 1;
      const parts = s.quote.replace(/[“”]/g, '').split('…').map(flat).filter(Boolean);
      let from = 0;
      let ok = true;
      parts.forEach((part, i) => {
        const wanted = i === parts.length - 1 ? part.replace(/\.$/, '') : part;
        const at = text.indexOf(wanted, from);
        if (at < 0) ok = false;
        else from = at + wanted.length;
      });
      if (!ok) {
        bad += 1;
        console.log(`NOT IN THE TEXT: ${r.id} / ${s.big}: ${s.quote}`);
      }
    }
  }
  console.log(`${n - bad} of ${n} quotes stand in the text`);
  if (bad) process.exit(1);
}

function record(id) {
  const path = join(POSTED, `resonance-${id}.json`);
  return { path, sent: existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {} };
}

const lead = (r) => `${r.name}: ${r.line}.`;
const plains = (r) => r.slides.map((s) => s.plain).join(' ');
const useLine = (r) => [r.use, r.when].filter(Boolean).join(' ');

/** What goes where for one item. */
function sendsFor(r, today) {
  const pics = pictures(r);
  const words = [lead(r), plains(r), useLine(r)];
  const at = (hour) => {
    const due = new Date(`${today}T${String(hour).padStart(2, '0')}:00:00.000Z`);
    return due.getTime() - Date.now() > 10 * 60 * 1000 ? due.toISOString() : undefined;
  };
  return [
    {
      name: 'pin',
      pictures: [pics.pin],
      channelId: CHANNEL_ID,
      text: fit(words, TEXT_MAX, [TARGETS.en.pinTail]),
      metadata: { pinterest: { boardServiceId: TARGETS.en.board, title: (r.title ?? lead(r)).slice(0, 100), url: appUrl('pin-resonance') } },
    },
    {
      name: 'instagram',
      pictures: pics.slides,
      channelId: INSTAGRAM.channelId,
      dueAt: at(HOURS.instagram),
      text: instagramWords(`${r.name}: ${r.line}`, TAGS.instagram),
      metadata: { instagram: { type: 'post', shouldShareToFeed: true } },
    },
    {
      name: 'tiktok',
      pictures: pics.slides,
      channelId: TIKTOK.channelId,
      dueAt: at(HOURS.tiktok),
      text: fit(words, TEXT_MAX_LONG, [TARGETS.en.tail, TAGS.tiktok]),
      metadata: { tiktok: { title: `${r.name}: ${r.line}`.slice(0, 90) } },
    },
  ];
}

const day = (iso) => Math.floor(Date.parse(iso) / 86_400_000);
const beganOn = (r) => Object.values(record(r.id).sent).map((s) => day(s.at)).sort((a, b) => a - b)[0];

/** The item that is today's: one begun today, else the first not begun. */
function todays(all, today) {
  const now = day(`${today}T00:00:00.000Z`);
  return all.find((r) => beganOn(r) === now) ?? all.find((r) => beganOn(r) === undefined);
}

function threads() {
  const today = new Date().toISOString().slice(0, 10);
  const r = isDay('resonance') ? todays(items(), today) : undefined;
  if (!r) {
    console.log('NO THREADS POST TODAY');
    return;
  }
  const end = `${TARGETS.en.pinTail}\n${appUrl('thread')}`;
  const room = THREADS_MAX - [...end].length - 2;
  let out = lead(r);
  for (const part of [plains(r), useLine(r)]) {
    if ([...out].length + 2 + [...part].length <= room) out = `${out}\n\n${part}`;
  }
  console.log(`DAY ${today}\n${out}\n\n${end}`);
}

const show = (r, s) => console.log(`\n[${r.id} ${s.name}] ${s.dueAt ?? 'now'}\n  ${s.pictures.join('\n  ')}\n  ${JSON.stringify(s.metadata)}\n  ${s.text}`);

async function send() {
  const dry = process.env.RESONANCE_POST_DRY;
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key && !dry) {
    console.log('no BUFFER_API_KEY: nothing is posted');
    return;
  }
  const all = items();
  const today = new Date().toISOString().slice(0, 10);
  if (dry === 'all') {
    for (const r of all) for (const s of sendsFor(r, today)) show(r, s);
    return;
  }
  if (allPaused()) {
    console.log('every post is paused (data/paused.json): nothing is sent');
    return;
  }
  if (!isDay('resonance')) {
    console.log('not a resonance day (data/rotation.json): nothing is sent');
    return;
  }
  mkdirSync(POSTED, { recursive: true });
  // One a day: an item begun today is finished today; a new one only
  // when none was begun today.
  const next = todays(all, today);
  if (!next) {
    console.log('every item in the list has gone out: add one to data/resonances.json');
    return;
  }
  const { path, sent } = record(next.id);
  const sends = sendsFor(next, today).filter((s) => !sent[s.name]);
  const pics = pictures(next);
  if (![...pics.slides, pics.pin].every((p) => existsSync(join(ROOT, p)))) {
    console.log(`${next.id}: a picture is missing (run "draw" first), skipped`);
    return;
  }
  if (dry) {
    for (const s of sends) show(next, s);
    return;
  }
  for (const s of sends) {
    const imageUrls = s.pictures.map((p) => `${SITE}/${p}`);
    let allPublic = true;
    for (const url of imageUrls) allPublic = allPublic && (await isPublic(url));
    if (!allPublic) {
      console.log(`${next.id} ${s.name}: a picture is not public yet, left for the next run`);
      continue;
    }
    try {
      const post = await createPost(key, { channelId: s.channelId, text: s.text, imageUrls, metadata: s.metadata, dueAt: s.dueAt });
      sent[s.name] = { id: post.id, at: new Date().toISOString(), ...(s.dueAt ? { dueAt: s.dueAt } : {}) };
      // Written after every success, so a later failure never loses it.
      writeFileSync(path, `${JSON.stringify(sent, null, 2)}\n`);
      console.log(`${next.id} ${s.name}: sent (${post.status ?? 'accepted'})`);
    } catch (error) {
      console.log(`${next.id} ${s.name}: Buffer refused: ${error.message}`);
    }
  }
}

const [, , command, ...rest] = process.argv;
try {
  if (command === 'draw') draw(rest[0]);
  else if (command === 'check') check(rest);
  else if (command === 'threads') threads();
  else if (command === 'send') await send();
  else console.log('node scripts/resonance-post.mjs draw [id] | check <saved page> [...] | threads | send');
} catch (error) {
  // In the nightly job a failure here must not stop the pages.
  console.error(error.message);
  if (command === 'draw' || command === 'check') process.exit(1);
}
