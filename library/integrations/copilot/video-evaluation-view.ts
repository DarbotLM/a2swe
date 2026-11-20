import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {sha256File} from '../../../packages/core/src/canonical.ts';
import {containedNarrativePath} from '../../../packages/core/src/narrative-paths.ts';
import type {VideoContextManifest,VideoEvaluationView} from './video-context.types.ts';

export async function readVideoEvaluation(root:string,context:VideoContextManifest):Promise<VideoEvaluationView|undefined> {
  const file=await containedNarrativePath(root,path.join(root,'intake/video-context',context.contextId,'evaluation.json'),'evaluation_path_outside_project');
  let raw:string;
  try {if((await stat(file)).size>8*1024*1024)throw new Error('evaluation_too_large');raw=await readFile(file,'utf8');}
  catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return;throw error;}
  const report=JSON.parse(raw) as VideoEvaluationView;
  if(!/^[a-f0-9]{64}$/.test(report.sourceSha256)||!/^[a-f0-9]{64}$/.test(report.transcriptSha256))throw new Error('invalid_evaluation_digest');
  const manifest=await containedNarrativePath(root,path.join(root,context.artifacts.manifest),'evaluation_manifest_outside_project');
  if(report.contextId!==context.contextId||report.projectId!==context.projectId||report.sourceSha256!==context.source.sha256||
    report.manifestSha256!==await sha256File(manifest))throw new Error('evaluation_stale_source_manifest');
  const transcript=await containedNarrativePath(root,path.resolve(root,report.transcriptPath),'evaluation_transcript_outside_project');
  if(report.transcriptSha256!==await sha256File(transcript))throw new Error('evaluation_stale_transcript');
  if(context.source.path){const source=await containedNarrativePath(root,path.resolve(root,context.source.path),'evaluation_source_outside_project');
    if(await sha256File(source)!==report.sourceSha256)throw new Error('evaluation_stale_source');}
  for(const frame of context.frames){const image=await containedNarrativePath(root,path.resolve(root,frame.path),'evaluation_frame_outside_project');
    if(await sha256File(image)!==frame.sha256)throw new Error('evaluation_stale_frame');}
  if(!Array.isArray(report.segments)||report.segments.length>10000||!Array.isArray(report.gates)||!report.metrics||
    report.segments.some(s=>!Number.isFinite(s.startSeconds)||!Number.isFinite(s.endSeconds)||s.startSeconds<0||s.endSeconds<=s.startSeconds||
      typeof s.text!=='string'||!Array.isArray(s.tags)||s.tags.some(t=>typeof t!=='string')))
    throw new Error('invalid_video_evaluation_report');
  return report;
}
