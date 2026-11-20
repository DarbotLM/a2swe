import {readFile, writeFile, rename, rm, realpath,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {digest, sha256File} from './canonical.ts';
import {embedTexts, cosine, semanticModel} from './semantic.ts';
import type {VideoContextManifest} from '../../../library/integrations/copilot/video-context.types.ts';

export interface TranscriptSegment {id:string; startSeconds:number; endSeconds:number; text:string; reviewRequired:boolean}
export interface VideoTranscript {sourceSha256:string; durationSeconds:number; origin:string; humanReviewed:boolean; segments:TranscriptSegment[]}
export interface SemanticSegment extends TranscriptSegment {
  tags:string[]; sourceIds:string[]; selected:boolean; nearestFrameSha256?:string; frameDistanceSeconds?:number;
  visualEvidence?:Array<{frameSha256:string;timestampSeconds:number;text:string}>;
  tagProvenance?:{transcript:string[];visibleText:string[]};
}
export const VIDEO_TAGS: Record<string, string[]> = {
  'copilot':['copilot','co-pilot'], 'agents':['agent','agents','agentic'],
  'development':['code','coding','developer','github'], 'data':['data','fabric','database','sharepoint'],
  'governance':['governance','security','permission','compliance','purview','identity'],
  'deployment':['deploy','deployment','production','preview','available','availability'],
  'evaluation':['evaluate','evaluation','evals','grader','graders','test','testing','benchmark','measure'],
  'lifecycle':['alm','git','source control','environment','solution','solutions'],
  'workflow':['workflow','automation','automate','process'], 'demonstration':['demo','demonstration','show you'],
  'action':['next step','get started','recommend','try','should'], 'limitations':['limitation','risk','cannot','not yet','challenge'],
};
export function tagText(text:string):string[] {
  return Object.entries(VIDEO_TAGS).filter(([,words])=>words.some(word=>new RegExp(`\\b${word}\\b`,'i').test(text))).map(([tag])=>tag);
}
/** BM25 complements embeddings for rare product terms and concrete lifecycle questions. */
export function lexicalRetrievalScores(texts:string[],query:string):number[] {
  const stop=new Set(['the','a','an','and','or','of','to','in','for','is','are','be','how','what','can','with','should','its','it']);
  const tokens=(s:string)=>(s.toLowerCase().match(/[a-z0-9]+/g)??[]).filter(t=>!stop.has(t));
  const docs=texts.map(tokens),average=docs.reduce((sum,d)=>sum+d.length,0)/Math.max(1,docs.length);
  const terms=[...new Set(tokens(query))];
  return docs.map(doc=>terms.reduce((score,term)=>{
    const frequency=doc.filter(t=>t===term).length;if(!frequency)return score;
    const count=docs.filter(d=>d.includes(term)).length;
    const idf=Math.log(1+(docs.length-count+0.5)/(count+0.5));
    return score+idf*frequency*2.2/(frequency+1.2*(0.25+0.75*doc.length/Math.max(1,average)));
  },0));
}
export function segmentTranscript(transcript:VideoTranscript, windowSeconds=45):SemanticSegment[] {
  if(!Number.isFinite(windowSeconds)||windowSeconds<1||windowSeconds>120||!Number.isFinite(transcript.durationSeconds)||transcript.durationSeconds<=0||transcript.durationSeconds>14400||!Array.isArray(transcript.segments)||!transcript.segments.length||transcript.segments.length>20000)
    throw new Error('invalid_transcript_duration_or_empty');
  const result:SemanticSegment[]=[];
  let previous=-1;
  const ids=new Set<string>();
  for(const row of transcript.segments) {
    if(!row.id||ids.has(row.id)||typeof row.text!=='string'||!row.text.trim()||row.text.length>20000||!Number.isFinite(row.startSeconds)||!Number.isFinite(row.endSeconds)||
      row.startSeconds<previous||row.startSeconds<0||row.endSeconds<=row.startSeconds||row.endSeconds>transcript.durationSeconds+1)
      throw new Error('invalid_transcript_segment');
    ids.add(row.id);previous=row.startSeconds;
    const last=result.at(-1);
    if(last&&row.endSeconds-last.startSeconds<=windowSeconds&&row.startSeconds-last.endSeconds<8) {
      last.endSeconds=Math.max(last.endSeconds,row.endSeconds);last.text+=' '+row.text.trim();last.sourceIds.push(row.id);
      last.reviewRequired ||= row.reviewRequired;last.tags=tagText(last.text);
    } else result.push({...row,id:`segment-${String(result.length+1).padStart(4,'0')}`,text:row.text.trim(),
      tags:tagText(row.text),sourceIds:[row.id],selected:false});
  }
  return result;
}

/** Diverse semantic exemplars, with temporal anchors and deterministic tie-breaking. */
export function selectSemanticSegments(segments:SemanticSegment[], vectors:Float32Array[], budget:number):number[] {
  if(!Number.isInteger(budget)||budget<2||budget>120||vectors.length!==segments.length||!segments.length||
    vectors.some(v=>!v.length||v.length!==vectors[0].length||Array.from(v).some(n=>!Number.isFinite(n))))
    throw new Error('invalid_semantic_selection');
  const count=Math.min(budget,segments.length),selected=new Set<number>();
  const duration=segments.at(-1)!.endSeconds;
  const anchors=Math.min(count,Math.ceil(duration/180));
  for(let i=0;i<anchors;i++){
    const candidates=segments.map((s,j)=>({s,j})).filter(({s})=>s.startSeconds>=i*duration/anchors&&s.startSeconds<(i+1)*duration/anchors);
    candidates.sort((a,b)=>(b.s.tags.length-(b.s.reviewRequired?1:0))-(a.s.tags.length-(a.s.reviewRequired?1:0))||a.j-b.j);
    if(candidates[0])selected.add(candidates[0].j);
  }
  while(selected.size<count) {
    let winner=-1,best=-Infinity;
    for(let i=0;i<segments.length;i++)if(!selected.has(i)) {
      const redundancy=Math.max(...[...selected].map(j=>cosine(vectors[i],vectors[j])));
      const covered=new Set([...selected].flatMap(j=>segments[j].tags));
      const newTags=segments[i].tags.filter(tag=>!covered.has(tag)).length;
      const score=0.45*(1-redundancy)+0.1*Math.min(5,segments[i].tags.length)+0.15*newTags-(segments[i].reviewRequired?0.15:0);
      if(score>best){best=score;winner=i;}
    }
    selected.add(winner);
  }
  return [...selected].sort((a,b)=>a-b);
}

export function evaluateSelection(segments:SemanticSegment[], selected:number[], duration:number) {
  if(!Number.isFinite(duration)||duration<=0||!segments.length||new Set(selected).size!==selected.length||selected.some(i=>!Number.isInteger(i)||i<0||i>=segments.length))
    throw new Error('invalid_evaluation_selection');
  const chosen=selected.map(i=>segments[i]),tags=new Set(segments.flatMap(s=>s.tags)),selectedTags=new Set(chosen.flatMap(s=>s.tags));
  const intervals=segments.map(s=>[s.startSeconds,s.endSeconds]).sort((a,b)=>a[0]-b[0]);
  let end=0,covered=0;
  for(const [start,stop] of intervals){covered+=Math.max(0,stop-Math.max(start,end));end=Math.max(end,stop);}
  const starts=[0,...chosen.map(s=>s.startSeconds).sort((a,b)=>a-b),duration];
  return {sourceSegmentCount:segments.length,selectedCount:chosen.length,reductionFraction:1-chosen.length/segments.length,
    transcriptTemporalCoverage:Math.min(1,covered/duration),tagCoverage:tags.size?selectedTags.size/tags.size:null,
    missingTags:[...tags].filter(tag=>!selectedTags.has(tag)),maxSelectionGapSeconds:Math.max(...starts.slice(1).map((t,i)=>t-starts[i])),
    uncertainSegmentCount:segments.filter(s=>s.reviewRequired).length,
    semanticAccuracy:{status:'pending',reason:'Requires an independently reviewed reference set; diversity and tag coverage are not accuracy.'},
    speechAccuracy:{status:'pending',reason:'No human reference transcript supplied; WER cannot be established.'}};
}

async function within(root:string,relative:string) {
  const actual=await realpath(path.resolve(root,relative));const rel=path.relative(await realpath(root),actual);
  if(rel.startsWith('..')||path.isAbsolute(rel))throw new Error('evaluation_path_outside_project');
  return actual;
}
export async function evaluateProjectVideo(root:string,contextPath:string,transcriptPath:string,budget=36) {
  root=await realpath(root);
  const contextFile=await within(root,contextPath),transcriptFile=await within(root,transcriptPath);
  if((await stat(contextFile)).size>16*1024*1024||(await stat(transcriptFile)).size>16*1024*1024)throw new Error('evaluation_input_too_large');
  const context=JSON.parse(await readFile(contextFile,'utf8')) as VideoContextManifest;
  if(!/^[a-f0-9]{64}$/.test(context.contextId)||!Array.isArray(context.frames)||context.frames.length>120)throw new Error('invalid_evaluation_context');
  const transcript=JSON.parse(await readFile(transcriptFile,'utf8')) as VideoTranscript;
  if(!context.source.path||context.source.sha256!==transcript.sourceSha256||
     await sha256File(await within(root,context.source.path))!==transcript.sourceSha256)
    throw new Error('evaluation_source_digest_mismatch');
  if(Math.abs((context.source.durationSeconds??0)-transcript.durationSeconds)>2)throw new Error('evaluation_duration_mismatch');
  if(transcript.origin!=='machine-transcription')throw new Error('unsupported_transcript_provenance');
  for(const frame of context.frames)if(await sha256File(await within(root,frame.path))!==frame.sha256)
    throw new Error('evaluation_frame_digest_mismatch');
  const segments=segmentTranscript(transcript);
  for(const segment of segments){
    segment.visualEvidence=context.frames.filter(f=>f.timestampSeconds>=segment.startSeconds&&f.timestampSeconds<=segment.endSeconds&&f.ocr.available&&f.ocr.text.trim())
      .map(f=>({frameSha256:f.sha256,timestampSeconds:f.timestampSeconds,text:f.ocr.text}));
    segment.tagProvenance={transcript:tagText(segment.text),visibleText:tagText(segment.visualEvidence.map(f=>f.text).join(' '))};
    segment.tags=[...new Set([...segment.tagProvenance.transcript,...segment.tagProvenance.visibleText])];
  }
  const retrievalTexts=segments.map(s=>s.visualEvidence?.length
    ? 'Visible text: '+s.visualEvidence.map(f=>f.text).join(' ').slice(0,600)+'\nMachine transcript: '+s.text : s.text);
  const vectors=await embedTexts(retrievalTexts);
  const selected=selectSemanticSegments(segments,vectors,budget);
  for(const [i,segment] of segments.entries()) {
    segment.selected=selected.includes(i);
    const middle=(segment.startSeconds+segment.endSeconds)/2;
    const frame=[...context.frames].sort((a,b)=>Math.abs(a.timestampSeconds-middle)-Math.abs(b.timestampSeconds-middle))[0];
    if(frame){segment.nearestFrameSha256=frame.sha256;segment.frameDistanceSeconds=Math.abs(frame.timestampSeconds-middle);}
  }
  const model=await semanticModel();
  let challengeEvaluation:unknown={status:'pending',reason:'No project evaluation/challenges.json reference set supplied.'};
  try {
    const challengeFile=await within(root,'evaluation/challenges.json');
    const challenges=JSON.parse(await readFile(challengeFile,'utf8')) as {sourceSha256:string;annotationBasis:string;cases:Array<{id:string;query:string;expectedWindowSeconds:[number,number];answerability:string}>};
    if(challenges.sourceSha256!==transcript.sourceSha256||!Array.isArray(challenges.cases)||!challenges.cases.length||challenges.cases.length>100)
      throw new Error('invalid_video_challenge_set');
    const queryVectors=await embedTexts(challenges.cases.map(c=>{
      if(!c.id||typeof c.query!=='string'||!c.query.trim()||!Array.isArray(c.expectedWindowSeconds)||c.expectedWindowSeconds.length!==2||
        !c.expectedWindowSeconds.every(Number.isFinite)||c.expectedWindowSeconds[0]<0||c.expectedWindowSeconds[1]<=c.expectedWindowSeconds[0]||
        c.expectedWindowSeconds[1]>transcript.durationSeconds)throw new Error('invalid_video_challenge_case');
      return c.query;
    }));
    const cases=challenges.cases.map((c,i)=>{
      const lexical=lexicalRetrievalScores(retrievalTexts,c.query);
      const semanticOrder=segments.map((_,j)=>j).sort((a,b)=>cosine(queryVectors[i],vectors[b])-cosine(queryVectors[i],vectors[a])||a-b);
      const lexicalOrder=segments.map((_,j)=>j).sort((a,b)=>lexical[b]-lexical[a]||a-b);
      const top=segments.map((s,j)=>({segmentId:s.id,startSeconds:s.startSeconds,endSeconds:s.endSeconds,
        score:1/(60+semanticOrder.indexOf(j)+1)+1/(60+lexicalOrder.indexOf(j)+1),
        semanticScore:cosine(queryVectors[i],vectors[j]),lexicalScore:lexical[j]}))
        .sort((a,b)=>b.score-a.score||a.startSeconds-b.startSeconds).slice(0,3);
      return {...c,top,hitAt3:top.some(s=>s.startSeconds<c.expectedWindowSeconds[1]&&s.endSeconds>c.expectedWindowSeconds[0])};
    });
    challengeEvaluation={status:'measured',referenceSha256:await sha256File(challengeFile),annotationBasis:challenges.annotationBasis,
      retrievalMethod:'Reciprocal rank fusion of pinned sentence embeddings and BM25 (k=60)',
      recallAt3:cases.filter(c=>c.hitAt3).length/cases.length,cases,
      limitation:'Project-specific retrieval checks; not independently reviewed semantic accuracy or answer correctness.'};
  } catch(error) {if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  const report={schemaVersion:'1.0.0',projectId:context.projectId,contextId:context.contextId,
    manifestSha256:await sha256File(contextFile),transcriptSha256:await sha256File(transcriptFile),sourceSha256:transcript.sourceSha256,
    transcriptPath:path.relative(root,transcriptFile).replaceAll('\\','/'),
    engine:{method:'temporal anchors plus semantic maximum-marginal-diversity',modelId:model.id,revision:model.revision,
      tags:'Versioned lexical taxonomy; observed terms, not verified product capabilities',taxonomyDigest:digest(VIDEO_TAGS),
      evidenceFusion:'Timestamp-contained OCR (up to 600 characters) followed by machine transcript; full originals retained separately.',maxEmbeddingTokens:model.maxTokens},
    reviewStatus:'needs-editorial-review',metrics:evaluateSelection(segments,selected,transcript.durationSeconds),challengeEvaluation,
    gates:[{id:'source-integrity',status:'passed'},{id:'frame-integrity',status:'passed'},
      {id:'yumlog-receipts',status:context.frames.length&&context.frames.every(f=>f.yumlog.verified)?'passed':'blocked'},
      {id:'editorial-grounding',status:'pending'},{id:'reference-transcript',status:'pending'}],segments};
  const out=path.join(await within(root,path.join('intake','video-context',context.contextId)),'evaluation.json');
  const staging=out+'.'+randomUUID()+'.tmp';
  try {
    await writeFile(staging,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    await rename(staging,out);
  } finally {await rm(staging,{force:true});}
  return {output:out,metrics:report.metrics,gates:report.gates};
}
