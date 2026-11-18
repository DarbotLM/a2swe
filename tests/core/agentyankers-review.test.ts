import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { writeHighlightPlan, HighlightReviewError } from '../../packages/core/src/agentyankers-highlights.ts';
import { containsPhoneNumber, phoneRefusal, RECORDING_DISCLOSURE, reviewAgentYankersEpisode, writeFixtureEpisode, writeJson } from '../../packages/core/src/agentyankers-review.ts';
import { MediaReviewService } from '../../library/integrations/copilot/media-review.ts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cli = path.join(repoRoot, 'packages', 'core', 'src', 'cli.ts');
const fixture = path.join(repoRoot, 'projects', 'agentyankers', 'episodes', 'ep-fixture-moonlight');

async function tempEpisode(): Promise<{ root: string; episode: string; cleanup: () => Promise<void> }> {
  const root = await mkdtemp(path.join(tmpdir(), 'agentyankers-'));
  const episode = path.join(root, 'episode');
  await writeFixtureEpisode(episode);
  return { root, episode, cleanup: () => rm(root, { recursive: true, force: true }) };
}

test('fixture episode passes spectrogram, disclosure, publish consent, and chapter checks', async () => {
  const episode = await writeFixtureEpisode(path.join(await mkdtemp(path.join(tmpdir(), 'agentyankers-pass-')), 'episode'));
  const review = await reviewAgentYankersEpisode(episode);
  assert.equal(review.passed, true);
  assert.deepEqual(review.checks, { spectrogram: 'passed', disclosure: 'passed', publishConsent: 'passed', chapters: 'passed' });
  assert.equal(review.episodeId, 'ep-fixture-moonlight');
  assert.deepEqual(review.marks, [{ markId: 'mark-night-desk', consentId: 'cons-night-desk', scope: 'call_and_publish' }]);
  assert.ok((review.audio?.spectrogramFrames ?? 0) > 0);
  assert.ok((review.audio?.durationSeconds ?? 0) >= 0.5);
  assert.equal(review.audio?.sampleRate, 24000);
  const notes = await readFile(path.join(episode, 'show_notes.md'), 'utf8');
  assert.ok(notes.includes(RECORDING_DISCLOSURE));
  assert.equal(notes.includes('agent:fixture-night-desk'), false);
  assert.equal(containsPhoneNumber(notes), false);
});

test('phone numbers are refused without echoing the matched text', async () => {
  const { episode, cleanup } = await tempEpisode();
  try {
    const planted = '555-010-0199';
    const notes = await readFile(path.join(episode, 'show_notes.md'), 'utf8');
    await writeFile(path.join(episode, 'show_notes.md'), `${notes}\nFixture rejected contact ${planted}\n`);
    const review = await reviewAgentYankersEpisode(episode);
    assert.equal(review.passed, false);
    const finding = review.findings.find((item) => item.code === 'phone_number_forbidden');
    assert.ok(finding);
    assert.equal(finding?.message.includes(planted), false);
    assert.equal(JSON.stringify(review).includes(planted), false);
    assert.equal(phoneRefusal('show_notes.md').message.includes(planted), false);
  } finally { await cleanup(); }
});

test('call-only and missing disclosure fail closed', async () => {
  const { episode, cleanup } = await tempEpisode();
  try {
    const notes = JSON.parse(await readFile(path.join(episode, 'show_notes.json'), 'utf8')) as { marks: Array<Record<string, string>> };
    notes.marks = [{ mark_id: 'mark-glen-accounting', display_name: 'Glen from Accounting', kind: 'person', consent_id: 'cons-glen-accounting' }];
    await writeJson(path.join(episode, 'show_notes.json'), notes);
    const sessions = JSON.parse(await readFile(path.join(episode, 'sessions.json'), 'utf8')) as { sessions: Array<Record<string, unknown>> };
    sessions.sessions = [{
      session_id: 'call-glen-accounting',
      mark_id: 'mark-glen-accounting',
      status: 'recorded',
      disclosure_played: true,
      disclosure_text: RECORDING_DISCLOSURE,
      consent_snapshot: { opted_in: true, consent_id: 'cons-glen-accounting', scope: 'call', disclosure_accepted: true }
    }];
    await writeJson(path.join(episode, 'sessions.json'), sessions);
    const consent = await reviewAgentYankersEpisode(episode);
    assert.equal(consent.passed, false);
    assert.ok(consent.findings.some((finding) => finding.code === 'consent_scope'));

    const { episode: second, cleanup: cleanupSecond } = await tempEpisode();
    try {
      const rundown = JSON.parse(await readFile(path.join(second, 'rundown.json'), 'utf8')) as { disclosure_text: string; segments: Array<Record<string, unknown>> };
      rundown.disclosure_text = 'A different disclosure.';
      for (const segment of rundown.segments) if (segment.kind === 'disclosure') segment.text = rundown.disclosure_text;
      await writeJson(path.join(second, 'rundown.json'), rundown);
      const disclosure = await reviewAgentYankersEpisode(second);
      assert.equal(disclosure.checks.disclosure, 'failed');
    } finally { await cleanupSecond(); }
  } finally { await cleanup(); }
});

test('chapter drift and a silent wav fail the episode', async () => {
  const { episode, cleanup } = await tempEpisode();
  try {
    const chapters = JSON.parse(await readFile(path.join(episode, 'chapters.json'), 'utf8')) as Array<{ title: string }>;
    chapters[0]!.title = 'Unlisted chapter';
    await writeJson(path.join(episode, 'chapters.json'), chapters);
    const drifted = await reviewAgentYankersEpisode(episode);
    assert.ok(drifted.findings.some((finding) => finding.code === 'chapter_mismatch'));
  } finally { await cleanup(); }

  const silent = await tempEpisode();
  try {
    const wav = await readFile(path.join(silent.episode, 'episode.wav'));
    wav.fill(0, 44);
    await writeFile(path.join(silent.episode, 'episode.wav'), wav);
    const review = await reviewAgentYankersEpisode(silent.episode);
    assert.equal(review.checks.spectrogram, 'failed');
    assert.ok(review.findings.some((finding) => finding.code === 'spectrogram_gate'));
  } finally { await silent.cleanup(); }
});

test('highlight plan keeps the disclosure and refuses a failed review', async () => {
  const { episode, root, cleanup } = await tempEpisode();
  try {
    const plan = await writeHighlightPlan(episode, path.join(root, 'highlights'), { repoRoot });
    assert.equal(plan.compositionId, 'AgentYankersHighlight');
    assert.equal(plan.disclosure, RECORDING_DISCLOSURE);
    assert.equal(plan.clips.length, 1);
    assert.equal(plan.clips[0]?.id, 'clip-night-desk');
    assert.equal(plan.clips[0]?.bars.length, 48);
    assert.ok(plan.durationInFrames >= 30);
    assert.equal(JSON.stringify(plan).includes('agent:fixture-night-desk'), false);
    const composition = await readFile(path.join(repoRoot, 'projects', 'agentyankers', 'remotion', 'src', 'index.tsx'), 'utf8');
    assert.ok(composition.includes('AgentYankersHighlight'));
    assert.ok(composition.includes(RECORDING_DISCLOSURE));
    const notes = await readFile(path.join(episode, 'show_notes.json'), 'utf8');
    await writeFile(path.join(episode, 'show_notes.json'), notes.replace(RECORDING_DISCLOSURE, 'replaced disclosure'));
    await assert.rejects(() => writeHighlightPlan(episode, path.join(root, 'blocked'), { repoRoot }), HighlightReviewError);
  } finally { await cleanup(); }
});

test('media review attaches episode findings and the disclosure cue', async () => {
  const workspace = await mkdtemp(path.join(tmpdir(), 'agentyankers-review-'));
  const episode = path.join(workspace, 'projects', 'agentyankers', 'episodes', 'ep-fixture-moonlight');
  await writeFixtureEpisode(episode);
  const service = new MediaReviewService(workspace);
  try {
    const opened = await service.open({ path: 'projects/agentyankers/episodes/ep-fixture-moonlight/episode.wav', kind: 'audio' });
    assert.equal(opened.state.analysis?.findings.some((finding) => finding.code === 'episode_review_passed'), true);
    assert.equal(opened.state.analysis?.findings.some((finding) => finding.severity === 'error'), false);
    assert.equal(opened.state.qc.receipts[0]?.kind, 'agentyankers-episode');
    assert.equal(opened.state.qc.receipts[0]?.summary, 'passed');
    assert.ok(opened.state.tracks.subtitleCues?.some((cue) => cue.text === RECORDING_DISCLOSURE));
  } finally {
    await service.close();
    await rm(workspace, { recursive: true, force: true });
  }
});

test('CLI review and highlight commands agree on the fixture episode', async () => {
  const review = spawnSync(process.execPath, [cli, 'agentyankers-review', '--root', fixture], { encoding: 'utf8' });
  assert.equal(review.status, 0, review.stderr);
  const report = JSON.parse(review.stdout) as { passed: boolean; episodeId: string };
  assert.equal(report.passed, true);
  assert.equal(report.episodeId, 'ep-fixture-moonlight');
  const out = await mkdtemp(path.join(tmpdir(), 'agentyankers-highlights-'));
  try {
    const highlights = spawnSync(process.execPath, [cli, 'agentyankers-highlights', '--root', fixture, '--out', out], { encoding: 'utf8' });
    assert.equal(highlights.status, 0, highlights.stderr);
    assert.equal(JSON.parse(highlights.stdout).compositionId, 'AgentYankersHighlight');
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('producer script exits when the darbot-vllm dependency is absent and does not print env secrets', () => {
  const script = path.join(repoRoot, 'projects', 'agentyankers', 'scripts', 'produce_episode.py');
  const source = spawnSync('python3', ['-c', 'import pathlib,sys; sys.stdout.write(pathlib.Path(sys.argv[1]).read_text())', script], { encoding: 'utf8' });
  assert.equal(source.status, 0, source.stderr);
  assert.equal(source.stdout.includes('LIVEKIT_API_SECRET'), true);
  assert.equal(/os\.environ\[.LIVEKIT_API_SECRET.\]/.test(source.stdout), false);
  const run = spawnSync('python3', [script, '--out', path.join(tmpdir(), 'agentyankers-missing')], {
    encoding: 'utf8',
    env: { ...process.env, PYTHONPATH: '', LIVEKIT_API_SECRET: 'super-secret-value' }
  });
  if (run.status === 0) {
    assert.equal(run.stdout.includes('super-secret-value'), false);
    assert.equal(run.stderr.includes('super-secret-value'), false);
  } else {
    assert.equal(run.status, 2, run.stderr);
    assert.match(run.stderr, /not importable/);
    assert.equal(run.stderr.includes('super-secret-value'), false);
  }
});

test('audio QA agent copies stay identical', async () => {
  const library = await readFile(path.join(repoRoot, 'library', 'agents', 'a2swe-audio-qa.agent.md'), 'utf8');
  const plugin = await readFile(path.join(repoRoot, 'library', 'plugins', 'a2swe', 'agents', 'a2swe-audio-qa.agent.md'), 'utf8');
  assert.equal(library, plugin);
  assert.match(library, /agentyankers-review/);
  const conductor = await readFile(path.join(repoRoot, 'library', 'agents', 'a2swe-conductor.agent.md'), 'utf8');
  const conductorPlugin = await readFile(path.join(repoRoot, 'library', 'plugins', 'a2swe', 'agents', 'a2swe-conductor.agent.md'), 'utf8');
  assert.equal(conductor, conductorPlugin);
});
