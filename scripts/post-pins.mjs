// SEND THE DAY'S PICTURES TO PINTEREST, TIKTOK AND INSTAGRAM, ONCE EACH.
//
//   POST_PINS_DRY=1 node scripts/post-pins.mjs   says what would go, sends nothing
//   node scripts/post-pins.mjs threads [day]     prints the day's Threads post, sends nothing
//
// For today's act (data/acts/<date>.json, see build-pins.mjs), each
// language's picture in pins/ is handed to Buffer (the posting tool
// Arcana's Pinterest account is connected to), which publishes it at
// once to that language's board. The words under the pin are the
// act and its Why (the piece of magic it teaches), then what the Wizard
// said of that day's sky. A tap on the pin opens the front page with
// the pin's place in the address (/?s=pin-en), which sends an iPhone
// to the App Store and an Android phone to Google Play. The English
// picture also goes to Arcana's TikTok as a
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
import {
  APP_NAME,
  actCopy,
  hooksFor,
  lorePictures,
  paintingFor,
  PIN_LANGS,
  LISTED_AS,
  qualityWord,
  SLIDE_LANG,
  todaysAct,
  todaysLore,
} from './build-pins.mjs';
import { allPaused, isDay } from './rotation.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Where the site lives. The pictures a post is made of are fetched
// from here, and nobody sees this address.
export const SITE = 'https://arcana.lightly.io';
// THE LINK PEOPLE SEE is practicingmagic.app (since 2026-12-07). That
// address shows this site's pages itself, it does not redirect to
// them: Pinterest can block a pin whose link redirects. The
// small Worker that does it is in the app's repository,
// relay/naturalmagic-redirect; it shows the same pages under
// naturalmagic.app too.
export const LINK_SITE = 'https://practicingmagic.app';
// One link for both stores: the front page; `s` names the place, so
// the stores can count installs per place (see the top of index.html).
// The address /get/?s=… answers too and passes on to this one.
export const appUrl = (source) => `${LINK_SITE}/?s=${source}`;
const POSTED = join(ROOT, 'data', 'pins-posted');
// PAUSED KINDS (data/paused.json). While "spells" is named there, the
// day's act is sent nowhere: no pins, no slideshows, no Threads text.
// The piece from the old books, the real objects and the post that
// shows the app go out as before.
const PAUSED_FILE = join(ROOT, 'data', 'paused.json');
export const paused = (kind) => existsSync(PAUSED_FILE) && Boolean(JSON.parse(readFileSync(PAUSED_FILE, 'utf8'))[kind]);

// Arcana's Pinterest account in Buffer, and its board per language.
// Ids, not secrets: they do nothing without the key.
export const CHANNEL_ID = '6b0d338c8541f09ecbf30e98';
// `pinTail` is the same in fewer words, for Pinterest's 500. A pin's
// words keep the act first; the painting's name, the why and the sky
// give way when there is no room (they are on the picture or not
// needed to do the act).
// The `tail` ends every post's words. It says WHAT ARCANA IS, since
// most people who see a post have never heard of it (Mattis,
// 2026-12-01; the rules for posts are in the app's repository,
// docs/posts.md).
// THE NAME: Practicing Magic since 2026-12-07, read from
// data/name.json; see the top of build-pins.mjs. `listedAs` there is
// empty and stays empty, so the tail ends as it always did.
const stores = (plain, long, short) => ({
  long: LISTED_AS ? long.replace('{old}', LISTED_AS) : plain,
  short: LISTED_AS ? short.replace('{old}', LISTED_AS) : plain,
});
const STORES = {
  en: stores('On the App Store and Google Play.', 'On the App Store and Google Play, for now under its old name, {old}.', 'On the App Store and Google Play as {old}.'),
  es: stores('En App Store y Google Play.', 'En App Store y Google Play, por ahora con su nombre anterior, {old}.', 'En App Store y Google Play como {old}.'),
  sv: stores('I App Store och Google Play.', 'I App Store och Google Play, tills vidare under sitt gamla namn, {old}.', 'I App Store och Google Play som {old}.'),
  pt: stores('Na App Store e no Google Play.', 'Na App Store e no Google Play, por enquanto com o nome antigo, {old}.', 'Na App Store e no Google Play como {old}.'),
};
export const TARGETS = {
  en: {
    board: '278660364383121623',
    tail: `${APP_NAME} is an app for learning to practice the occult, based on the historical tradition. ${STORES.en.long}`,
    pinTail: `${APP_NAME}, an app for learning to practice the occult. ${STORES.en.short}`,
    title: (word) => `Simple spell for ${word}: a two-minute ritual with things at home`,
    lead: (word) => `A simple spell for ${word}: real magic you can do today.`,
  },
  es: {
    board: '278660364383121681',
    tail: `${APP_NAME} es una app para aprender a practicar el ocultismo, según la tradición histórica. ${STORES.es.long}`,
    pinTail: `${APP_NAME}, una app para aprender a practicar el ocultismo. ${STORES.es.short}`,
    title: (word) => `Hechizo sencillo para ${word}: un ritual de dos minutos con cosas de casa`,
    lead: (word) => `Un hechizo sencillo para ${word}: magia de verdad que puedes hacer hoy.`,
  },
  sv: {
    board: '278660364383121683',
    tail: `${APP_NAME} är en app för att lära sig utöva det ockulta, utifrån den historiska traditionen. ${STORES.sv.long}`,
    pinTail: `${APP_NAME}, en app för att lära sig utöva det ockulta. ${STORES.sv.short}`,
    title: (word) => `Enkel ritual för ${word}: två minuter, med saker du har hemma`,
    lead: (word) => `En enkel ritual för ${word}: riktig magi du kan göra i dag.`,
  },
  pt: {
    board: '278660364383121684',
    tail: `${APP_NAME} é um app para aprender a praticar o ocultismo, com base na tradição histórica. ${STORES.pt.long}`,
    pinTail: `${APP_NAME}, um app para aprender a praticar o ocultismo. ${STORES.pt.short}`,
    title: (word) => `Feitiço simples para ${word}: um ritual de dois minutos com coisas de casa`,
    lead: (word) => `Um feitiço simples para ${word}: magia de verdade que você pode fazer hoje.`,
  },
};
// THE WORDS PEOPLE SEARCH. A pin is found by search, and nobody
// searches "For courage". On Pinterest the pins that show for this
// kind of thing are titled "spell for courage", "simple spell for
// beginners", "ritual for courage" (looked at on Pinterest itself,
// 2026-11-30). So the title and the first line under the pin use
// those words; the picture keeps the app's own.
// A picture that shows a painting names it under the post too
// ("Art: Moonrise over the Sea · Caspar David Friedrich, 1822."), in
// the part that is always kept. The word before it, per language:
const ART = { en: 'Art', es: 'Arte', sv: 'Konst', pt: 'Arte' };
const artLine = (lang, painting) => (painting ? `${ART[lang]}: ${painting.credit}.` : '');
// The longest text each place takes under a picture, with room to
// spare. PINTEREST TAKES 500 THROUGH BUFFER, not the 800 first assumed:
// on 2026-12-01 a pin of 600 was refused ("Pinterest posts cannot
// exceed 500 characters") and the day had no old-books pin until this
// was 480. TikTok and Instagram take 2,200.
const TEXT_MAX = 480;
const TEXT_MAX_LONG = 1800;

// Arcana's TikTok account in Buffer. One account, so one language:
// English. It gets SLIDESHOWS (build-pins.mjs says why): up to three a
// day, the same act behind three different first pictures, hours
// apart, so the numbers can say which first picture stops people. The
// record's keys are "tiktok-a", "tiktok-b", "tiktok-c". (An older
// "tiktok" key is a single card sent before slideshows; a day that has
// one skips "tiktok-a".) `at` is the UTC hour each goes out; one whose
// hour has passed goes out at once.
export const TIKTOK = {
  channelId: '6b0d415f8541f09ecbf38e92',
  tags: '#witchtok #spellsforbeginners #magic #realmagic',
  at: { a: undefined, b: 17, c: 23 },
};

// Arcana's Instagram account in Buffer (@practicingmagic.app, a business
// account, connected 2026-11-30 with Instagram alone, no Facebook
// Page). It gets ONE slideshow a day: three near-identical posts a day
// would fill the profile's grid with the same act. The first picture's
// kind takes turns day by day. The record's key is "instagram".
//
// THE WORDS UNDER AN INSTAGRAM POST ARE ONE SHORT LINE AND THE TAGS
// (Mattis, 2026-12-01: "i also think the instagram post carries to
// much text in the post itself, the images are enough"; docs/posts.md
// rule 16 in the app's repository). Nothing from the pictures is
// written out again under them. What Arcana is and where to get it is
// on the last picture; a link in an Instagram caption cannot be
// pressed anyway. The tags stay: they are how a stranger finds a post
// from an account nobody follows.
export const INSTAGRAM = {
  channelId: '6b0d65cd8541f09ecbf4fa92',
  tags: '#witchesofinstagram #spells #witchcraft #magic #realmagic',
};
export const instagramWords = (line, tags) => `${/[.!?…”"]$/.test(line) ? line : `${line}.`}\n\n${tags}`;

// THREADS (@practicingmagic.app) IS NOT SENT FROM HERE. Buffer's free plan
// holds three accounts and all three are used, so the morning routine
// on Mattis's Mac writes ONE post a day on Threads by hand, in the
// Claude app's browser (his choice, 2026-12-06). It gets its words
// from `node scripts/post-pins.mjs threads`. Words only: a link in a
// Threads post can be pressed, so the post ends with the link. Threads
// takes 500 characters. It opens at the reader when the day has such a
// line ("For when you feel boxed in."), the same line as the first
// picture of slideshow a. The parts are whole and in order: the act
// always, the why when there is room (it is about 340 characters, so
// most days it is left out). A day whose act does not fit gives no
// text, and the routine posts nothing.
// THE LINK ENDS `?s=thread`, not `threads`: Meta read the address with
// `threads` before the download page had a preview picture and keeps
// that card without one. A new ending gets the card with the picture
// (seen in the composer, 2026-12-06).
// WHICH DAY: today's act (UTC), and yesterday's when today's is not
// written yet. The nightly job often makes the day's act after the
// routine has run (07:37 UTC on 2026-12-05; the routine runs at
// 07:30). The text has no line about the sky, so an act that is a day
// old reads the same. The first line printed is "DAY <date>", so the
// routine can tell which act it holds; it is not part of the post.
const THREADS_MAX = 500;
export function threadsWords(word, c, moment) {
  const squash = (p) => p.replace(/\s+/g, ' ').trim();
  const end = `${TARGETS.en.pinTail}\n${appUrl('thread')}`;
  const room = THREADS_MAX - [...end].length - 2;
  const opens = moment ? `${/[.!?…]$/.test(moment) ? moment : `${moment}.`} ` : '';
  const lead = `${opens}A spell for ${word}.`;
  const act = squash(c.act);
  let out = `${lead}\n\n${act}`;
  if ([...out].length > room) return undefined;
  const why = c.why ? squash(c.why) : '';
  if (why && [...out].length + 2 + [...why].length <= room) out = `${out}\n\n${why}`;
  return `${out}\n\n${end}`;
}

// The piece from the old books goes out at these UTC hours (one whose
// hour has passed goes out at once), with tags of its own.
const LORE_AT = { instagram: 15, tiktok: 20 };
const LORE_TAGS = {
  tiktok: '#witchtok #occult #grimoire #magic #realmagic',
  instagram: '#witchesofinstagram #occult #grimoire #magic #realmagic',
};

// Whole parts only, in order, while they fit: the words under a post
// are never cut in the middle of a sentence. The `endings` (where the
// app is, the tags) are always kept; the parts before them give way
// first, from the last one back.
export function fit(parts, max, endings = []) {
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
export async function isPublic(url, tries = 30) {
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

export async function createPost(key, { channelId, text, imageUrls, metadata, dueAt }) {
  // The last guard: every script hands its posts to Buffer here.
  if (allPaused()) throw new Error('every post is paused (data/paused.json): nothing is handed to Buffer');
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
    ...(dueAt ? { mode: 'customScheduled', dueAt } : { mode: 'shareNow' }),
    assets: imageUrls.map((url) => ({ image: { url } })),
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

// The piece from the old books as words for Threads: its first line,
// the quote with its source, the line that turns to the reader. Whole
// parts only. It is the newest piece in the list, since the morning
// routine may run before the night's piece is fetched.
function threadsLore() {
  const file = join(ROOT, 'data', 'lore.json');
  if (!existsSync(file)) return undefined;
  const today = new Date().toISOString().slice(0, 10);
  const newest = (JSON.parse(readFileSync(file, 'utf8')).items ?? [])
    .filter((item) => item.act && !item.hold && item.date && item.date <= today && item.hook && item.text && item.say)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!newest) return undefined;
  const squash = (p) => String(p ?? '').replace(/\s+/g, ' ').trim();
  const end = `${TARGETS.en.pinTail}\n${appUrl('thread')}`;
  const room = 500 - [...end].length - 2;
  let out = squash(newest.hook);
  const quote = [squash(newest.text), newest.credit ? `${squash(newest.credit)}.` : ''].filter(Boolean).join(' ');
  for (const part of [quote, squash(newest.say)]) {
    if ([...out].length + 2 + [...part].length <= room) out = `${out}\n\n${part}`;
  }
  return { date: newest.date, text: `${out}\n\n${end}` };
}

async function main() {
  if (allPaused()) {
    console.log(process.argv[2] === 'threads' ? 'NO THREADS POST TODAY' : 'every post is paused (data/paused.json): nothing is sent');
    return;
  }
  if (process.argv[2] === 'threads' && isDay('books')) {
    const piece = threadsLore();
    console.log(piece ? `DAY ${piece.date}\n${piece.text}` : 'NO THREADS POST TODAY');
    return;
  }
  if (process.argv[2] === 'threads') {
    // The day's Threads post, for the morning routine. Nothing is sent.
    if (paused('spells') || !isDay('spells')) {
      console.log('NO THREADS POST TODAY');
      return;
    }
    const asked = /^\d{4}-\d{2}-\d{2}$/.test(process.argv[3] ?? '') ? new Date(`${process.argv[3]}T12:00:00Z`) : undefined;
    const reading = asked ? todaysAct(asked) : (todaysAct() ?? todaysAct(new Date(Date.now() - 86_400_000)));
    const c = reading ? actCopy(reading, SLIDE_LANG) : undefined;
    const text = c ? threadsWords(qualityWord(c), c, hooksFor(reading).a?.big) : undefined;
    console.log(text ? `DAY ${reading.date}\n${text}` : 'NO THREADS POST TODAY');
    return;
  }
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key && process.env.POST_PINS_DRY !== '1') {
    console.log('no BUFFER_API_KEY: nothing is posted');
    return;
  }
  // The act may be missing for a day (the Wizard gave none); the day's
  // piece from the old books still goes out.
  const spellsPaused = paused('spells');
  if (spellsPaused) console.log('the spells are paused (data/paused.json): the day\'s act is not sent');
  const reading = spellsPaused ? undefined : todaysAct();
  const day = reading?.date ?? new Date().toISOString().slice(0, 10);

  mkdirSync(POSTED, { recursive: true });
  const recordPath = join(POSTED, `${day}.json`);
  const record = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, 'utf8')) : {};

  const clean = (parts) => parts.map((p) => p.replace(/\s+/g, ' ').trim());
  // Everything to send today: a pin per language, then TikTok's
  // slideshows, then Instagram's. `name` is the key in the day's
  // record; `pictures` are paths on the site, in the order shown.
  const sends = [];
  for (const lang of reading ? Object.keys(PIN_LANGS) : []) {
    const target = TARGETS[lang];
    const c = actCopy(reading, lang);
    if (!target || !c) continue;
    const word = qualityWord(c);
    sends.push({
      name: lang,
      pictures: [`pins/${day}-${lang}.png`],
      channelId: CHANNEL_ID,
      text: fit(clean([target.lead(word), c.act, artLine(lang, paintingFor(reading)), c.why, c.sky ?? '']), TEXT_MAX, [target.pinTail]),
      metadata: {
        pinterest: {
          boardServiceId: target.board,
          title: (c.title ?? target.title(word)).slice(0, 100),
          url: appUrl(`pin-${lang}`),
        },
      },
    });
  }

  // The slideshows: first picture, act, why, where the app is.
  const slideCopy = reading ? actCopy(reading, SLIDE_LANG) : undefined;
  const hooks = reading ? hooksFor(reading) : {};
  const kinds = Object.keys(hooks).sort();
  const slides = (kind) => [
    `pins/${day}-s-hook-${kind}.png`,
    `pins/${day}-s-act.png`,
    `pins/${day}-s-why.png`,
    'slides/app-en.png',
  ];
  const under = (c) => clean([c.act, c.why, c.sky ?? '']);
  // The first picture's line opens the text too, as a sentence.
  const opening = (kind) => (/[.!?…]$/.test(hooks[kind].big) ? hooks[kind].big : `${hooks[kind].big}.`);
  // The painting on a slideshow's first picture (build-pins.mjs draws
  // a, b and c on three different ones).
  const art = (kind) => artLine(SLIDE_LANG, paintingFor(reading, Math.max(0, 'abc'.indexOf(kind))));
  if (slideCopy) {
    const word = qualityWord(slideCopy);
    for (const kind of kinds) {
      if (kind === 'a' && record.tiktok) continue;
      const hour = TIKTOK.at[kind];
      const due = hour === undefined ? undefined : new Date(`${day}T${String(hour).padStart(2, '0')}:00:00.000Z`);
      sends.push({
        name: `tiktok-${kind}`,
        pictures: slides(kind),
        channelId: TIKTOK.channelId,
        // A time less than ten minutes away, or gone, means now.
        dueAt: due && due.getTime() - Date.now() > 10 * 60 * 1000 ? due.toISOString() : undefined,
        text: fit([opening(kind), ...under(slideCopy)], TEXT_MAX_LONG, [art(kind), TARGETS[SLIDE_LANG].tail, TIKTOK.tags]),
        metadata: { tiktok: { title: `A spell for ${word}` } },
      });
    }
    if (kinds.length) {
      const turn = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000) % kinds.length;
      const kind = kinds[turn];
      sends.push({
        name: 'instagram',
        pictures: slides(kind),
        channelId: INSTAGRAM.channelId,
        text: instagramWords(`A spell for ${word}`, INSTAGRAM.tags),
        metadata: { instagram: { type: 'post', shouldShareToFeed: true } },
      });
    }
  }
  // FROM THE OLD BOOKS (build-pins.mjs, data/lore.json): one piece a
  // day, as a pin on the English board and as a slideshow on TikTok
  // and Instagram, at hours of its own so it does not sit on top of
  // the day's act. The record's keys are "lore-pin", "lore-tiktok",
  // "lore-instagram".
  // ONE KIND A DAY (data/rotation.json): the old books go out on their
  // own days only.
  const lore = isDay('books') ? todaysLore() : undefined;
  if (!isDay('books')) console.log('not an old-books day (data/rotation.json): the piece is not sent');
  if (lore) {
    const pictures = lorePictures(lore);
    const at = (hour) => {
      const due = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00.000Z`);
      return due.getTime() - Date.now() > 10 * 60 * 1000 ? due.toISOString() : undefined;
    };
    const credit = lore.credit ? `${lore.credit}.` : '';
    // The act is the app's own and says so, so it is never read as the book's.
    const actLine = `An act from this, ${APP_NAME}'s own: ${lore.act}`;
    const words = clean([lore.hook, lore.text, credit, lore.say, actLine]);
    // A pin has room for less: the act stays and the plain-words line gives way first.
    // The quote never goes without its source, so the two are one part.
    const pinWords = clean([lore.hook, actLine, [lore.text, credit].filter(Boolean).join(' '), lore.say]);
    sends.push({
      name: 'lore-pin',
      pictures: [pictures.pin],
      channelId: CHANNEL_ID,
      text: fit(pinWords, TEXT_MAX, [TARGETS.en.pinTail]),
      metadata: {
        pinterest: {
          boardServiceId: TARGETS.en.board,
          title: (lore.title ?? lore.hook).slice(0, 100),
          url: appUrl('pin-books'),
        },
      },
    });
    sends.push({
      name: 'lore-tiktok',
      pictures: pictures.slides,
      channelId: TIKTOK.channelId,
      dueAt: at(LORE_AT.tiktok),
      text: fit(words, TEXT_MAX_LONG, [TARGETS.en.tail, LORE_TAGS.tiktok]),
      metadata: { tiktok: { title: lore.hook.replace(/[“”"]/g, '').slice(0, 90) } },
    });
    sends.push({
      name: 'lore-instagram',
      pictures: pictures.slides,
      channelId: INSTAGRAM.channelId,
      dueAt: at(LORE_AT.instagram),
      text: instagramWords(lore.hook.replace(/\s+/g, ' ').trim(), LORE_TAGS.instagram),
      metadata: { instagram: { type: 'post', shouldShareToFeed: true } },
    });
  }

  if (process.env.POST_PINS_DRY === '1') {
    // Say what would be sent, and send nothing.
    for (const send of sends) {
      console.log(`\n[${send.name}]${record[send.name] ? ' (already sent)' : ''} ${send.dueAt ?? 'now'}\n  ${send.pictures.join('\n  ')}\n  ${JSON.stringify(send.metadata)}\n  ${send.text}`);
    }
    const threads = slideCopy ? threadsWords(qualityWord(slideCopy), slideCopy, hooks.a?.big) : undefined;
    console.log(`\n[threads] by hand, the morning routine\n${threads ?? 'NO THREADS POST TODAY'}`);
    return;
  }

  let failed = 0;
  for (const send of sends) {
    if (record[send.name]) continue;
    if (!send.pictures.every((path) => existsSync(join(ROOT, path)))) {
      console.log(`${send.name}: a picture is missing, skipped`);
      continue;
    }
    const imageUrls = send.pictures.map((path) => `${SITE}/${path}`);
    let allPublic = true;
    for (const url of imageUrls) allPublic = allPublic && (await isPublic(url));
    if (!allPublic) {
      console.log(`${send.name}: a picture is not public yet, left for the next run`);
      failed += 1;
      continue;
    }
    try {
      const post = await createPost(key, {
        channelId: send.channelId,
        text: send.text,
        imageUrls,
        metadata: send.metadata,
        dueAt: send.dueAt,
      });
      record[send.name] = { id: post.id, at: new Date().toISOString(), ...(send.dueAt ? { dueAt: send.dueAt } : {}) };
      // Written after every success, so a later failure never loses it.
      writeFileSync(recordPath, `${JSON.stringify(record, null, 2)}\n`);
      console.log(`${send.name}: sent (${post.status ?? 'accepted'})`);
    } catch (error) {
      failed += 1;
      console.log(`${send.name}: Buffer refused: ${error.message}`);
    }
  }
  console.log(`${day}: ${Object.keys(record).length} of ${sends.length} sent${failed ? `, ${failed} left for the next run` : ''}`);
}

// Only when run as the script itself: scripts/release-post.mjs imports
// the pieces above, and must not send the day's posts by doing so.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    // A failure here must not stop the pages from publishing.
    console.error(error.message);
  });
}
