// THE POST THAT SHOWS THE APP, WHEN A RELEASE CHANGES SOMETHING A
// PERSON CAN SEE.
//
// Mattis, 2026-12-03: "there should also be posts including
// screneshots when new versions are in app store / google play, no?"
// Until then no post had shown the app at all: every picture was a
// painting with words. The rule is docs/posts.md rule 17 in the app's
// repository; change it there first, then here.
//
// WHAT THE RULE SAYS, AND WHERE THIS FILE HOLDS IT:
//   - Not every version, and at most one of these posts a week. A
//     release gets a post only when someone writes its file in
//     data/releases/ (below), and `send` refuses a second one inside
//     seven days.
//   - Written for a stranger, not as news: no version number, no
//     "update", no "new version". The lines are in the release's file;
//     nothing here adds a word about versions.
//   - Only once the version is live. `send` asks Apple's public lookup
//     and holds the post while the App Store shows an older version.
//     Google Play has no such lookup: whoever writes the file reads the
//     state table in the app's docs/shipping.md first.
//   - The screens are the store's own pictures (the app repository's
//     store/screenshots/), never a screen of something not released.
//
// A RELEASE'S FILE, data/releases/<id>.json:
//   { "id": "1.4.0", "version": "1.4.0",
//     "title": "what Pinterest and TikTok show as the title",
//     "screens": [ { "name": "home", "store": "2-today.png",
//                    "line": "the one line over this screen",
//                    "from": 0, "to": 0.47 } ] }
// `from` and `to` say which part of the screen is shown, as parts of
// its height: a whole phone screen in a picture this size is too small
// to read. The first screen's line is the first picture's line
// (posts.md rule 3: a plain statement); the others start at the reader
// (rule 4).
//
//   node scripts/release-post.mjs draw <id> <folder with the store's pictures>
//       draws releases/<id>/<n>-<name>.png (1080 x 1350, to swipe),
//       releases/<id>/pin.png (1000 x 1500) and the last picture,
//       slides/app-plain-en.png. A picture that exists is left alone.
//   node scripts/release-post.mjs last
//       draws only the last picture, when it is missing. The nightly
//       job runs this: the picture is deleted on the night the stores
//       take the app's new name (scripts/store-name.mjs), and the
//       posts that end with it wait until it is there again.
//   BUFFER_API_KEY=... node scripts/release-post.mjs send
//       sends every release that has pictures and has not gone out:
//       a pin on the English board at once, a slideshow to Instagram
//       and to TikTok at the hours below. RELEASE_POST_DRY=1 says what
//       would go and sends nothing.
//
// ONCE: data/pins-posted/release-<id>.json records what Buffer
// accepted, per place, as the day's record does. English only: TikTok
// and Instagram are one account each, and the first of these posts
// should show whether anyone looks before four languages are drawn.
//
// `send` is run by .github/workflows/sky.yml on every run, after the
// day's own posts.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_NAME, esc, FACES, findChrome, MARK, PIN_LANGS, shoot, sizeFor, STILL_LISTED, WHAT_ARCANA_IS } from './build-pins.mjs';
import {
  appUrl,
  CHANNEL_ID,
  createPost,
  fit,
  INSTAGRAM,
  instagramWords,
  isPublic,
  SITE,
  TARGETS,
  TIKTOK,
} from './post-pins.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RELEASES = join(ROOT, 'data', 'releases');
const PICTURES = join(ROOT, 'releases');
const POSTED = join(ROOT, 'data', 'pins-posted');
const LAST = 'slides/app-plain-en.png';
// UTC hours, clear of the day's own posts (00, 15, 17, 20 and 23). One
// whose hour has passed goes out at once.
const HOURS = { instagram: 18, tiktok: 21 };
const WEEK = 7 * 86_400_000;
// Pinterest takes 500 through Buffer; see post-pins.mjs.
const TEXT_MAX = 480;
const TEXT_MAX_LONG = 1800;

const SHAPES = {
  slide: { w: 1080, h: 1350, pad: '84px 96px 70px', mark: 64, card: 780, sizes: [[60, 54], [44, 60], [0, 68]], name: APP_NAME },
  pin: { w: 1000, h: 1500, pad: '104px 84px 84px', mark: 72, card: 760, sizes: [[60, 56], [44, 62], [0, 70]], name: PIN_LANGS.en.name },
};

function releases() {
  if (!existsSync(RELEASES)) return [];
  return readdirSync(RELEASES)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(RELEASES, f), 'utf8')))
    .filter((r) => r.id && Array.isArray(r.screens) && r.screens.length && r.screens.every((s) => s.name && s.line));
}

/** Where a release's pictures live on the site, in the order shown. */
function pictures(release) {
  return {
    slides: [...release.screens.map((s, i) => `releases/${release.id}/${i + 1}-${s.name}.png`), LAST],
    pin: `releases/${release.id}/pin.png`,
  };
}

/** A PNG's width and height, from its first chunk. */
function pngSize(file) {
  const b = readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

// One screen under one line: the mark, the line, the part of the screen
// that the line is about, the name. The screen is cut where `from` and
// `to` say and fades into the page at a cut edge, so it never looks
// like the app ends there.
function screenHtml({ line, file, from = 0, to = 1, shape }) {
  const d = SHAPES[shape];
  const size = pngSize(file);
  const lines = Math.ceil([...line].length / 30);
  // What is left for the screen once the mark, the line and the name
  // have their room: the card is as wide as that allows, never wider
  // than `card`.
  const room = d.h - (shape === 'pin' ? 560 : 470) - (lines > 2 ? 70 : 0);
  const part = (to - from) * (size.h / size.w);
  const cw = Math.round(Math.min(d.card, room / part));
  const ch = Math.round(cw * part);
  const full = Math.round(cw * (size.h / size.w));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: ${d.w}px; height: ${d.h}px; }
  body { display: grid; grid-template-rows: auto auto 1fr auto; justify-items: center; padding: ${d.pad}; text-align: center; }
  h1 { margin-top: 34px; font-weight: 400; font-size: ${sizeFor(line, d.sizes)}px; line-height: 1.14; letter-spacing: 0.005em; text-wrap: balance; }
  .card { align-self: center; position: relative; width: ${cw}px; height: ${ch}px; border-radius: 36px; overflow: hidden; border: 1px solid #2B2723; }
  .card img { position: absolute; left: 0; top: ${-Math.round(from * full)}px; width: ${cw}px; height: ${full}px; }
  .fade { position: absolute; left: 0; right: 0; height: 96px; }
  .fade.top { top: 0; background: linear-gradient(180deg, rgba(11,10,9,1), rgba(11,10,9,0)); }
  .fade.bottom { bottom: 0; background: linear-gradient(0deg, rgba(11,10,9,1), rgba(11,10,9,0)); }
  .foot { display: grid; justify-items: center; gap: 26px; width: 100%; }
  .rule { width: 100%; height: 1px; background: #211E1B; }
  .wordmark { font-size: ${d.name.length > 8 ? 32 : 36}px; letter-spacing: 0.32em; text-indent: 0.32em; font-variant-caps: all-small-caps; color: #A5A099; }
</style>
</head>
<body>
  ${MARK(d.mark)}
  <h1>${esc(line)}</h1>
  <div class="card">
    <img src="${pathToFileURL(file).href}" alt="">
    ${from > 0 ? '<div class="fade top"></div>' : ''}
    ${to < 1 ? '<div class="fade bottom"></div>' : ''}
  </div>
  <div class="foot">
    <div class="rule"></div>
    <div class="wordmark">${esc(d.name)}</div>
  </div>
</body>
</html>
`;
}

// The last picture: his sentence alone (posts.md rule 5). The day's
// last pictures carry a second line that points back at an act or at
// the library; after screens of the app there is nothing to add.
function lastHtml() {
  const d = SHAPES.slide;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${FACES()}
  html, body { width: ${d.w}px; height: ${d.h}px; }
  body { display: grid; grid-template-rows: auto 1fr auto; justify-items: center; padding: 110px 104px 84px; text-align: center; }
  .middle { align-self: center; display: grid; justify-items: center; padding-bottom: 30px; }
  h1 { font-weight: 400; font-size: 60px; line-height: 1.14; letter-spacing: 0.005em; text-wrap: balance; }
  .small { margin-top: 52px; font-size: 38px; line-height: 1.42; color: #A5A099; text-wrap: pretty; }
  .foot { display: grid; justify-items: center; gap: 28px; width: 100%; }
  .rule { width: 100%; height: 1px; background: #211E1B; }
  .wordmark { font-size: 32px; letter-spacing: 0.32em; text-indent: 0.32em; font-variant-caps: all-small-caps; color: #A5A099; }
</style>
</head>
<body>
  ${MARK(76)}
  <div class="middle">
    <h1>${esc(WHAT_ARCANA_IS)}</h1>
    ${STILL_LISTED ? `<div class="small">${esc(STILL_LISTED)}</div>` : ''}
  </div>
  <div class="foot">
    <div class="rule"></div>
    <div class="wordmark">${esc(APP_NAME)}</div>
  </div>
</body>
</html>
`;
}

function draw(id, storeDir) {
  const release = releases().find((r) => r.id === id);
  if (!release) throw new Error(`no release file data/releases/${id}.json (or it has no screens with a name and a line)`);
  if (!storeDir || !existsSync(storeDir)) throw new Error("give the folder with the store's pictures (the app repository's store/screenshots)");
  const chrome = findChrome();
  const dir = join(PICTURES, id);
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(ROOT, 'slides'), { recursive: true });
  const pages = release.screens.map((s, i) => {
    const file = join(storeDir, s.store);
    if (!existsSync(file)) throw new Error(`no such store picture: ${file}`);
    return { out: join(dir, `${i + 1}-${s.name}.png`), shape: 'slide', page: screenHtml({ line: s.line, file, from: s.from, to: s.to, shape: 'slide' }) };
  });
  // The pin stands alone: the first screen and its line.
  const first = release.screens[0];
  pages.push({
    out: join(dir, 'pin.png'),
    shape: 'pin',
    page: screenHtml({ line: first.line, file: join(storeDir, first.store), from: first.from, to: first.to, shape: 'pin' }),
  });
  pages.push({ out: join(ROOT, LAST), shape: 'slide', page: lastHtml() });
  let drawn = 0;
  for (const { out, shape, page } of pages) {
    if (existsSync(out)) continue;
    shoot({ page, out, w: SHAPES[shape].w, h: SHAPES[shape].h, chrome });
    drawn += 1;
  }
  console.log(`${id}: ${drawn} picture(s) drawn`);
}

const parts = (v) => String(v).split('.').map((n) => Number(n) || 0);
/** True when version `a` is `b` or later. */
function atLeast(a, b) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return true;
}

/** The version the App Store shows today, or undefined when Apple did not answer. */
async function liveVersion() {
  try {
    const response = await fetch('https://itunes.apple.com/lookup?bundleId=io.lightly.arcana&country=us');
    return (await response.json())?.results?.[0]?.version;
  } catch {
    return undefined;
  }
}

function record(id) {
  const path = join(POSTED, `release-${id}.json`);
  return { path, sent: existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {} };
}

async function send() {
  const dry = process.env.RELEASE_POST_DRY === '1';
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key && !dry) {
    console.log('no BUFFER_API_KEY: nothing is posted');
    return;
  }
  const all = releases();
  if (!all.length) {
    console.log('no release post is waiting');
    return;
  }
  mkdirSync(POSTED, { recursive: true });
  const live = await liveVersion();
  for (const release of all) {
    const { path, sent } = record(release.id);
    const pics = pictures(release);
    const lines = release.screens.map((s) => s.line.replace(/\s+/g, ' ').trim());
    const today = new Date().toISOString().slice(0, 10);
    const at = (hour) => {
      const due = new Date(`${today}T${String(hour).padStart(2, '0')}:00:00.000Z`);
      return due.getTime() - Date.now() > 10 * 60 * 1000 ? due.toISOString() : undefined;
    };
    const sends = [
      {
        name: 'pin',
        pictures: [pics.pin],
        channelId: CHANNEL_ID,
        text: fit(lines, TEXT_MAX, [TARGETS.en.pinTail]),
        metadata: { pinterest: { boardServiceId: TARGETS.en.board, title: String(release.title ?? lines[0]).slice(0, 100), url: appUrl('pin-app') } },
      },
      {
        name: 'instagram',
        pictures: pics.slides,
        channelId: INSTAGRAM.channelId,
        dueAt: at(HOURS.instagram),
        text: instagramWords(lines[0], INSTAGRAM.tags),
        metadata: { instagram: { type: 'post', shouldShareToFeed: true } },
      },
      {
        name: 'tiktok',
        pictures: pics.slides,
        channelId: TIKTOK.channelId,
        dueAt: at(HOURS.tiktok),
        text: fit(lines, TEXT_MAX_LONG, [TARGETS.en.tail, TIKTOK.tags]),
        metadata: { tiktok: { title: String(release.title ?? lines[0]).slice(0, 90) } },
      },
    ].filter((s) => !sent[s.name]);
    if (!sends.length) continue;

    // The three holds, in the order a person would ask them.
    if (release.version && !(live && atLeast(live, release.version))) {
      console.log(`${release.id}: held, the App Store shows ${live ?? 'nothing (no answer from Apple)'}, not ${release.version} yet`);
      continue;
    }
    const other = all
      .filter((r) => r.id !== release.id)
      .flatMap((r) => Object.values(record(r.id).sent).map((s) => Date.parse(s.at)))
      .filter((t) => Date.now() - t < WEEK);
    if (other.length) {
      console.log(`${release.id}: held, another post that shows the app went out less than a week ago`);
      continue;
    }
    if (![...pics.slides, pics.pin].every((p) => existsSync(join(ROOT, p)))) {
      console.log(`${release.id}: a picture is missing (run "draw" first), skipped`);
      continue;
    }
    if (dry) {
      for (const s of sends) console.log(`\n[${release.id} ${s.name}] ${s.dueAt ?? 'now'}\n  ${s.pictures.join('\n  ')}\n  ${JSON.stringify(s.metadata)}\n  ${s.text}`);
      continue;
    }
    for (const s of sends) {
      const imageUrls = s.pictures.map((p) => `${SITE}/${p}`);
      let allPublic = true;
      for (const url of imageUrls) allPublic = allPublic && (await isPublic(url));
      if (!allPublic) {
        console.log(`${release.id} ${s.name}: a picture is not public yet, left for the next run`);
        continue;
      }
      try {
        const post = await createPost(key, { channelId: s.channelId, text: s.text, imageUrls, metadata: s.metadata, dueAt: s.dueAt });
        sent[s.name] = { id: post.id, at: new Date().toISOString(), ...(s.dueAt ? { dueAt: s.dueAt } : {}) };
        // Written after every success, so a later failure never loses it.
        writeFileSync(path, `${JSON.stringify(sent, null, 2)}\n`);
        console.log(`${release.id} ${s.name}: sent (${post.status ?? 'accepted'})`);
      } catch (error) {
        console.log(`${release.id} ${s.name}: Buffer refused: ${error.message}`);
      }
    }
  }
}

function drawLast() {
  const out = join(ROOT, LAST);
  if (existsSync(out)) return console.log('the last picture is there');
  mkdirSync(join(ROOT, 'slides'), { recursive: true });
  shoot({ page: lastHtml(), out, w: SHAPES.slide.w, h: SHAPES.slide.h, chrome: findChrome() });
  console.log('the last picture was drawn');
}

const [, , command, ...rest] = process.argv;
try {
  if (command === 'draw') draw(rest[0], rest[1]);
  else if (command === 'last') drawLast();
  else if (command === 'send') await send();
  else console.log('node scripts/release-post.mjs draw <id> <store pictures folder> | last | send');
} catch (error) {
  // In the nightly job a failure here must not stop the pages.
  console.error(error.message);
  if (command === 'draw') process.exit(1);
}
