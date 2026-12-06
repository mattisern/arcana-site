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

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'rotation.json');
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Today's kind (UTC day), `null` on a skipped day, `undefined` without the file. */
export function kindOn(now = new Date()) {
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
  console.log(kindOn() ?? 'nothing');
}
