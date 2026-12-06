// THE DAY'S NEW PIECE FROM THE OLD BOOKS, SO THE LIST GROWS BY ITSELF.
//
// data/lore.json began as eighteen pieces written by hand, which would
// have come round again after eighteen days (Mattis, 2026-11-30: "cant
// you automate 'the list has to grow before then' with some script").
// The relay's `GET /lore` makes one new piece a day: it reads a chapter
// of Agrippa's book from Wikisource, a model picks a passage and writes
// the lines round it, and the relay's code checks that the quote stands
// in the chapter letter for letter before it gives anything out. This
// script fetches the piece and adds it to the list; build-pins.mjs and
// post-pins.mjs then draw and post it as the day's piece.
//
// A piece is added once, by its id. Nothing already in the list is ever
// changed. On a day with no new piece (the relay found nothing fit to
// post, or could not be reached) the list is left alone and the day's
// post is one of the earlier pieces, in turn.
//
// Nobody reads a piece before it is posted. The rule that keeps it
// honest is in the relay, in code: a quote that is not in the chapter
// is not a piece (lib/dailyLore.ts in the app's repository).
//
//   node scripts/fetch-lore.mjs
//
// Never fails the job.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isDay } from './rotation.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LORE = join(ROOT, 'data', 'lore.json');
const RELAY = process.env.ARCANA_RELAY ?? 'https://arcana-relay.lightly-arcana.workers.dev';

const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

async function main() {
  if (!isDay('books')) {
    console.log('not an old-books day (data/rotation.json): no piece is fetched');
    return;
  }
  if (!existsSync(LORE)) {
    console.log('no data/lore.json: nothing to add to');
    return;
  }
  const date = new Date().toISOString().slice(0, 10);
  const lore = JSON.parse(readFileSync(LORE, 'utf8'));
  const items = Array.isArray(lore.items) ? lore.items : [];
  if (items.some((item) => item.date === date)) {
    console.log(`${date}: today's piece is already in the list`);
    return;
  }

  const response = await fetch(`${RELAY}/lore`, { signal: AbortSignal.timeout(150_000) });
  // 204 is the relay's "no new piece today" (503 until 2026-12-01).
  if (!response.ok || response.status === 204) {
    console.log(`${date}: the relay gave no new piece (${response.status}); an earlier one is posted`);
    return;
  }
  const piece = await response.json();
  const item = {
    id: text(piece?.id),
    date,
    hook: text(piece?.hook),
    text: text(piece?.text),
    credit: text(piece?.credit),
    say: text(piece?.say),
    // Arcana's own act that follows from the passage; without it the
    // piece is not posted (docs/posts.md in the app's repository, rule 2).
    act: text(piece?.act),
    title: text(piece?.title),
    read: text(piece?.read),
    by: 'relay',
  };
  if (piece?.date !== date || !/^[a-z0-9-]{3,60}$/.test(item.id) || !item.hook || !item.text || !item.credit || !item.say || !item.act) {
    console.log(`${date}: the relay's piece is not for today or not whole; left alone`);
    return;
  }
  if (items.some((existing) => existing.id === item.id)) {
    console.log(`${date}: ${item.id} is already in the list`);
    return;
  }
  lore.items = [...items, item];
  writeFileSync(LORE, `${JSON.stringify(lore, null, 2)}\n`);
  console.log(`${date}: added ${item.id} (${lore.items.length} pieces now)`);
}

main().catch((error) => {
  // The pages must still publish.
  console.log(`no piece fetched: ${error.message}`);
});
