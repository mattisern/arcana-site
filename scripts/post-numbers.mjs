// HOW THE POSTS DID. Asks Buffer, for each post in the days' records
// (data/pins-posted/<date>.json), whether it went out and what Buffer
// knows about it: views, saves, clicks, reactions. Read by the agent
// that looks after Arcana's marketing; nothing here posts or changes
// anything.
//
//   node --env-file=<file with BUFFER_API_KEY> scripts/post-numbers.mjs [days]
//
// `days` is how many days back to read, today included (default 2).
// The key is read from the environment and never printed. Buffer's
// numbers lag the places' own by hours, and it has none for Instagram
// on the free plan ("no numbers"). A post that is "scheduled" has not
// gone out yet.
//
// A post that shows the app (scripts/release-post.mjs) has a record of
// its own, data/pins-posted/release-<id>.json. It is listed after the
// days, when it was sent inside the days asked for.
//
// A post that shows a real object (scripts/object-post.mjs) has one too,
// data/pins-posted/object-<id>.json, listed the same way.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const POSTED = join(ROOT, 'data', 'pins-posted');
const key = process.env.BUFFER_API_KEY?.trim();
if (!key) {
  console.log('no BUFFER_API_KEY in the environment');
  process.exit(1);
}

async function gql(query, variables) {
  const response = await fetch('https://api.buffer.com', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, variables }),
  });
  return response.json().catch(() => ({}));
}

const days = Math.max(1, Number(process.argv[2]) || 2);
const totals = {};
for (let back = days - 1; back >= 0; back -= 1) {
  const date = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  const file = join(POSTED, `${date}.json`);
  if (!existsSync(file)) {
    console.log(`${date}: no record (nothing was sent)`);
    continue;
  }
  console.log(date);
  for (const [name, entry] of Object.entries(JSON.parse(readFileSync(file, 'utf8')))) await show(name, entry);
}
const since = Date.now() - days * 86_400_000;
for (const file of existsSync(POSTED) ? readdirSync(POSTED).filter((f) => /^release-.+\.json$/.test(f)).sort() : []) {
  const entries = Object.entries(JSON.parse(readFileSync(join(POSTED, file), 'utf8'))).filter(([, e]) => Date.parse(e.at) >= since);
  if (!entries.length) continue;
  console.log(`the post that shows the app (${file.slice(8, -5)})`);
  for (const [name, entry] of entries) await show(name, entry);
}

for (const file of existsSync(POSTED) ? readdirSync(POSTED).filter((f) => /^object-.+\.json$/.test(f)).sort() : []) {
  const entries = Object.entries(JSON.parse(readFileSync(join(POSTED, file), 'utf8'))).filter(([, e]) => Date.parse(e.at) >= since);
  if (!entries.length) continue;
  console.log(`the post that shows a real object (${file.slice(7, -5)})`);
  for (const [name, entry] of entries) await show(name, entry);
}

async function show(name, entry) {
  {
    const out = await gql(
      `query($id: PostId!) { post(input: { id: $id }) { status sentAt externalLink error { message } metrics { name value } } }`,
      { id: entry.id }
    );
    const post = out?.data?.post;
    if (!post) {
      console.log(`  ${name}: ${out?.errors?.[0]?.message ?? 'no answer'}`);
      return;
    }
    const numbers = (post.metrics ?? []).filter((m) => m.value).map((m) => `${m.name} ${m.value}`);
    for (const m of post.metrics ?? []) {
      const place = name.replace(/^lore-/, '').replace(/-[abc]$/, '');
      const group = /^(en|es|sv|pt|pin)$/.test(place) ? 'pinterest' : place;
      totals[group] ??= {};
      totals[group][m.name] = (totals[group][m.name] ?? 0) + (Number(m.value) || 0);
    }
    const state = post.error?.message ? `FAILED: ${post.error.message}` : post.status;
    const numbersText = post.metrics ? numbers.join(', ') || 'all zero' : 'no numbers';
    console.log(`  ${name}: ${state}; ${numbersText}${post.externalLink ? `; ${post.externalLink}` : ''}`);
  }
}
console.log(`\nsums over ${days} day(s), by place:`);
for (const [place, sums] of Object.entries(totals)) {
  console.log(`  ${place}: ${Object.entries(sums).filter(([, v]) => v).map(([k, v]) => `${k} ${Math.round(v * 100) / 100}`).join(', ') || 'all zero'}`);
}
