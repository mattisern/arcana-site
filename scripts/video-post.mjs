#!/usr/bin/env node
// One video file from this Mac to the app's TikTok account, through
// Buffer. For a video Mattis hands over and asks to have posted
// (docs/posts.md rule 13 in the app's repo); first used 2026-12-11.
// It is NOT part of the nightly job and does not read
// data/paused.json: it runs only on his word for that one video.
//
//   node --env-file=<the app's .env> scripts/video-post.mjs upload <file>
//       sends the file to Buffer (tus, in parts) and prints ASSET <id> ready
//   node --env-file=<.env> scripts/video-post.mjs post <asset id> <text file>
//       creates the TikTok post, to go out at once
//   node --env-file=<.env> scripts/video-post.mjs status <post id>
//       prints sent / error and TikTok's link
//
// The file goes straight to Buffer (uploads.buffer.com); it never
// sits at a public address. The key needs Buffer's assets:write.
import { openSync, readSync, closeSync, statSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
const key = process.env.BUFFER_API_KEY;
const TIKTOK = '6b0d415f8541f09ecbf38e92';
const auth = { authorization: `Bearer ${key}` };
const gql = async (query, variables) => (await fetch('https://api.buffer.com', { method: 'POST', headers: { 'content-type': 'application/json', ...auth }, body: JSON.stringify({ query, variables }) })).json();
const orgId = async () => (await gql('{ account { organizations { id } } }')).data.account.organizations[0].id;
const b64 = (s) => Buffer.from(s).toString('base64');
const [cmd, a, b] = process.argv.slice(2);

if (cmd === 'upload') {
  const org = await orgId();
  const size = statSync(a).size;
  const tus = { ...auth, 'Tus-Resumable': '1.0.0' };
  const made = await fetch('https://uploads.buffer.com/uploads', { method: 'POST', headers: { ...tus, 'Upload-Length': String(size), 'Upload-Metadata': `filename ${b64(basename(a).replace(/[^\w.-]+/g, '-'))},organizationId ${b64(org)}` } });
  if (made.status !== 201) throw new Error(`create ${made.status} ${(await made.text()).slice(0, 300)}`);
  const url = new URL(made.headers.get('location'), 'https://uploads.buffer.com/uploads').href;
  const CHUNK = 32 * 1024 * 1024;
  const fd = openSync(a, 'r');
  let offset = 0;
  let last;
  while (offset < size) {
    const buf = Buffer.alloc(Math.min(CHUNK, size - offset));
    readSync(fd, buf, 0, buf.length, offset);
    const res = await fetch(url, { method: 'PATCH', headers: { ...tus, 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': String(offset) }, body: buf });
    if (res.status !== 204 && res.status !== 200) throw new Error(`part at ${offset}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    offset = Number(res.headers.get('upload-offset') ?? offset + buf.length);
    console.log(`sent ${offset} of ${size}`);
    last = res;
  }
  closeSync(fd);
  const text = await last.text();
  console.log('last part:', last.status, text.slice(0, 600));
  let asset = {};
  try { asset = JSON.parse(text); } catch { /* no body */ }
  let wait = 5000;
  for (let i = 0; asset.id && asset.status !== 'ready' && i < 10; i += 1) {
    await new Promise((r) => setTimeout(r, wait));
    wait = Math.min(wait * 2, 60000);
    const got = await gql(`{ assets(input: { organizationId: "${org}", ids: ["${asset.id}"] }) { edges { node { id status type } } } }`);
    asset.status = got.data?.assets?.edges?.[0]?.node?.status ?? asset.status;
    console.log('status:', asset.status);
    if (asset.status === 'failed') break;
  }
  console.log(`ASSET ${asset.id} ${asset.status}`);
} else if (cmd === 'post') {
  const text = readFileSync(b, 'utf8').trim();
  const query = `mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }`;
  const input = { text, channelId: TIKTOK, schedulingType: 'automatic', mode: 'shareNow', assets: [{ video: { id: a } }] };
  const body = await gql(query, { input });
  console.log(JSON.stringify(body.data?.createPost ?? body.errors ?? body).slice(0, 600));
} else if (cmd === 'status') {
  const body = await gql(`{ post(input: { id: "${a}" }) { id status sentAt externalLink error { message rawError } } }`);
  console.log(JSON.stringify(body.data?.post ?? body.errors ?? body).slice(0, 800));
}
