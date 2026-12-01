// THE DAY'S ACT, FROM THE WIZARD.
//
// What Arcana posts is the app's own advice: the relay's `GET /act`
// gives the Wizard's act for today, for one quality, in four languages
// (the same request a phone sends, for nobody; made once a day and
// kept there). This script fetches it and saves it as
// data/acts/<date>.json, the file build-pins.mjs and post-pins.mjs
// read. (Mattis, 2026-11-30: "why not use the wizard to write them?
// we have a great setup". The first week had been written by hand.)
//
// A FILE THAT IS ALREADY THERE WINS. A language the file already has
// is never replaced, so the pictures and the words under them always
// match, and one day can still be written by hand by committing its
// file first. A language the Wizard did not manage yet is simply
// missing; a later run of the job asks again and fills it in.
//
// The Why on the picture is the first part of the Wizard's teaching.
// The rest speaks of that one day's sky and is kept as `sky`, for the
// words under the post only: a picture is seen long after its day.
//
// The Wizard also says which of its ten kinds of advice the act is
// ("Soften", "Ignite"…). In the app that kind picks the painting shown
// beside the advice; it is kept here as `category` so the day's
// pictures can show a painting picked the same way (build-pins.mjs).
//
// Nobody reads an act before it is posted, as nobody reads a phone's.
// The relay runs the phone's own checks and gives nothing it refused.
//
//   node scripts/fetch-act.mjs
//
// Never fails the job: with no act, the day simply has no post.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ACTS = join(ROOT, 'data', 'acts');
const RELAY = process.env.ARCANA_RELAY ?? 'https://arcana-relay.lightly-arcana.workers.dev';
const LANGS = ['en', 'es', 'sv', 'pt'];

// The line above the act, per quality. The names are the app's own
// (lib/i18n in the app's repository).
const FOR = {
  en: {
    Peace: 'For peace', Beauty: 'For beauty', Courage: 'For courage', Strength: 'For strength',
    Clarity: 'For clarity', Warmth: 'For warmth', Overflow: 'For overflow',
    Groundedness: 'For groundedness', Freedom: 'For freedom',
  },
  es: {
    Peace: 'Para la paz', Beauty: 'Para la belleza', Courage: 'Para la valentía', Strength: 'Para la fuerza',
    Clarity: 'Para la claridad', Warmth: 'Para la calidez', Overflow: 'Para la abundancia',
    Groundedness: 'Para el arraigo', Freedom: 'Para la libertad',
  },
  sv: {
    Peace: 'För frid', Beauty: 'För skönhet', Courage: 'För mod', Strength: 'För styrka',
    Clarity: 'För klarhet', Warmth: 'För värme', Overflow: 'För överflöd',
    Groundedness: 'För förankring', Freedom: 'För frihet',
  },
  pt: {
    Peace: 'Para a paz', Beauty: 'Para a beleza', Courage: 'Para a coragem', Strength: 'Para a força',
    Clarity: 'Para a clareza', Warmth: 'Para o acolhimento', Overflow: 'Para a abundância',
    Groundedness: 'Para a firmeza', Freedom: 'Para a liberdade',
  },
};

const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

// The Wizard is asked for two paragraphs: why the act serves, then the
// day's sky. Sometimes it writes one long paragraph (seen in Swedish
// and Portuguese on the first day), and ninety words do not sit well
// on a picture. Then the picture keeps the opening sentences, up to
// about sixty-five words, and the rest joins the words under the post.
// Nothing is dropped and no sentence is cut.
const WHY_WORDS = 65;
const countWords = (value) => value.split(/\s+/).filter(Boolean).length;
function splitWhy(why, sky) {
  if (sky || countWords(why) <= WHY_WORDS + 10) return { why, sky };
  const sentences = why.match(/[^.!?…]+[.!?…]+["”»’)]*\s*|[^.!?…]+$/g) ?? [why];
  let head = '';
  let i = 0;
  for (; i < sentences.length; i += 1) {
    const next = head + sentences[i];
    if (head && countWords(next) > WHY_WORDS) break;
    head = next;
  }
  const rest = sentences.slice(i).join('').trim();
  return rest ? { why: head.trim(), sky: rest } : { why, sky };
}

async function main() {
  const date = new Date().toISOString().slice(0, 10);
  const file = join(ACTS, `${date}.json`);
  const kept = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
  const has = (lang) => Boolean(kept?.copy?.[lang]?.act);
  if (LANGS.every(has)) {
    console.log(`${date}: the act is already here in every language`);
    return;
  }

  // The first ask of a day makes the acts and can take half a minute.
  const response = await fetch(`${RELAY}/act`, { signal: AbortSignal.timeout(150_000) });
  if (!response.ok) {
    console.log(`${date}: the relay gave no act (${response.status})`);
    return;
  }
  const act = await response.json();
  if (act?.date !== date || typeof act?.quality !== 'string' || !act.copy) {
    console.log(`${date}: the relay's act is for ${act?.date ?? 'no date'}; left alone`);
    return;
  }
  // A file written by hand is for its own quality; the Wizard's act for
  // another quality must not be mixed into it.
  if (kept && kept.quality !== act.quality) {
    console.log(`${date}: the file here is for ${kept.quality}, the relay's act for ${act.quality}; left alone`);
    return;
  }

  const copy = { ...(kept?.copy ?? {}) };
  let added = 0;
  for (const lang of LANGS) {
    if (has(lang)) continue;
    const c = act.copy[lang];
    const label = FOR[lang][act.quality];
    const line = text(c?.act);
    const why = text(c?.why);
    if (!label || !line || !why) continue;
    copy[lang] = { for: label, act: line, ...splitWhy(why, text(c.sky)), share: text(c.share) };
    added += 1;
  }
  if (!added) {
    console.log(`${date}: nothing new from the relay`);
    return;
  }
  mkdirSync(ACTS, { recursive: true });
  // One kind for the day, so every language shows the same painting.
  const category = kept?.category ?? LANGS.map((lang) => text(act.copy[lang]?.category)).find(Boolean);
  const out = { date, quality: act.quality, source: kept?.source ?? 'wizard', ...(category ? { category } : {}), copy };
  writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`${date}: ${act.quality}, ${Object.keys(copy).length} of ${LANGS.length} languages (${added} new)`);
}

main().catch((error) => {
  // The pages must still publish.
  console.log(`no act fetched: ${error.message}`);
});
