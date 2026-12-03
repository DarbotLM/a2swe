import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {parseAnnotations, validateAnnotation} from '../src/components/library/feedback.ts';

const docs = fileURLToPath(new URL('../', import.meta.url));
const root = path.resolve(docs, '..');
const catalog = JSON.parse(readFileSync(path.join(docs, 'src', 'data', 'library.json'), 'utf8'));
const videos = catalog.projects.flatMap((project) => project.revisions);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const subjects = [{id: 'copilot/v1.mp4', digest: 'a'.repeat(64), duration: 30, fps: 30},
  {id: 'copilot/v2.mp4', digest: 'b'.repeat(64), duration: 30, fps: 30}];
const sample = () => ({schemaVersion: 1, id: 'review-1', createdAt: '2026-09-21T18:00:00Z',
  subject: {id: subjects[0].id, digest: subjects[0].digest, fromSeconds: 0, toSeconds: 30},
  comparison: null, tags: ['readability'], rating: 3, comment: 'Title is readable.',
  status: 'unadjudicated', origin: 'browser-local-human-feedback'});

test('every curated repository project appears and the catalog stays self-consistent', () => {
  const published = new Set([
    ...Object.keys(JSON.parse(readFileSync(path.join(docs, 'catalog/projects.json'), 'utf8'))),
    ...Object.keys(JSON.parse(readFileSync(path.join(docs, 'catalog/media.json'), 'utf8'))).map((file) => file.split('/')[1])
  ]);
  assert.deepEqual(catalog.projects.map((p) => p.id).sort(), [...published].sort());
  for (const project of catalog.projects) {
    assert.equal(project.state, project.revisions.length ? 'Generated' : 'Not rendered');
    if (!project.revisions.length) assert.ok(project.note);
    assert.ok(project.evidence.every((p) => existsSync(path.join(root, p))));
  }
});
test('every revision render is indexed and the current and previous revisions are copied byte-for-byte for GitHub Pages', () => {
  if (catalog.projects.length) assert.ok(videos.length > 0);
  else {
    assert.equal(videos.length, 0, 'a source distribution with no public projects must publish no movies');
  }
  for (const project of catalog.projects) {
    const published = new Set(project.revisions.filter((video) => video.movie).map((video) => video.revisionTitle));
    assert.ok(published.size <= 2, `${project.id} publishes more than the current and previous revisions`);
    if (project.revisions.length) assert.ok(project.revisions.some((video) => video.latest && video.movie));
  }
  assert.equal(new Set(videos.map((v) => v.id)).size, videos.length);
  for (const video of videos) {
    const source = readFileSync(path.join(root, video.source));
    assert.equal(sha(source), video.digest);
    if (video.movie) assert.equal(sha(readFileSync(path.join(docs, 'static', video.movie))), video.digest);
    assert.equal(source.length, video.bytes);
    assert.ok(video.duration > 0 && video.fps > 0 && video.width > 0 && video.height > 0);
    assert.ok(existsSync(path.join(docs, 'static', video.poster)));
    assert.notEqual(video.state, 'approved');
    if (video.qc) assert.equal(JSON.parse(readFileSync(path.join(root, video.qc), 'utf8')).input.sha256, video.digest);
    if (video.captions) assert.match(readFileSync(path.join(docs, 'static', video.captions), 'utf8'), /^WEBVTT\r?\n\r?\n\d{2}:\d{2}:\d{2}\.\d{3} -->/);
  }
});
test('all skills, including nested Office skills, have source-backed template entries', () => {
  const actual = catalog.templates.filter((t) => t.category === 'Skills').map((t) => t.source).sort();
  assert.ok(actual.length > 0);
  assert.equal(new Set(catalog.templates.map((t) => t.id)).size, catalog.templates.length);
  for (const entry of catalog.templates) assert.equal(sha(readFileSync(path.join(root, entry.source))), entry.digest);
  for (const category of ['Agents', 'Graphics', 'Layouts', 'Projects', 'Skills', 'Plugins', ...(catalog.projects.length ? ['Storylines'] : [])]) {
    assert.ok(catalog.templates.some((t) => t.category === category), `Missing category: ${category}`);
  }
  if (!catalog.projects.length) assert.equal(catalog.templates.filter((entry) => entry.source.startsWith('projects/')).length, 0,
    'empty source archives must not retain project-derived catalog entries');
});
test('feedback round-trip remains local and unadjudicated', () => {
  const record = sample();
  validateAnnotation(record, subjects);
  assert.deepEqual(parseAnnotations(JSON.stringify([record]), subjects), [record]);
  assert.deepEqual(parseAnnotations(null, subjects), []);
});
test('feedback rejects invalid ranges, tags, ratings, and artifact drift', () => {
  for (const range of [[-1, 5], [10, 10], [10, 9], [0, 31], [NaN, 10]]) {
    const record = sample();
    [record.subject.fromSeconds, record.subject.toSeconds] = range;
    assert.throws(() => validateAnnotation(record, subjects), /Time range/);
  }
  for (const tags of [[], ['unknown'], ['pacing', 'pacing']]) assert.throws(() => validateAnnotation({...sample(), tags}, subjects), /tag/);
  for (const rating of [0, 6, 1.5, NaN]) assert.throws(() => validateAnnotation({...sample(), rating}, subjects), /Rating/);
  const changed = sample(); changed.subject.digest = 'c'.repeat(64);
  assert.throws(() => validateAnnotation(changed, subjects), /missing or changed movie/);
});
test('pairwise feedback requires two distinct known artifacts', () => {
  const record = {...sample(), comparison: {id: subjects[1].id, digest: subjects[1].digest, preference: 'comparison'}};
  validateAnnotation(record, subjects);
  assert.throws(() => validateAnnotation({...record, comparison: {id: subjects[0].id, digest: subjects[0].digest, preference: 'tie'}}, subjects), /different/);
  assert.throws(() => validateAnnotation({...record, comparison: {...record.comparison, preference: 'approved'}}, subjects), /preference/);
});
test('corrupt storage and duplicate IDs are surfaced rather than overwritten', () => {
  assert.throws(() => parseAnnotations('{broken', subjects));
  assert.throws(() => parseAnnotations('{}', subjects), /not an array/);
  assert.throws(() => parseAnnotations(JSON.stringify([sample(), sample()]), subjects), /duplicate/);
  assert.throws(() => validateAnnotation({...sample(), status: 'approved'}, subjects), /Invalid/);
});
