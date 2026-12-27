import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeFlipcard, parseReviews, rankScore, reviewFor, reviewKey, schemaUrl} from '../src/components/library/flipcards.mjs';

const video = {id: 'render', digest: 'a'.repeat(64), title: 'Render', revision: '01', state: 'Current revision'};
const updated = {...video, digest: 'b'.repeat(64)};
const project = {id: 'project', title: 'Project', description: 'A project', evidence: ['projects/project/README.md']};

test('ranking is per exact video and keeps a changed digest unranked', () => {
  const reviews = parseReviews(JSON.stringify({version: 1, reviews: {
    [reviewKey(video)]: {vote: 1, comment: 'A private note'},
    [reviewKey({...video, id: 'down'})]: {vote: -1, comment: ''},
  }}));
  assert.equal(reviewFor(video, reviews).comment, 'A private note');
  assert.deepEqual(
    [rankScore(video, reviews), rankScore(updated, reviews), rankScore({...video, id: 'down'}, reviews), rankScore(undefined, reviews)],
    [1, 0, -1, -2],
  );
});

test('bad stored versions, values and oversize notes are not accepted', () => {
  assert.deepEqual(Object.keys(parseReviews(null)), []);
  for (const invalid of ['{}', '{', '{"version":2,"reviews":{}}', '{"version":1,"reviews":[]}',
    JSON.stringify({version: 1, reviews: {r: {vote: 2, comment: ''}}}),
    JSON.stringify({version: 1, reviews: {r: {vote: 0, comment: 'x'.repeat(2001)}}})]) {
    assert.throws(() => parseReviews(invalid));
  }
});

test('schema describes tabs and media without exposing local reviews', () => {
  const manifest = makeFlipcard(project, video, {source: 'https://example.com/source', movie: 'https://example.com/render.mp4'});
  assert.equal(manifest.$schema, schemaUrl);
  assert.equal(manifest.id, video.id);
  assert.equal(manifest.metadata.mediaDigest, video.digest);
  assert.equal(manifest.metadata.localFeedbackIncluded, false);
  assert.deepEqual(manifest.design.back.tabs.map((tab) => tab.id), ['overview', 'evidence', 'ranking', 'comments', 'schema']);
  assert.deepEqual(manifest.design.front.assets, [{type: 'video', url: 'https://example.com/render.mp4'}]);
  assert.equal(manifest.workflow.actions[0].type, 'openUrl');
  const unrendered = makeFlipcard(project);
  assert.equal(unrendered.id, project.id);
  assert.deepEqual(unrendered.design.front.assets, []);
  assert.equal(unrendered.metadata.mediaDigest, null);
});

test('SWE Swarm source links remain pinned, distinct, and out of hosted assets', async () => {
  const {readFile} = await import('node:fs/promises');
  const read = async (file) => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
  const catalog = await read('../catalog/agentconker.json');
  const local = new Set(Object.values(await read('../catalog/media.json')).map((video) => video.digest));
  const ids = new Set(), digests = new Set();
  assert.ok(catalog.videos.length > 0);
  for (const video of catalog.videos) {
    assert.match(video.sha256, /^[a-f0-9]{64}$/);
    assert.ok(!digests.has(video.sha256) && !local.has(video.sha256));
    assert.ok(!ids.has(video.id));
    assert.ok(!Object.hasOwn(video, 'movie') && !Object.hasOwn(video, 'poster'));
    assert.equal(video.source, `https://github.com/swe-swarm/agentconker/blob/${catalog.commit}/${video.sourcePath.split('/').map(encodeURIComponent).join('/')}`);
    assert.ok(video.duration > 0 && video.bytes > 0);
    digests.add(video.sha256); ids.add(video.id);
  }
});
