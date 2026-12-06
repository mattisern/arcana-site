// THE DAY'S POST AS WORDS FOR THREADS. Sends nothing.
//
//   node scripts/threads-text.mjs
//
// Threads is not in Buffer (its free plan holds three accounts), so
// the morning routine on Mattis's Mac types one post a day there by
// hand (docs/posts.md rule 19 in the app's repository). This prints
// that post for today's kind (data/rotation.json): "DAY <date>" and
// the words under it, or "NO THREADS POST TODAY". Each kind's own
// script writes its words; this only asks the right one.

import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kindOn } from './rotation.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = { books: 'post-pins.mjs', resonance: 'resonance-post.mjs', object: 'object-post.mjs', spells: 'post-pins.mjs' };
const script = SCRIPT[kindOn() ?? ''];
if (!script) console.log('NO THREADS POST TODAY');
else process.stdout.write(execFileSync(process.execPath, [join(HERE, script), 'threads'], { encoding: 'utf8' }));
