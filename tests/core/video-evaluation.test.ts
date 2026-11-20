import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {readVideoEvaluation} from '../../library/integrations/copilot/video-evaluation-view.ts';
import {segmentTranscript,selectSemanticSegments,evaluateSelection,tagText,lexicalRetrievalScores} from '../../packages/core/src/video-evaluation.ts';
import {mediaPresets,mediaPresetPlan,evaluateMediaPreset} from '../../packages/core/src/media-presets.ts';
import {frameSelectionExpression,MAX_VIDEO_DURATION_SECONDS} from '../../library/integrations/copilot/video-sampling.ts';
import {validate,sourceDistribution} from '../../packages/core/src/contracts.ts';
import {sha256} from '../../packages/core/src/canonical.ts';

const transcript={sourceSha256:'a'.repeat(64),durationSeconds:4000,origin:'machine-transcription',humanReviewed:false,
  segments:Array.from({length:100},(_,i)=>({id:`cue-${i}`,startSeconds:i*40,endSeconds:i*40+30,
    text:i%3===0?'Agent governance evaluation and safety tests.':'Copilot development workflow.',reviewRequired:i===40}))};
test('long recordings retain source identifiers and uncertainty without inventing transcript coverage',()=>{
  const segments=segmentTranscript(transcript);assert.equal(segments.length,100);assert.equal(segments[40].reviewRequired,true);
  assert.deepEqual(segments[40].sourceIds,['cue-40']);assert.equal(evaluateSelection(segments,[0,99],4000).transcriptTemporalCoverage,.75);
  assert.equal(MAX_VIDEO_DURATION_SECONDS,14400);
});
test('malformed, duplicate, unordered and out-of-bounds transcript cues fail closed',()=>{
  for(const change of [{id:'cue-0'},{startSeconds:-1},{endSeconds:5000},{endSeconds:40},{text:''}])
    assert.throws(()=>segmentTranscript({...transcript,segments:[transcript.segments[0],{...transcript.segments[1],...change}]}));
  assert.throws(()=>segmentTranscript({...transcript,segments:[]}));
});
test('semantic selection is deterministic, budgeted and covers time across a long recording',()=>{
  const segments=segmentTranscript(transcript),vectors=segments.map((_,i)=>new Float32Array([i%3===0?1:0,i%3===0?0:1]));
  const selected=selectSemanticSegments(segments,vectors,36);assert.equal(selected.length,36);
  assert.deepEqual(selected,selectSemanticSegments(segments,vectors,36));
  const metrics=evaluateSelection(segments,selected,4000);assert.equal(metrics.tagCoverage,1);assert.ok(metrics.maxSelectionGapSeconds<=360);
  assert.equal(metrics.semanticAccuracy.status,'pending');assert.equal(metrics.speechAccuracy.status,'pending');
  assert.throws(()=>selectSemanticSegments(segments,vectors,0));assert.throws(()=>selectSemanticSegments(segments,[new Float32Array([NaN])],4));
});
test('coverage exposes missing topics and rejects invalid selection indices',()=>{
  const segments=segmentTranscript(transcript),metrics=evaluateSelection(segments,[1],4000);
  assert.ok(metrics.missingTags.includes('governance'));assert.throws(()=>evaluateSelection(segments,[1,1],4000));
  assert.throws(()=>evaluateSelection(segments,[100],4000));assert.deepEqual(tagText('an evaluation of agents'),['agents','evaluation']);
});
test('all requested durations and exact rational rates resolve consistently',()=>{
  assert.deepEqual(mediaPresets.durationPresets.map(p=>p.seconds),[5,15,30,60,120,180,300,600,900,1800,2700,3600,5400,7200]);
  const p=mediaPresetPlan('120m','29.97','portrait-1080p');assert.equal(p.duration.seconds,7200);
  assert.deepEqual(p.frameRate,{id:'29.97',numerator:30000,denominator:1001});assert.equal(p.resolution.width,1080);
  assert.ok(p.ffmpegOutputArgs.includes('30000/1001'));assert.throws(()=>mediaPresetPlan('7m'));
});
test('preset evaluation measures actual output and does not pass duration or geometry drift',()=>{
  const plan=mediaPresetPlan('5s'),actual={durationSeconds:5,width:1920,height:1080,fps:30,sampleRate:48000,channels:2};
  assert.equal(evaluateMediaPreset(plan,actual).passed,true);
  for(const change of [{durationSeconds:8},{width:1280},{fps:29.97},{channels:1},{durationSeconds:NaN}])
    assert.equal(evaluateMediaPreset(plan,{...actual,...change}).passed,false);
});
test('local recording citations are content-addressed, internal-only and hash-bound',()=>{
  const hash=sha256('recording');const source={schemaVersion:'1.0.0',sourceId:'local',domainId:'test',canonicalUrl:`urn:sha256:${hash}`,
    publisher:'User',title:'Supplied recording',publicationDate:null,modifiedDate:null,retrievedAt:'2026-11-20T00:00:00.000Z',dateEvidence:'',contentHash:hash,distribution:'internal'};
  assert.doesNotThrow(()=>validate('SourceDocument',source));assert.equal(sourceDistribution(source as never),'internal');
  assert.throws(()=>validate('SourceDocument',{...source,distribution:'public'}));
  assert.throws(()=>validate('SourceDocument',{...source,contentHash:'0'.repeat(64)}));
  assert.throws(()=>validate('SourceDocument',{...source,canonicalUrl:'file:///private.mp4'}));
});
test('120-frame FFmpeg selection avoids parser depth overflow on real decode',(t)=>{
  const probe=spawnSync('ffmpeg',['-version'],{windowsHide:true});if(probe.error){t.skip('FFmpeg is not installed');return;}
  const expression=frameSelectionExpression(Array.from({length:120},(_,i)=>i));
  const result=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','color=s=16x16:r=30:d=4','-vf',`select='${expression}'`,'-f','null','-'],{windowsHide:true,encoding:'utf8',timeout:30000});
  assert.equal(result.status,0,result.stderr);assert.throws(()=>frameSelectionExpression([-1]));
});

test('lexical retrieval preserves rare exact terms complementary to semantic similarity',()=>{
  const scores=lexicalRetrievalScores(['An agent builds workflows.','Development and production environments need ALM separation.','A calendar control is available.'],'ALM development production environments');
  assert.ok(scores[1]>scores[0]);assert.ok(scores[1]>scores[2]);
});
test('review evidence becomes stale when the transcript, source, frame or manifest changes',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'a2swe-video-eval-'));
  try {
    const id='a'.repeat(64),folder=`intake/video-context/${id}`;
    await mkdir(path.join(root,folder),{recursive:true});
    const context={contextId:id,projectId:'test',source:{path:'source.mp4',sha256:sha256('source')},
      artifacts:{manifest:folder+'/context.json'},frames:[{path:'frame.png',sha256:sha256('frame')}]};
    const manifest=JSON.stringify(context);
    const report={contextId:id,projectId:'test',sourceSha256:sha256('source'),manifestSha256:sha256(manifest),
      transcriptSha256:sha256('transcript'),transcriptPath:'transcript.json',segments:[],gates:[],metrics:{}};
    const originals={'source.mp4':'source','frame.png':'frame','transcript.json':'transcript',[folder+'/context.json']:manifest};
    for(const [file,body] of Object.entries(originals))await writeFile(path.join(root,file),body);
    await writeFile(path.join(root,folder,'evaluation.json'),JSON.stringify(report));
    assert.ok(await readVideoEvaluation(root,context as never));
    for(const [file,body] of Object.entries(originals)) {
      await writeFile(path.join(root,file),'changed');
      await assert.rejects(readVideoEvaluation(root,context as never),/evaluation_stale/);
      await writeFile(path.join(root,file),body);
    }
    await writeFile(path.join(root,folder,'evaluation.json'),JSON.stringify({...report,transcriptPath:'../outside.json'}));
    await assert.rejects(readVideoEvaluation(root,context as never),/evaluation_transcript_outside_project/);
  } finally {await rm(root,{recursive:true,force:true});}
});
