// HAVE THE STORES TAKEN THE NEW NAME YET?
//
// Outside the app the name is Practicing Magic since 2026-12-07 (see
// the top of build-pins.mjs). The app's two store pages are renamed
// by the app's own work. `listedAs` in data/name.json is empty and
// stays empty (his word, 2026-12-06), so this script only prints what
// the stores show and changes nothing. What follows is what it did
// while `listedAs` was set.
//
// This runs once a night before the pictures are drawn. It reads the
// app's name from both stores' public pages. On the first night BOTH
// show the new name it empties `listedAs` and deletes the three last
// pictures, which are then drawn again without the line. A store that
// cannot be read counts as not renamed: the line stays one more day.
// It never fails the job and never puts a name back.
//
//   node scripts/store-name.mjs          check, and change the file
//   node scripts/store-name.mjs --dry    only say what the stores show

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(ROOT, 'data', 'name.json');
const BUNDLE = 'io.lightly.arcana';
// Drawn once and kept, so they are deleted to be drawn again.
const LAST_PICTURES = ['slides/app-en.png', 'slides/app-library-en.png', 'slides/app-plain-en.png'];

async function read(url) {
  const answer = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20_000) });
  if (!answer.ok) throw new Error(`${answer.status}`);
  return answer.text();
}

/** The name each store shows, or '' when it could not be read. */
export async function storeNames() {
  const names = { appStore: '', googlePlay: '' };
  try {
    names.appStore = JSON.parse(await read(`https://itunes.apple.com/lookup?bundleId=${BUNDLE}&country=us`)).results?.[0]?.trackName ?? '';
  } catch (error) {
    console.log(`App Store not read: ${error.message}`);
  }
  try {
    const page = await read(`https://play.google.com/store/apps/details?id=${BUNDLE}&hl=en&gl=US`);
    names.googlePlay = (page.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? '').replace(/ - Apps on Google Play$/, '');
  } catch (error) {
    console.log(`Google Play not read: ${error.message}`);
  }
  return names;
}

const has = (shown, name) => shown.toLowerCase().includes(name.toLowerCase());

async function main() {
  const dry = process.argv.includes('--dry');
  const file = JSON.parse(readFileSync(FILE, 'utf8'));
  const names = await storeNames();
  console.log(`App Store: "${names.appStore}". Google Play: "${names.googlePlay}".`);
  if (!file.listedAs) return console.log('the posts already say the new name alone');
  if (!has(names.appStore, file.name) || !has(names.googlePlay, file.name)) return console.log(`the stores do not both show "${file.name}" yet; the posts keep naming "${file.listedAs}"`);
  if (dry) return console.log('both stores show the new name (dry run: nothing changed)');
  file.listedAs = '';
  writeFileSync(FILE, `${JSON.stringify(file, null, 2)}\n`);
  for (const picture of LAST_PICTURES) if (existsSync(join(ROOT, picture))) rmSync(join(ROOT, picture));
  console.log('both stores show the new name: the old name is off the posts from now on');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => console.log(`store names not checked: ${error.message}`));
}
