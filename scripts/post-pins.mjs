// SEND THE DAY'S PICTURES TO PINTEREST, ONCE EACH.
//
// For the newest day in data/sky, each language's picture in pins/ is
// handed to Buffer (the posting tool Arcana's Pinterest account is
// connected to), which publishes it at once to that language's board.
// A tap on the pin opens that day's page on the site.
//
// ONCE: data/pins-posted/<date>.json records what Buffer accepted, per
// language. A language that is in the record is never sent again, so
// the job can run many times a day. A language that failed is not in
// the record and is tried again by the next run.
//
// ONLY TODAY: a day that is not today's (UTC) is never posted, so a
// late or repeated run cannot publish yesterday's line.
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
import { newestReading, PIN_LANGS } from './build-pins.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://arcana.lightly.io';
const POSTED = join(ROOT, 'data', 'pins-posted');

// Arcana's Pinterest account in Buffer, and its board per language.
// Ids, not secrets: they do nothing without the key.
const CHANNEL_ID = '6b0d338c8541f09ecbf30e98';
const TARGETS = {
  en: { board: '278660364383121623', path: 'sky', tail: 'Arcana: real magic, a little each day. On the App Store.' },
  es: { board: '278660364383121681', path: 'es/cielo', tail: 'Arcana: magia de verdad, un poco cada día. En el App Store.' },
  sv: { board: '278660364383121683', path: 'sv/himlen', tail: 'Arcana: riktig magi, lite varje dag. I App Store.' },
  pt: { board: '278660364383121684', path: 'pt/ceu', tail: 'Arcana: magia de verdade, um pouco a cada dia. Na App Store.' },
};
const TEXT_MAX = 480;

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

async function createPin(key, { text, title, link, board, imageUrl }) {
  const query = `mutation($input: CreatePostInput!) {
    createPost(input: $input) {
      ... on PostActionSuccess { post { id status } }
      ... on MutationError { message }
    }
  }`;
  const input = {
    text,
    channelId: CHANNEL_ID,
    schedulingType: 'automatic',
    mode: 'shareNow',
    assets: [{ image: { url: imageUrl } }],
    metadata: { pinterest: { boardServiceId: board, title, url: link } },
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
  const reading = newestReading();
  if (!reading) throw new Error('no readings in data/sky');
  const today = new Date().toISOString().slice(0, 10);
  if (reading.date !== today) {
    console.log(`newest day is ${reading.date}, today is ${today}: nothing is posted`);
    return;
  }

  mkdirSync(POSTED, { recursive: true });
  const recordPath = join(POSTED, `${reading.date}.json`);
  const record = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, 'utf8')) : {};

  let failed = 0;
  for (const lang of Object.keys(PIN_LANGS)) {
    const target = TARGETS[lang];
    const c = reading.copy?.[lang];
    if (!target || !c?.headline || !c?.moon || !c?.meaning) continue;
    if (record[lang]) continue;
    if (!existsSync(join(ROOT, 'pins', `${reading.date}-${lang}.png`))) {
      console.log(`${lang}: no picture, skipped`);
      continue;
    }
    const imageUrl = `${SITE}/pins/${reading.date}-${lang}.png`;
    if (!(await isPublic(imageUrl))) {
      console.log(`${lang}: the picture is not public yet, left for the next run`);
      failed += 1;
      continue;
    }
    try {
      const post = await createPin(key, {
        text: `${c.moon} ${c.meaning} ${target.tail}`.replace(/\s+/g, ' ').slice(0, TEXT_MAX),
        title: c.headline,
        link: `${SITE}/${target.path}/${reading.date}/`,
        board: target.board,
        imageUrl,
      });
      record[lang] = { id: post.id, at: new Date().toISOString() };
      // Written after every success, so a later failure never loses it.
      writeFileSync(recordPath, `${JSON.stringify(record, null, 2)}\n`);
      console.log(`${lang}: sent (${post.status ?? 'accepted'})`);
    } catch (error) {
      failed += 1;
      console.log(`${lang}: Buffer refused: ${error.message}`);
    }
  }
  console.log(`${reading.date}: ${Object.keys(record).length} of ${Object.keys(TARGETS).length} sent${failed ? `, ${failed} left for the next run` : ''}`);
}

main().catch((error) => {
  // A failure here must not stop the pages from publishing.
  console.error(error.message);
});
