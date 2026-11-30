// SEND THE DAY'S PICTURES TO PINTEREST, TIKTOK AND INSTAGRAM, ONCE EACH.
//
// For today's act (data/acts/<date>.json, see build-pins.mjs), each
// language's picture in pins/ is handed to Buffer (the posting tool
// Arcana's Pinterest account is connected to), which publishes it at
// once to that language's board. The words under the pin are the
// act and its Why (the piece of magic it teaches), then what the Wizard
// said of that day's sky. A tap on the pin opens
// /get/, which sends an iPhone to the App Store and an Android phone
// to Google Play. The English picture also goes to Arcana's TikTok as a
// photo post, and, in Instagram's own shape, to Arcana's Instagram.
//
// ONCE: data/pins-posted/<date>.json records what Buffer accepted, per
// language. A language that is in the record is never sent again, so
// the job can run many times a day. A language that failed is not in
// the record and is tried again by the next run.
//
// ONLY TODAY: only the act written for today's date (UTC) is posted.
// A day with no act posts nothing.
//
// The key is the repository secret BUFFER_API_KEY. Without it the
// script says so and ends quietly: nothing here can post by accident
// from a copy of the repository.
//
//   BUFFER_API_KEY=... node scripts/post-pins.mjs
//
// Run by .github/workflows/sky.yml after the pictures are public.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actCopy, INSTAGRAM_LANG, PIN_LANGS, todaysAct } from './build-pins.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://arcana.lightly.io';
const APP_URL = `${SITE}/get/`;
const POSTED = join(ROOT, 'data', 'pins-posted');

// Arcana's Pinterest account in Buffer, and its board per language.
// Ids, not secrets: they do nothing without the key.
const CHANNEL_ID = '6b0d338c8541f09ecbf30e98';
const TARGETS = {
  en: { board: '278660364383121623', tail: 'Arcana: real magic, a little each day. For iPhone and Android.' },
  es: { board: '278660364383121681', tail: 'Arcana: magia de verdad, un poco cada día. Para iPhone y Android.' },
  sv: { board: '278660364383121683', tail: 'Arcana: riktig magi, lite varje dag. För iPhone och Android.' },
  pt: { board: '278660364383121684', tail: 'Arcana: magia de verdade, um pouco a cada dia. Para iPhone e Android.' },
};
// The longest text each place takes under a picture, with room to
// spare (Pinterest 800, TikTok and Instagram 2,200).
const TEXT_MAX = 760;
const TEXT_MAX_LONG = 1800;

// Arcana's TikTok account in Buffer. One account, so one language:
// English. It gets the same picture as a photo post, with the act and
// its why as the caption. The record's key for it is "tiktok".
const TIKTOK = {
  channelId: '6b0d415f8541f09ecbf38e92',
  lang: 'en',
  tags: '#magic #witchtok #realmagic',
};

// Arcana's Instagram account in Buffer (@arcana.realmagic, a business
// account, connected 2026-11-30 with Instagram alone, no Facebook
// Page). It gets pins/<date>-instagram.png, the English act drawn
// 1080 x 1350. A link in an Instagram caption cannot be pressed, so
// the caption only says where the app is. The record's key is
// "instagram".
const INSTAGRAM = {
  channelId: '6b0d65cd8541f09ecbf4fa92',
  tags: '#magic #realmagic #witchesofinstagram',
};

// Whole parts only, in order, while they fit: the words under a post
// are never cut in the middle of a sentence. The `endings` (where the
// app is, the tags) are always kept; the parts before them give way
// first, from the last one back.
function fit(parts, max, endings = []) {
  const end = endings.filter(Boolean).join(' ');
  const room = max - (end ? [...end].length + 1 : 0);
  let out = '';
  for (const part of parts.filter(Boolean)) {
    const next = out ? `${out} ${part}` : part;
    if ([...next].length > room) break;
    out = next;
  }
  return [out, end].filter(Boolean).join(' ');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wait until the picture answers at its public address; Buffer fetches it from there. */
async function isPublic(url, tries = 30) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (response.ok) return true;
    } catch {
      // not there yet
    }
    await sleep(20_000);
  }
  return false;
}

async function createPost(key, { channelId, text, imageUrl, metadata }) {
  const query = `mutation($input: CreatePostInput!) {
    createPost(input: $input) {
      ... on PostActionSuccess { post { id status } }
      ... on MutationError { message }
    }
  }`;
  const input = {
    text,
    channelId,
    schedulingType: 'automatic',
    mode: 'shareNow',
    assets: [{ image: { url: imageUrl } }],
    metadata,
  };
  const response = await fetch('https://api.buffer.com', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, variables: { input } }),
  });
  const body = await response.json().catch(() => ({}));
  const post = body?.data?.createPost?.post;
  if (response.ok && post?.id) return { id: post.id, status: post.status };
  const why = body?.data?.createPost?.message ?? body?.errors?.[0]?.message ?? `http ${response.status}`;
  throw new Error(why);
}

async function main() {
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key) {
    console.log('no BUFFER_API_KEY: nothing is posted');
    return;
  }
  const reading = todaysAct();
  if (!reading) {
    console.log('no act written for today: nothing is posted');
    return;
  }

  mkdirSync(POSTED, { recursive: true });
  const recordPath = join(POSTED, `${reading.date}.json`);
  const record = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, 'utf8')) : {};

  const clean = (parts) => parts.map((p) => p.replace(/\s+/g, ' ').trim());
  // Everything to send today: a pin per language, then TikTok, then
  // Instagram. `name` is the key in the day's record; `picture` is
  // the file's name in pins/ after the date.
  const sends = [];
  for (const lang of Object.keys(PIN_LANGS)) {
    const target = TARGETS[lang];
    const c = actCopy(reading, lang);
    if (!target || !c) continue;
    sends.push({
      name: lang,
      picture: lang,
      channelId: CHANNEL_ID,
      text: fit(clean([c.act, c.why, c.sky ?? '']), TEXT_MAX, [target.tail]),
      metadata: { pinterest: { boardServiceId: target.board, title: c.title ?? c.for, url: APP_URL } },
    });
  }
  const tiktokCopy = actCopy(reading, TIKTOK.lang);
  if (tiktokCopy) {
    sends.push({
      name: 'tiktok',
      picture: TIKTOK.lang,
      channelId: TIKTOK.channelId,
      text: fit(clean([tiktokCopy.act, tiktokCopy.why, tiktokCopy.sky ?? '']), TEXT_MAX_LONG, [TARGETS[TIKTOK.lang].tail, TIKTOK.tags]),
      metadata: { tiktok: { title: tiktokCopy.title ?? tiktokCopy.for } },
    });
  }

  const instagramCopy = actCopy(reading, INSTAGRAM_LANG);
  if (instagramCopy) {
    sends.push({
      name: 'instagram',
      picture: 'instagram',
      channelId: INSTAGRAM.channelId,
      text: fit(clean([instagramCopy.act, instagramCopy.why, instagramCopy.sky ?? '']), TEXT_MAX_LONG, [TARGETS[INSTAGRAM_LANG].tail, INSTAGRAM.tags]),
      metadata: { instagram: { type: 'post', shouldShareToFeed: true } },
    });
  }

  let failed = 0;
  for (const send of sends) {
    if (record[send.name]) continue;
    if (!existsSync(join(ROOT, 'pins', `${reading.date}-${send.picture}.png`))) {
      console.log(`${send.name}: no picture, skipped`);
      continue;
    }
    const imageUrl = `${SITE}/pins/${reading.date}-${send.picture}.png`;
    if (!(await isPublic(imageUrl))) {
      console.log(`${send.name}: the picture is not public yet, left for the next run`);
      failed += 1;
      continue;
    }
    try {
      const post = await createPost(key, { channelId: send.channelId, text: send.text, imageUrl, metadata: send.metadata });
      record[send.name] = { id: post.id, at: new Date().toISOString() };
      // Written after every success, so a later failure never loses it.
      writeFileSync(recordPath, `${JSON.stringify(record, null, 2)}\n`);
      console.log(`${send.name}: sent (${post.status ?? 'accepted'})`);
    } catch (error) {
      failed += 1;
      console.log(`${send.name}: Buffer refused: ${error.message}`);
    }
  }
  console.log(`${reading.date}: ${Object.keys(record).length} of ${sends.length} sent${failed ? `, ${failed} left for the next run` : ''}`);
}

main().catch((error) => {
  // A failure here must not stop the pages from publishing.
  console.error(error.message);
});
