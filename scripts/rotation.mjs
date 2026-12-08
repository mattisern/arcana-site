// WHICH KIND OF POST GOES OUT TODAY: data/rotation.json.
//
// One kind a day, the same in every place (docs/posts.md rule 20 in
// the app's repository). Each sending script asks `isDay(kind)` before
// it sends and ends quietly on another kind's day.
//
//   node scripts/rotation.mjs          prints today's kind
//
// Without the file every kind may go out every day, as before the
// rotation: a copy of the repository that lacks it must not go silent.
//
// EVERYTHING PAUSED: while data/paused.json has an entry "all", no day
// has a kind. Every script that asks here then sends nothing, fetches
// no new piece from the old books, and prints no words for Threads.
// The post that shows the app does not ask here; it reads `allPaused`
// itself, and so does the one function that hands a post to Buffer
// (createPost in post-pins.mjs). To start again, take the entry away.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'rotation.json');
const PAUSED_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'paused.json');
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** True while data/paused.json names "all": nothing is posted anywhere. */
export const allPaused = () => existsSync(PAUSED_FILE) && Boolean(JSON.parse(readFileSync(PAUSED_FILE, 'utf8')).all);

/** Today's kind (UTC day), `null` on a skipped day, `undefined` without the file. */
export function kindOn(now = new Date()) {
  if (allPaused()) return null;
  if (!existsSync(FILE)) return undefined;
  const rotation = JSON.parse(readFileSync(FILE, 'utf8'));
  if ((rotation.skip ?? []).includes(now.toISOString().slice(0, 10))) return null;
  return rotation.week?.[DAYS[now.getUTCDay()]] ?? null;
}

export function isDay(kind, now = new Date()) {
  const today = kindOn(now);
  return today === undefined || today === kind;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(allPaused() ? 'nothing: every post is paused (data/paused.json)' : kindOn() ?? 'nothing');
}
