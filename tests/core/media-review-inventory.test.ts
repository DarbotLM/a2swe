import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {MediaReviewService} from '../../library/integrations/copilot/media-review.ts';

test('embedded MP4 playback serves a seekable WebM with audio and leaves the original intact', async t => {
  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  if (spawnSync(ffmpeg, ['-version'], {windowsHide:true}).error) return t.skip('FFmpeg unavailable');
  const workspace = await mkdtemp(path.join(tmpdir(), 'a2swe-playback-'));
  const service = new MediaReviewService(workspace);
  const relative = 'projects/demo/renders/edition/test.mp4';
  const file = path.join(workspace, relative);
  try {
    await mkdir(path.dirname(file), {recursive:true});
    await mkdir(path.join(workspace,'projects/demo/canonical'), {recursive:true});
    await writeFile(path.join(workspace,'projects/demo/canonical/domain-pack.json'), '{}');
    const source = spawnSync(ffmpeg, ['-v','error','-f','lavfi','-i','color=blue:s=160x90:r=10',
      '-f','lavfi','-i','anullsrc=r=48000:cl=mono','-t','1','-c:v','libx264','-c:a','aac',file], {windowsHide:true});
    assert.equal(source.status, 0, source.stderr.toString());
    const original = await readFile(file);
    await writeFile(path.join(path.dirname(file),'test.vtt'),
      'WEBVTT\n\n00:00:00.300 --> 00:00:00.600\nDana Park said, “Start today.”\n');
    const {mediaUrl,reviewId,state} = await service.open({projectId:'demo',path:relative,announce:false});
    assert.equal(state.media?.fps, 10);
    assert.equal(state.media?.frames, 10);
    const edit = [{start:6,end:10},{start:0,end:3}];
    await assert.rejects(service.renderCut(reviewId,edit,'unknown',false,'not-a-track'),/Voice track/);
    if (process.env.GEN_AUDIO_STUDIO_TEST==='1') {
      const catalog = await service.voice(reviewId,'catalog',{});
      assert.ok(catalog.tools?.some(t=>t.id==='livekit'));
      assert.equal(catalog.tools?.some(t=>/pocket/i.test(t.label)),false);
      await assert.rejects(service.voice(reviewId,'kokoro',{text:'Dana Park said, “Start today.”'}),/named_video_quote/);
      await assert.rejects(service.voice(reviewId,'silero',{start:-1,end:2}),/Invalid frame range/);
      const analysis = await service.voice(reviewId,'silero',{start:0,end:10});
      assert.deepEqual((analysis as {segments?:unknown[]}).segments,[]);
      const voice = await service.voice(reviewId,'kokoro',{text:'Ready.'});
      assert.ok('url' in voice && 'id' in voice && 'path' in voice);
      const wave = await fetch(voice.url,{headers:{'sec-fetch-dest':'audio'}});
      assert.equal(wave.headers.get('content-type'),'audio/wav');
      assert.ok((await wave.arrayBuffer()).byteLength>44);
      const dub = await service.renderCut(reviewId,edit,'narrated',false,voice.id);
      assert.equal(dub.frames,7);
      assert.equal(dub.hasAudio,true);
      const pcm = spawnSync(ffmpeg,['-v','error','-i',path.join(workspace,dub.path),'-map','0:a','-f','s16le','pipe:1'],{windowsHide:true});
      assert.equal(pcm.status,0);
      assert.ok(pcm.stdout.some(byte=>byte!==0));
      await writeFile(path.join(workspace,voice.path),'modified');
      await assert.rejects(service.renderCut(reviewId,edit,'changed',false,voice.id),/Voice track/);
    }
    const cut = await service.renderCut(reviewId,edit,'highlights',false);
    assert.equal(cut.frames,7);
    assert.equal(cut.hasAudio,true);
    assert.equal(cut.path,'projects/demo/renders/framegen/highlights.mp4');
    assert.ok((await service.list('demo')).items.some(item => item.path === cut.path));
    await assert.rejects(service.renderCut(reviewId,[{start:3,end:6}],'attributed',false), /named_video_quote/);
    const silent = await service.renderCut(reviewId,[{start:1,end:3},{start:6,end:9}],'silent',true);
    assert.equal(silent.frames,5);
    assert.equal(silent.hasAudio,false);
    await assert.rejects(service.renderCut(reviewId,edit,'highlights',true), /already exists/);
    await assert.rejects(service.renderCut(reviewId,edit,'../escape',false), /file name/);
    await assert.rejects(service.renderCut(reviewId,[{start:0,end:11}],'bad',false), /Invalid frame range/);
    await assert.rejects(service.renderCut(reviewId,[{start:3,end:2}],'bad',false), /Invalid frame range/);
    assert.ok(mediaUrl);
    const headers = {'sec-fetch-dest':'video'};
    const [full, part] = await Promise.all([
      fetch(mediaUrl, {headers}), fetch(mediaUrl, {headers:{...headers,range:'bytes=4-15'}})
    ]);
    assert.equal(full.headers.get('content-type'), 'video/webm');
    const bytes = Buffer.from(await full.arrayBuffer());
    const decode = spawnSync(ffmpeg, ['-v','error','-i','pipe:0','-map','0:v','-map','0:a','-f','null','-'],
      {input:bytes,windowsHide:true});
    assert.equal(decode.status, 0, decode.stderr.toString());
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('content-range'), `bytes 4-15/${bytes.length}`);
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), bytes.subarray(4,16));
    const tail = await fetch(mediaUrl, {headers:{...headers,range:'bytes=-16'}});
    assert.deepEqual(Buffer.from(await tail.arrayBuffer()), bytes.subarray(-16));
    const head = await fetch(mediaUrl, {method:'HEAD',headers});
    assert.equal(head.headers.get('content-length'), String(bytes.length));
    const raw = await fetch(mediaUrl, {headers:{accept:'video/mp4'}});
    assert.equal(raw.headers.get('content-type'), 'video/mp4');
    assert.deepEqual(Buffer.from(await raw.arrayBuffer()), original);
    const item = (await service.projectLibrary('demo')).items.find(item => item.path === relative);
    assert.ok(item?.previewUrl);
    const inline = await fetch(item.previewUrl, {headers});
    assert.equal(inline.headers.get('content-type'), 'video/webm');
    assert.deepEqual(Buffer.from(await inline.arrayBuffer()), bytes);
    const download = await fetch(item.url, {headers});
    assert.match(download.headers.get('content-disposition')!, /^attachment/);
    assert.equal(download.headers.get('content-type'), 'video/mp4');
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), original);
    assert.deepEqual(await readFile(file), original);
  } finally {
    await service.close();
    await rm(workspace, {recursive:true,force:true});
  }
});

test('scoped Media/Studio list leads with exact current narrative movies and never recursively walks stale runs, frame caches or sibling projects',async()=>{
  const workspace=await mkdtemp(path.join(tmpdir(),'a2swe-scoped-review-'));
  const id='Customers/A',project=path.join(workspace,'projects',id),run='1'.repeat(64),oldRun='2'.repeat(64);
  const service=new MediaReviewService(workspace);
  async function put(relative:string,content:string){const file=path.join(project,relative);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,content);return file;}
  try{
    await put('canonical/domain-pack.json','{}');
    const variants=[];
    for(const variant of ['classic','character','hybrid']){
      const prefix=`release/variants/${variant}/${run}/`;
      await put(prefix+'mp4/movie.mp4','same-movie-bytes');
      await put(prefix+'captions.vtt',`WEBVTT\n\n00:00:00.000 --> 00:00:03.000\n${variant} caption\n`);
      await put(prefix+'thumbnail.png','thumbnail fixture');
      await put(`release/variants/${variant}/${oldRun}/mp4/movie.mp4`,'old run');
      await put(prefix+'internal-sample.mp4','internal sample');
      variants.push({id:variant,status:'ready',formats:{mp4:{path:prefix+'mp4/movie.mp4',sha256:'a'.repeat(64),bytes:16}},captions:prefix+'captions.vtt',contactSheet:prefix+'thumbnail.png',claimIds:[],sourceIds:[],evidenceDigest:'b'.repeat(64)});
    }
    await put('release/variant-parity.json',JSON.stringify({schemaVersion:'1.0.0',runId:run,status:'ready',variants,decisions:[]}));
    await put('release/outputs/remotion/dist/render.mp4','same-movie-bytes');
    await put('release/outputs/remotion/index.html','<html>Studio source</html>');
    await put('release/parity-manifest.json',JSON.stringify({releaseDigest:'c'.repeat(64),outputs:[{path:'outputs/remotion/dist/render.mp4',format:'remotion'}]}));
    await put('renders/revision-01/revision.json',JSON.stringify({number:1,status:'accepted',outputs:[{path:'edition.mp4',role:'video'}]}));
    await put('renders/revision-01/edition.mp4','marked edition source');
    await put('renders/revision-01/edition.vtt','WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nRevision caption\n');
    await put('media/authored-source.mp4','authored source media');
    await put('renders/legacy-edition/briefing.mp4','legacy finished render');
    await put('release/duplicate-legacy.mp4','legacy finished render');
    for(const relative of ['renders/shot-cache/hash/sample.mp4','renders/character/old/picture/frames/0001.png','renders/classic/old/diagnostic.mp4','.cache/hidden.mp4','assets/characters/pack/frames/0001.png','media/cache/preview.mp4'])await put(relative,'internal fixture');
    await mkdir(path.join(workspace,'projects/Customers/B'),{recursive:true});await writeFile(path.join(workspace,'projects/Customers/B/private.mp4'),'sibling project');
    // The previous implementation invokes this broad walker before it reaches final files.
    (service as any).walkFiles=async()=>{throw new Error('broad_walk_forbidden_in_scoped_list');};
    const list=await service.list(id),videos=list.items.filter(item=>item.kind==='video');
    assert.deepEqual(videos.slice(0,3).map(item=>item.title).sort(),['Character Story','Classic A2SWE','Hybrid']);
    assert.equal(videos.filter(item=>item.tags?.includes('Narrative')).length,3,'distinct variants remain independently visible even when bytes match');
    assert.ok(videos.filter(item=>item.tags?.includes('Narrative')).every(item=>item.path.includes(run)&&item.hasSubtitles));
    assert.ok(videos.some(item=>item.title.includes('Revision 01')&&item.hasSubtitles));
    assert.ok(videos.some(item=>item.path.endsWith('media/authored-source.mp4')));
    assert.ok(videos.some(item=>item.path.endsWith('renders/legacy-edition/briefing.mp4')));
    assert.ok(!videos.some(item=>item.path.endsWith('release/duplicate-legacy.mp4')),'loose authored render history wins over a duplicate release copy');
    assert.equal(videos.length,6);
    assert.ok(list.items.some(item=>item.kind==='studio'&&item.path===`projects/${id}/release/outputs/remotion`));
    assert.ok(list.items.every(item=>item.path.startsWith(`projects/${id}/`)));
    assert.ok(list.items.every(item=>!item.path.includes(oldRun)&&!/cache|frames|internal-sample|diagnostic/.test(item.path)));
  }finally{await service.close();await rm(workspace,{recursive:true,force:true});}
});
