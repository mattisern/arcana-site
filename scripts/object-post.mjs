// THE POST THAT SHOWS A REAL OBJECT FROM THE HISTORY OF MAGIC.
//
// Mattis, 2026-12-04: "I think we can also sprinkle posts, once in a
// while, with a "real" magical artifact such as John Dees mirror for
// talking with angels, or pictures of REAL grimoires". The rule is
// docs/posts.md rule 18 in the app's repository; change it there
// first, then here.
//
// WHAT THE RULE SAYS, AND WHERE THIS FILE HOLDS IT:
//   - At most one a week, from a list chosen by hand. The list is
//     data/objects.json, in the order the objects go out. `send` takes
//     the first one that has not gone out and holds it until seven
//     days after the last one.
//   - Only a picture a business may use, and every fact read at the
//     place that keeps the object. Both are written down per object in
//     the list (`picture`, `read`); nothing here adds a word to a line.
//   - The object is shown as history. The lines are in the list.
//
// THREE PICTURES PER OBJECT, in objects/<id>/:
//   1.png    1080 x 1350, to swipe: the object under its first line.
//   2.png    1080 x 1350: the second line, which starts at the reader.
//   pin.png  1000 x 1500, stands alone: the object and its first line.
// The slideshow ends with slides/app-plain-en.png, Mattis's sentence
// about what Arcana is (drawn by release-post.mjs). Each picture of
// the object carries `credit`: its name, where it is kept and whose
// picture it is.
//
//   node scripts/object-post.mjs draw [id]
//       draws the pictures that are not there yet, for one object or
//       all. LOOK at each one before committing it. The nightly job
//       never draws these.
//   BUFFER_API_KEY=... node scripts/object-post.mjs send
//       sends the object that is due: a pin on the English board at
//       once, a slideshow to Instagram and to TikTok at the hours
//       below. OBJECT_POST_DRY=1 says what would go and sends nothing;
//       OBJECT_POST_DRY=all does so for every object in the list.
//
// ONCE: data/pins-posted/object-<id>.json records what Buffer accepted,
// per place. English only, as the post that shows the app.
//
// `send` is run by .github/workflows/sky.yml on every run, after the
// day's own posts.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_NAME, esc, FACES, findChrome, MARK, PIN_LANGS, shoot, sizeFor } from './build-pins.mjs';
import { isDay } from './rotation.mjs';
import { appUrl, CHANNEL_ID, createPost, fit, INSTAGRAM, instagramWords, isPublic, SITE, TARGETS, TIKTOK } from './post-pins.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIST = join(ROOT, 'data', 'objects.json');
const PICTURES = join(ROOT, 'objects');
const PHOTOS = join(PICTURES, 'src');
const POSTED = join(ROOT, 'data', 'pins-posted');
const LAST = 'slides/app-plain-en.png';
// UTC hours, clear of the day's own posts (00, 15, 17, 20 and 23) and
// of the post that shows the app (18 and 21). One whose hour has
// passed goes out at once.
const HOURS = { instagram: 19, tiktok: 22 };
const DAYS_BETWEEN = 7;
// The tags of the old-books posts: the people who look for grimoires.
const TAGS = {
  tiktok: '#witchtok #occult #grimoire #magic #realmagic',
  instagram: '#witchesofinstagram #occult #grimoire #magic #realmagic',
};
// Pinterest takes 500 through Buffer; see post-pins.mjs.
const TEXT_MAX = 480;
const TEXT_MAX_LONG = 1800;

// `art` is the tallest a photograph that fills the width may be;
// `card` is how tall one stands when it is narrower than the picture.
const SHAPES = {
  slide: { w: 1080, h: 1350, art: 980, card: 800, side: 88, sizes: [[70, 54], [50, 60], [0, 68]], name: APP_NAME },
  pin: { w: 1000, h: 1500, art: 1040, card: 930, side: 80, sizes: [[70, 58], [50, 64], [0, 72]], name: PIN_LANGS.en.name },
};

function objects() {
  if (!existsSync(LIST)) return [];
  return (JSON.parse(readFileSync(LIST, 'utf8')).objects ?? []).filter(
    (o) => o.id && o.line && o.second && o.credit && o.photo && o.w && o.h && o.picture?.licence && Array.isArray(o.read) && o.read.length
  );
}

const pictures = (o) => ({ slides: [`objects/${o.id}/1.png`, `objects/${o.id}/2.png`, LAST], pin: `objects/${o.id}/pin.png` });

// The object under its first line. A photograph at least as wide as
// the picture fills the top and fades into the page; a taller one
// stands as a card under the mark, whole. A photograph that fills the
// top carries no mark: it would sit on the object.
function photoHtml({ o, shape }) {
  const d = SHAPES[shape];
  const [x0, y0, x1, y1] = o.crop ?? [0, 0, 1, 1];
  const aspect = ((x1 - x0) * o.w) / ((y1 - y0) * o.h);
  const bleed = aspect >= d.w / d.art;
  const artW = bleed ? d.w : Math.round(d.card * aspect);
  const artH = bleed ? Math.round(d.w / aspect) : d.card;
  const scale = artW / ((x1 - x0) * o.w);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: ${d.w}px; height: ${d.h}px; }
  body { display: flex; flex-direction: column; align-items: center; text-align: center; }
  .top { padding: 52px 0 26px; display: grid; justify-items: center; }
  .art { position: relative; flex: none; width: ${artW}px; height: ${artH}px; overflow: hidden; ${bleed ? '' : 'border-radius: 26px; border: 1px solid #2B2723;'} }
  .art img { position: absolute; left: ${-Math.round(x0 * o.w * scale)}px; top: ${-Math.round(y0 * o.h * scale)}px; width: ${Math.round(o.w * scale)}px; height: ${Math.round(o.h * scale)}px; }
  ${bleed ? `.art::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 110px; z-index: 1; background: linear-gradient(0deg, rgba(11,10,9,1), rgba(11,10,9,0)); }` : ''}
  .text { flex: 1; display: grid; align-content: center; padding: 0 ${d.side}px; }
  h1 { font-weight: 400; font-size: ${sizeFor(o.line, d.sizes)}px; line-height: 1.13; letter-spacing: 0.005em; text-wrap: balance; }
  .foot { flex: none; display: grid; justify-items: center; gap: 18px; width: 100%; padding: 0 ${d.side}px ${shape === 'pin' ? 60 : 50}px; }
  .credit { font-size: 15px; letter-spacing: 0.18em; text-indent: 0.18em; line-height: 1.5; color: #8A857E; text-wrap: balance; }
  .wordmark { font-size: ${d.name.length > 8 ? 30 : 34}px; letter-spacing: 0.32em; text-indent: 0.32em; font-variant-caps: all-small-caps; color: #A5A099; }
</style>
</head>
<body>
  ${bleed ? '' : `<div class="top">${MARK(54)}</div>`}
  <div class="art"><img src="${pathToFileURL(join(PHOTOS, o.photo)).href}" alt=""></div>
  <div class="text"><h1>${esc(o.line)}</h1></div>
  <div class="foot">
    <div class="credit caps">${esc(o.credit)}</div>
    <div class="wordmark">${esc(d.name)}</div>
  </div>
</body>
</html>
`;
}

// The second picture: the object's name, then the sentences that start
// at the reader.
function secondHtml(o) {
  const d = SHAPES.slide;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: ${d.w}px; height: ${d.h}px; }
  body { display: grid; grid-template-rows: auto 1fr auto; justify-items: center; padding: 110px 104px 84px; text-align: center; }
  .top { display: grid; justify-items: center; }
  .kicker { margin-top: 52px; font-size: 24px; letter-spacing: 0.32em; text-indent: 0.32em; color: #D8B778; }
  h1 { align-self: center; padding-bottom: 30px; font-weight: 400; font-size: ${sizeFor(o.second, [[150, 50], [110, 56], [0, 62]])}px; line-height: 1.2; letter-spacing: 0.005em; text-wrap: pretty; }
  .foot { display: grid; justify-items: center; gap: 28px; width: 100%; }
  .rule { width: 100%; height: 1px; background: #211E1B; }
  .wordmark { font-size: 32px; letter-spacing: 0.32em; text-indent: 0.32em; font-variant-caps: all-small-caps; color: #A5A099; }
</style>
</head>
<body>
  <div class="top">${MARK(76)}<div class="kicker caps">${esc(o.name)}</div></div>
  <h1>${esc(o.second)}</h1>
  <div class="foot">
    <div class="rule"></div>
    <div class="wordmark">${esc(APP_NAME)}</div>
  </div>
</body>
</html>
`;
}

function draw(id) {
  const all = objects().filter((o) => !id || o.id === id);
  if (!all.length) throw new Error(id ? `no object "${id}" in data/objects.json (or it lacks a line, a credit, a licence or what was read)` : 'no objects in data/objects.json');
  const chrome = findChrome();
  let drawn = 0;
  for (const o of all) {
    if (!existsSync(join(PHOTOS, o.photo))) throw new Error(`no such photograph: objects/src/${o.photo}`);
    mkdirSync(join(PICTURES, o.id), { recursive: true });
    const pages = [
      { out: join(PICTURES, o.id, '1.png'), shape: 'slide', page: photoHtml({ o, shape: 'slide' }) },
      { out: join(PICTURES, o.id, '2.png'), shape: 'slide', page: secondHtml(o) },
      { out: join(PICTURES, o.id, 'pin.png'), shape: 'pin', page: photoHtml({ o, shape: 'pin' }) },
    ];
    for (const { out, shape, page } of pages) {
      if (existsSync(out)) continue;
      shoot({ page, out, w: SHAPES[shape].w, h: SHAPES[shape].h, chrome });
      drawn += 1;
    }
  }
  console.log(`${drawn} picture(s) drawn`);
}

function record(id) {
  const path = join(POSTED, `object-${id}.json`);
  return { path, sent: existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {} };
}

/** What goes where for one object. */
function sendsFor(o, today) {
  const pics = pictures(o);
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const words = [clean(o.line), clean(o.second), clean(o.under)];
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
      metadata: { pinterest: { boardServiceId: TARGETS.en.board, title: clean(o.title ?? o.line).slice(0, 100), url: appUrl('pin-object') } },
    },
    {
      name: 'instagram',
      pictures: pics.slides,
      channelId: INSTAGRAM.channelId,
      dueAt: at(HOURS.instagram),
      text: instagramWords(words[0], TAGS.instagram),
      metadata: { instagram: { type: 'post', shouldShareToFeed: true } },
    },
    {
      name: 'tiktok',
      pictures: pics.slides,
      channelId: TIKTOK.channelId,
      dueAt: at(HOURS.tiktok),
      text: fit(words, TEXT_MAX_LONG, [TARGETS.en.tail, TAGS.tiktok]),
      metadata: { tiktok: { title: clean(o.title ?? o.line).slice(0, 90) } },
    },
  ];
}

const show = (o, s) => console.log(`\n[${o.id} ${s.name}] ${s.dueAt ?? 'now'}\n  ${s.pictures.join('\n  ')}\n  ${JSON.stringify(s.metadata)}\n  ${s.text}`);

async function send() {
  const dry = process.env.OBJECT_POST_DRY;
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key && !dry) {
    console.log('no BUFFER_API_KEY: nothing is posted');
    return;
  }
  const all = objects();
  const today = new Date().toISOString().slice(0, 10);
  if (dry === 'all') {
    for (const o of all) for (const s of sendsFor(o, today)) show(o, s);
    return;
  }
  // ONE KIND A DAY (data/rotation.json): an object goes out on the
  // object's day only.
  if (!isDay('object')) {
    console.log('not an object day (data/rotation.json): nothing is sent');
    return;
  }
  mkdirSync(POSTED, { recursive: true });
  // The first object, in the list's order, with a place still to go.
  const next = all.find((o) => sendsFor(o, today).some((s) => !record(o.id).sent[s.name]));
  if (!next) {
    console.log('every object in the list has gone out: add one to data/objects.json');
    return;
  }
  const { path, sent } = record(next.id);
  const sends = sendsFor(next, today).filter((s) => !sent[s.name]);
  // One a week, by the calendar: an object begun today is finished
  // today, a new one waits until seven days after the last one began.
  if (!Object.keys(sent).length) {
    const day = (iso) => Math.floor(Date.parse(iso) / 86_400_000);
    const last = all
      .flatMap((o) => Object.values(record(o.id).sent).map((s) => day(s.at)))
      .sort((a, b) => b - a)[0];
    if (last !== undefined && day(`${today}T00:00:00.000Z`) - last < DAYS_BETWEEN) {
      console.log(`${next.id}: held, the last object went out less than ${DAYS_BETWEEN} days ago`);
      return;
    }
  }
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

// The object as words for Threads, on the object's day: the one that
// went out today, else the next in the list. Sends nothing.
function threads() {
  const today = new Date().toISOString().slice(0, 10);
  const began = (o) => Object.values(record(o.id).sent).map((s) => s.at.slice(0, 10)).sort()[0];
  const all = objects();
  const o = isDay('object') ? all.find((x) => began(x) === today) ?? all.find((x) => !began(x)) : undefined;
  if (!o) {
    console.log('NO THREADS POST TODAY');
    return;
  }
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const end = `${TARGETS.en.pinTail}\n${appUrl('thread')}`;
  const room = 500 - [...end].length - 2;
  let out = clean(o.line);
  // Not `under`: it credits the photograph, and Threads shows none.
  for (const part of [clean(o.second)].filter(Boolean)) {
    if ([...out].length + 2 + [...part].length <= room) out = `${out}\n\n${part}`;
  }
  console.log(`DAY ${today}\n${out}\n\n${end}`);
}

const [, , command, ...rest] = process.argv;
try {
  if (command === 'draw') draw(rest[0]);
  else if (command === 'send') await send();
  else if (command === 'threads') threads();
  else console.log('node scripts/object-post.mjs draw [id] | send | threads');
} catch (error) {
  // In the nightly job a failure here must not stop the pages.
  console.error(error.message);
  if (command === 'draw') process.exit(1);
}
