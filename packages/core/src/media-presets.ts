import {readFileSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {voiceRegistry,type SpeechEngine,type VoiceRegistry} from './voice-registry.ts';

export type AudioCodec='aac'|'libopus'|'libmp3lame'|'flac'|'pcm_s16le';
export type AudioContainer='mp4'|'m4a'|'opus'|'mp3'|'wav'|'flac';
export type PipelineStageName='script'|'voice'|'render'|'mix'|'encode'|'review';
export interface DurationPreset{id:string;seconds:number;label:string}
export interface FrameRatePreset{id:string;numerator:number;denominator:number}
export interface ResolutionPreset{id:string;width:number;height:number}
export interface AudioDeliveryPreset{id:string;sampleRate:number;channels:number}
export interface AudioProfilePreset{id:string;label:string;use:'narration'|'podcast'|'voice-memo'|'music-bed';
  integratedLufs:number;truePeakDbtp:number;loudnessRangeLu:number;delivery:string;codec:AudioCodec;bitrateKbps?:number;container:AudioContainer;agent?:string}
export interface VideoProfilePreset{id:string;label:string;codec:'hevc'|'h264';encoder:'libx265'|'libx264';crf:number;preset:string;
  pixelFormat:'yuv420p';maxBitrateKbps:number;bufferKbps:number;tag?:'hvc1';profile?:'high'|'main'}
export interface CaptionStylePreset{id:string;label:string;fontFamily:string;fontSizePx:number;primaryColor:string;outlineColor:string;outlinePx:number;
  box:boolean;position:'bottom'|'top';marginVerticalPx:number;maxCharsPerLine:number;maxLines:number}
export type PipelineStage=
  |{stage:'script';wordsPerMinute:{minimum:number;maximum:number}}
  |{stage:'voice';agents:string[];audioProfile:string}
  |{stage:'render';resolution:string;frameRate:string}
  |{stage:'mix';audioProfile:string;musicBed?:string}
  |{stage:'encode';audioProfile:string;videoProfile?:string;captionStyle?:string}
  |{stage:'review';workflow:string};
export interface PipelinePreset{id:string;label:string;defaultDuration:string;stages:PipelineStage[]}
export interface AgentPreset{id:string;displayName:string;genAudioVoiceId:string;engine:SpeechEngine;g2p:'misaki.en-us';
  speed:number;blend:{voiceId:string;weight:number}[];a2sweAgent:string}
export type AsrModel='tiny.en'|'base.en'|'small.en'|'medium.en';
export interface ReviewWorkflowPreset{id:string;label:string;asrModel:AsrModel;maxWordErrorRate:number;maxSamplePeakDbfs:number;maxClippedSamples:number;
  silence:{thresholdDb:number;minimumSeconds:number;maxInternalSeconds:number;maxLeadingSeconds:number;maxTrailingSeconds:number};
  loudnessToleranceLu:number;durationTolerance:number;voiceDistinctness:{maxBlendSimilarity:number;minMedianF0SeparationHz:number}}
export interface MediaPresetCatalog {
  schemaVersion:string; catalogId:string;
  durationPresets:DurationPreset[];frameRatePresets:FrameRatePreset[];resolutionPresets:ResolutionPreset[];audioPresets:AudioDeliveryPreset[];
  audioProfiles:AudioProfilePreset[];videoProfiles:VideoProfilePreset[];captionStyles:CaptionStylePreset[];
  pipelinePresets:PipelinePreset[];agentPresets:AgentPreset[];reviewWorkflows:ReviewWorkflowPreset[];
  defaults:{duration:string;frameRate:string;resolution:string;audio:string;audioProfile:string;videoProfile:string;captionStyle:string;pipeline:string;agent:string;reviewWorkflow:string};
  semantics:Record<string,string>;
}

export const MEDIA_PRESET_CATEGORIES={duration:'durationPresets',frameRate:'frameRatePresets',resolution:'resolutionPresets',audio:'audioPresets',
  audioProfile:'audioProfiles',videoProfile:'videoProfiles',captionStyle:'captionStyles',pipeline:'pipelinePresets',agent:'agentPresets',reviewWorkflow:'reviewWorkflows'} as const;
export type MediaPresetCategory=keyof typeof MEDIA_PRESET_CATEGORIES;
const STAGE_ORDER:PipelineStageName[]=['script','voice','render','mix','encode','review'];
const ENCODER_PRESETS=['ultrafast','superfast','veryfast','faster','fast','medium','slow','slower','veryslow'];
const CODEC_CONTAINERS:Record<AudioCodec,AudioContainer[]>={aac:['mp4','m4a'],libopus:['opus'],libmp3lame:['mp3'],flac:['flac'],pcm_s16le:['wav']};
const LOSSLESS=new Set<AudioCodec>(['flac','pcm_s16le']);
const OPUS_RATES=[8000,12000,16000,24000,48000],MP3_RATES=[32000,44100,48000];
const KOKORO_ENGINES:SpeechEngine[]=['kokoro_onnx','kokoro'];

const fail=(message:string):never=>{throw new Error(`invalid_media_presets: ${message}`);};
const finite=(v:unknown,min:number,max:number,where:string)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail(`${where} must be a number in [${min}, ${max}]`);};
const integer=(v:unknown,min:number,max:number,where:string)=>{finite(v,min,max,where);if(!Number.isInteger(v))fail(`${where} must be an integer`);};
const text=(v:unknown,where:string)=>{if(typeof v!=='string'||!v.trim())fail(`${where} must be a non-empty string`);};
const oneOf=(v:unknown,allowed:readonly unknown[],where:string)=>{if(!allowed.includes(v))fail(`${where} must be one of ${allowed.join(', ')}`);};
const onlyKeys=(o:object,keys:string[],where:string)=>{for(const k of Object.keys(o))if(!keys.includes(k))fail(`${where} has unknown field ${k}`);};

/**
 * Validates every preset value and every cross reference: delivery formats, codec/container/sample-rate compatibility,
 * pipeline stage order and references, and agent blends against library/assets/speech/voice-profiles.json.
 */
export function validateMediaPresetCatalog(value:unknown,registry:VoiceRegistry=voiceRegistry()):MediaPresetCatalog{
  const c=value as MediaPresetCatalog;
  if(!c||typeof c!=='object')fail('catalog must be an object');
  if(!/^1\.\d+\.\d+$/.test(String(c.schemaVersion)))fail('schemaVersion must be 1.x.y');
  text(c.catalogId,'catalogId');
  const ids=new Map<string,Set<string>>();
  for(const [category,key] of Object.entries(MEDIA_PRESET_CATEGORIES)){
    const list=(c as unknown as Record<string,{id:string}[]>)[key];
    if(!Array.isArray(list)||!list.length)fail(`${key} must be a non-empty array`);
    const seen=new Set<string>();
    for(const item of list){text(item?.id,`${key}[].id`);if(seen.has(item.id))fail(`${key} duplicates ${item.id}`);seen.add(item.id);}
    ids.set(category,seen);
  }
  const ref=(category:MediaPresetCategory,id:unknown,where:string)=>{if(typeof id!=='string'||!ids.get(category)!.has(id))fail(`${where} references unknown ${category} ${String(id)}`);};
  for(const d of c.durationPresets){integer(d.seconds,1,7200,`duration ${d.id}`);text(d.label,`duration ${d.id} label`);}
  for(const f of c.frameRatePresets){integer(f.numerator,1,240000,`frameRate ${f.id}`);integer(f.denominator,1,1001,`frameRate ${f.id}`);}
  for(const r of c.resolutionPresets){integer(r.width,16,7680,`resolution ${r.id}`);integer(r.height,16,7680,`resolution ${r.id}`);if(r.width%2||r.height%2)fail(`resolution ${r.id} must have even dimensions for yuv420p`);}
  for(const a of c.audioPresets){oneOf(a.sampleRate,[8000,12000,16000,22050,24000,32000,44100,48000,88200,96000],`audio ${a.id} sampleRate`);oneOf(a.channels,[1,2],`audio ${a.id} channels`);}
  for(const p of c.audioProfiles){
    const w=`audioProfile ${p.id}`;onlyKeys(p,['id','label','use','integratedLufs','truePeakDbtp','loudnessRangeLu','delivery','codec','bitrateKbps','container','agent'],w);
    text(p.label,w);oneOf(p.use,['narration','podcast','voice-memo','music-bed'],`${w} use`);
    finite(p.integratedLufs,-70,-5,`${w} integratedLufs`);finite(p.truePeakDbtp,-9,0,`${w} truePeakDbtp`);finite(p.loudnessRangeLu,1,20,`${w} loudnessRangeLu`);
    ref('audio',p.delivery,w);oneOf(p.codec,Object.keys(CODEC_CONTAINERS),`${w} codec`);oneOf(p.container,CODEC_CONTAINERS[p.codec],`${w} container`);
    if(LOSSLESS.has(p.codec)){if(p.bitrateKbps!==undefined)fail(`${w} lossless codec takes no bitrateKbps`);}else integer(p.bitrateKbps,16,512,`${w} bitrateKbps`);
    const delivery=c.audioPresets.find(a=>a.id===p.delivery)!;
    if(p.codec==='libopus')oneOf(delivery.sampleRate,OPUS_RATES,`${w} opus sample rate`);
    if(p.codec==='libmp3lame')oneOf(delivery.sampleRate,MP3_RATES,`${w} mp3 sample rate`);
    if(p.use==='music-bed'){if(p.agent!==undefined)fail(`${w} music beds carry no voice`);}else ref('agent',p.agent,w);
  }
  for(const v of c.videoProfiles){
    const w=`videoProfile ${v.id}`;onlyKeys(v,['id','label','codec','encoder','crf','preset','pixelFormat','maxBitrateKbps','bufferKbps','tag','profile'],w);text(v.label,w);
    oneOf(v.codec,['hevc','h264'],`${w} codec`);if((v.codec==='hevc')!==(v.encoder==='libx265')||!['libx265','libx264'].includes(v.encoder))fail(`${w} encoder must be libx265 for hevc and libx264 for h264`);
    integer(v.crf,0,51,`${w} crf`);oneOf(v.preset,ENCODER_PRESETS,`${w} preset`);oneOf(v.pixelFormat,['yuv420p'],`${w} pixelFormat`);
    integer(v.maxBitrateKbps,100,200000,`${w} maxBitrateKbps`);integer(v.bufferKbps,v.maxBitrateKbps,400000,`${w} bufferKbps`);
    if(v.codec==='hevc'){if(v.tag!=='hvc1')fail(`${w} hevc in mp4 needs tag hvc1`);if(v.profile!==undefined)fail(`${w} hevc profile is not configurable`);}
    else{if(v.tag!==undefined)fail(`${w} h264 takes no tag`);oneOf(v.profile,['high','main'],`${w} profile`);}
  }
  for(const s of c.captionStyles){
    const w=`captionStyle ${s.id}`;onlyKeys(s,['id','label','fontFamily','fontSizePx','primaryColor','outlineColor','outlinePx','box','position','marginVerticalPx','maxCharsPerLine','maxLines'],w);
    text(s.label,w);if(!/^[A-Za-z0-9 ]{1,64}$/.test(s.fontFamily))fail(`${w} fontFamily must be a plain family name`);
    integer(s.fontSizePx,12,200,`${w} fontSizePx`);for(const k of ['primaryColor','outlineColor'] as const)if(!/^#[0-9A-F]{6}$/.test(s[k]))fail(`${w} ${k} must be #RRGGBB`);
    integer(s.outlinePx,0,12,`${w} outlinePx`);if(typeof s.box!=='boolean')fail(`${w} box must be boolean`);oneOf(s.position,['bottom','top'],`${w} position`);
    integer(s.marginVerticalPx,0,600,`${w} marginVerticalPx`);integer(s.maxCharsPerLine,16,80,`${w} maxCharsPerLine`);integer(s.maxLines,1,3,`${w} maxLines`);
  }
  const knownVoices=new Set(registry.profiles.filter(p=>p.kind===undefined||p.kind==='stock').map(p=>p.id));
  for(const a of c.agentPresets){
    const w=`agentPreset ${a.id}`;onlyKeys(a,['id','displayName','genAudioVoiceId','engine','g2p','speed','blend','a2sweAgent'],w);
    text(a.displayName,w);text(a.a2sweAgent,`${w} a2sweAgent`);oneOf(a.engine,KOKORO_ENGINES,`${w} engine`);oneOf(a.g2p,['misaki.en-us'],`${w} g2p`);
    if(!new RegExp(`^${a.engine}\\.agent-[a-z0-9-]+$`).test(a.genAudioVoiceId))fail(`${w} genAudioVoiceId must be ${a.engine}.agent-<slug>`);
    finite(a.speed,0.5,2,`${w} speed`);if(!Array.isArray(a.blend)||!a.blend.length)fail(`${w} blend must be non-empty`);
    let total=0;for(const b of a.blend){if(!knownVoices.has(b.voiceId))fail(`${w} blend voice ${b.voiceId} is not a stock Kokoro voice in voice-profiles.json`);finite(b.weight,0.01,1,`${w} blend weight`);total+=b.weight;}
    if(Math.abs(total-1)>1e-6)fail(`${w} blend weights must sum to 1`);
    {
      const agent=registry.agents[a.a2sweAgent];if(!agent)fail(`${w} a2sweAgent ${a.a2sweAgent} is not in voice-profiles.json agents`);
      const profile=registry.profiles.find(p=>p.id===agent.profileId);
      const same=(profile?.blend??[]).length===a.blend.length&&a.blend.every(b=>profile!.blend!.some(x=>x.voiceId===b.voiceId&&Math.abs(x.weight-b.weight)<1e-6));
      if(!same)fail(`${w} blend differs from voice-profiles.json profile ${agent.profileId}`);
      if(Math.abs((profile!.speed??1)-a.speed)>1e-6)fail(`${w} speed differs from voice-profiles.json profile ${agent.profileId}`);
      if((agent.engine??'kokoro_onnx')!==a.engine)fail(`${w} engine differs from voice-profiles.json agent ${a.a2sweAgent}`);
    }
  }
  for(const r of c.reviewWorkflows){
    const w=`reviewWorkflow ${r.id}`;onlyKeys(r,['id','label','asrModel','maxWordErrorRate','maxSamplePeakDbfs','maxClippedSamples','silence','loudnessToleranceLu','durationTolerance','voiceDistinctness'],w);text(r.label,w);oneOf(r.asrModel,['tiny.en','base.en','small.en','medium.en'],`${w} asrModel`);
    finite(r.maxWordErrorRate,0,0.5,`${w} maxWordErrorRate`);finite(r.maxSamplePeakDbfs,-12,0,`${w} maxSamplePeakDbfs`);integer(r.maxClippedSamples,0,1000,`${w} maxClippedSamples`);
    const s=r.silence;if(!s)fail(`${w} silence missing`);onlyKeys(s,['thresholdDb','minimumSeconds','maxInternalSeconds','maxLeadingSeconds','maxTrailingSeconds'],`${w} silence`);
    finite(s.thresholdDb,-90,-20,`${w} silence.thresholdDb`);finite(s.minimumSeconds,0.05,5,`${w} silence.minimumSeconds`);
    for(const k of ['maxInternalSeconds','maxLeadingSeconds','maxTrailingSeconds'] as const)finite(s[k],s.minimumSeconds,30,`${w} silence.${k}`);
    finite(r.loudnessToleranceLu,0.1,6,`${w} loudnessToleranceLu`);finite(r.durationTolerance,0.01,0.5,`${w} durationTolerance`);
    const v=r.voiceDistinctness;if(!v)fail(`${w} voiceDistinctness missing`);onlyKeys(v,['maxBlendSimilarity','minMedianF0SeparationHz'],`${w} voiceDistinctness`);
    finite(v.maxBlendSimilarity,0,1,`${w} maxBlendSimilarity`);finite(v.minMedianF0SeparationHz,0,200,`${w} minMedianF0SeparationHz`);
  }
  const profileById=new Map(c.audioProfiles.map(p=>[p.id,p]));
  for(const p of c.pipelinePresets){
    const w=`pipeline ${p.id}`;onlyKeys(p,['id','label','defaultDuration','stages'],w);text(p.label,w);ref('duration',p.defaultDuration,w);
    if(!Array.isArray(p.stages))fail(`${w} stages missing`);
    const names=p.stages.map(s=>s.stage);let last=-1;
    for(const name of names){const i=STAGE_ORDER.indexOf(name);if(i<=last)fail(`${w} stages must be unique and ordered ${STAGE_ORDER.join(' > ')}`);last=i;}
    for(const required of ['script','voice','encode','review'] as const)if(!names.includes(required))fail(`${w} needs a ${required} stage`);
    const hasRender=names.includes('render');
    for(const s of p.stages){
      const sw=`${w} ${s.stage}`;
      if(s.stage==='script'){onlyKeys(s,['stage','wordsPerMinute'],sw);integer(s.wordsPerMinute?.minimum,60,240,`${sw} wordsPerMinute.minimum`);integer(s.wordsPerMinute.maximum,s.wordsPerMinute.minimum,260,`${sw} wordsPerMinute.maximum`);}
      if(s.stage==='voice'){onlyKeys(s,['stage','agents','audioProfile'],sw);if(!Array.isArray(s.agents)||!s.agents.length||new Set(s.agents).size!==s.agents.length)fail(`${sw} agents must be unique and non-empty`);
        for(const a of s.agents)ref('agent',a,sw);ref('audioProfile',s.audioProfile,sw);if(profileById.get(s.audioProfile)!.use==='music-bed')fail(`${sw} voice cannot use a music-bed profile`);}
      if(s.stage==='render'){onlyKeys(s,['stage','resolution','frameRate'],sw);ref('resolution',s.resolution,sw);ref('frameRate',s.frameRate,sw);}
      if(s.stage==='mix'){onlyKeys(s,['stage','audioProfile','musicBed'],sw);ref('audioProfile',s.audioProfile,sw);
        if(s.musicBed!==undefined){ref('audioProfile',s.musicBed,sw);if(profileById.get(s.musicBed)!.use!=='music-bed')fail(`${sw} musicBed must be a music-bed profile`);}}
      if(s.stage==='encode'){onlyKeys(s,['stage','audioProfile','videoProfile','captionStyle'],sw);ref('audioProfile',s.audioProfile,sw);
        if(hasRender){ref('videoProfile',s.videoProfile,sw);if(!['aac'].includes(profileById.get(s.audioProfile)!.codec))fail(`${sw} video delivery in mp4 needs an aac audio profile`);if(s.captionStyle!==undefined)ref('captionStyle',s.captionStyle,sw);}
        else if(s.videoProfile!==undefined||s.captionStyle!==undefined)fail(`${sw} audio-only pipelines take no videoProfile or captionStyle`);}
      if(s.stage==='review'){onlyKeys(s,['stage','workflow'],sw);ref('reviewWorkflow',s.workflow,sw);}
    }
  }
  const d=c.defaults;if(!d)fail('defaults missing');
  for(const category of Object.keys(MEDIA_PRESET_CATEGORIES) as MediaPresetCategory[])ref(category,d[category],'defaults');
  if(typeof c.semantics!=='object')fail('semantics missing');
  return c;
}

export const mediaPresets=JSON.parse(readFileSync(new URL('../../../library/media-presets.json',import.meta.url),'utf8')) as MediaPresetCatalog;
export function mediaPresetPlan(duration='3m',frameRate='30',resolution='1080p',audio='video-48k-stereo') {
  const d=mediaPresets.durationPresets.find(p=>p.id===duration),f=mediaPresets.frameRatePresets.find(p=>p.id===frameRate),
    r=mediaPresets.resolutionPresets.find(p=>p.id===resolution),a=mediaPresets.audioPresets.find(p=>p.id===audio);
  if(!d||!f||!r||!a)throw new Error('unknown_media_preset');
  const rate=`${f.numerator}/${f.denominator}`;
  return {schemaVersion:'1.0.0',duration:d,frameRate:f,resolution:r,audio:a,
    targetFrameCount:Math.round(d.seconds*f.numerator/f.denominator),
    narrationWordBudget:{minimum:Math.floor(d.seconds*1.8),maximum:Math.floor(d.seconds*2.5),kind:'planning-estimate'},
    ffmpegOutputArgs:['-t',String(d.seconds),'-vf',`scale=${r.width}:${r.height}:force_original_aspect_ratio=decrease,pad=${r.width}:${r.height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
      '-r',rate,'-ar',String(a.sampleRate),'-ac',String(a.channels)],
    limitations:['Output arguments do not synthesize missing content.','Duration is a target; measure encoded duration.','Native a2swe generate runs apply the request mediaPipeline geometry and rate; this resolution/frame-rate plan alone is for explicit export conversion.']};
}

export function evaluateMediaPreset(plan:ReturnType<typeof mediaPresetPlan>,actual:{durationSeconds:number;width:number;height:number;fps:number;sampleRate:number;channels:number}) {
  const fps=plan.frameRate.numerator/plan.frameRate.denominator;
  const checks={duration:Number.isFinite(actual.durationSeconds)&&Math.abs(actual.durationSeconds-plan.duration.seconds)<=Math.max(0.1,1/fps),
    resolution:actual.width===plan.resolution.width&&actual.height===plan.resolution.height,
    frameRate:Number.isFinite(actual.fps)&&Math.abs(actual.fps-fps)<0.002,
    audio:actual.sampleRate===plan.audio.sampleRate&&actual.channels===plan.audio.channels};
  return {passed:Object.values(checks).every(Boolean),checks,durationErrorSeconds:actual.durationSeconds-plan.duration.seconds};
}

function find<K extends MediaPresetCategory>(category:K,id:string|undefined,catalog:MediaPresetCatalog=mediaPresets){
  const list=catalog[MEDIA_PRESET_CATEGORIES[category]] as {id:string}[];
  const chosen=id??catalog.defaults[category];
  const found=list.find(p=>p.id===chosen);
  if(!found)throw new Error(`unknown_media_preset: ${category} ${chosen}`);
  return found as MediaPresetCatalog[(typeof MEDIA_PRESET_CATEGORIES)[K]][number];
}
const stage=<N extends PipelineStageName>(p:PipelinePreset,name:N)=>p.stages.find(s=>s.stage===name) as Extract<PipelineStage,{stage:N}>|undefined;

/** FFmpeg loudnorm + delivery format + codec arguments for an audio profile. */
export function audioProfileArgs(profile:AudioProfilePreset,catalog:MediaPresetCatalog=mediaPresets){
  const delivery=find('audio',profile.delivery,catalog);
  return {filter:`loudnorm=I=${profile.integratedLufs}:TP=${profile.truePeakDbtp}:LRA=${profile.loudnessRangeLu}`,
    args:['-ar',String(delivery.sampleRate),'-ac',String(delivery.channels),'-c:a',profile.codec,...(profile.bitrateKbps?['-b:a',`${profile.bitrateKbps}k`]:[])],delivery};
}
/** Encoder arguments for a video profile (CRF capped by VBV maxrate/bufsize). */
export function videoProfileArgs(profile:VideoProfilePreset){
  return ['-c:v',profile.encoder,'-preset',profile.preset,'-crf',String(profile.crf),'-maxrate',`${profile.maxBitrateKbps}k`,'-bufsize',`${profile.bufferKbps}k`,
    '-pix_fmt',profile.pixelFormat,...(profile.tag?['-tag:v',profile.tag]:[]),...(profile.profile?['-profile:v',profile.profile]:[])];
}
const assColor=(hex:string,alpha='00')=>`&H${alpha}${hex.slice(5,7)}${hex.slice(3,5)}${hex.slice(1,3)}`;
/**
 * libass force_style for the subtitles filter. SRT renders at PlayResY 288 scaled to the frame height, so sizes are
 * converted from the 1080-pixel reference on the frame's short side: portrait frames get the same pixel size as landscape.
 */
export function captionForceStyle(style:CaptionStylePreset,width:number,height:number){
  const scale=288/1080*Math.min(width,height)/height;
  return [`FontName=${style.fontFamily}`,`FontSize=${Math.round(style.fontSizePx*scale)}`,`PrimaryColour=${assColor(style.primaryColor)}`,
    `OutlineColour=${assColor(style.outlineColor)}`,`BackColour=${assColor(style.outlineColor,'60')}`,`BorderStyle=${style.box?3:1}`,
    `Outline=${Math.max(0,Math.round(style.outlinePx*scale))}`,'Shadow=0',`Alignment=${style.position==='top'?8:2}`,
    `MarginV=${Math.round(style.marginVerticalPx*scale)}`].join(',');
}
/** Resolve an agent preset into the a2swe voice-profiles.json agent and profile it renders with. */
export function resolveAgentPreset(id:string,catalog:MediaPresetCatalog=mediaPresets,registry:VoiceRegistry=voiceRegistry()){
  const agent=find('agent',id,catalog);
  const mapped=registry.agents[agent.a2sweAgent];
  if(!mapped)throw new Error(`agent_preset_unmapped: ${agent.id}`);
  return {...agent,a2sweProfileId:mapped.profileId};
}
/** Split narration text into caption cues of at most maxLines lines of maxCharsPerLine characters, on word boundaries. */
export function captionChunks(text:string,style:CaptionStylePreset):string[][]{
  const cues:string[][]=[];let lines:string[]=[],line='';
  for(const word of text.trim().split(/\s+/).filter(Boolean)){
    const next=line?`${line} ${word}`:word;
    if([...next].length<=style.maxCharsPerLine||!line){line=next;continue;}
    lines.push(line);line=word;
    if(lines.length===style.maxLines){cues.push(lines);lines=[];}
  }
  if(line)lines.push(line);if(lines.length)cues.push(lines);
  return cues;
}

export interface MediaPipelineOptions{pipeline?:string;duration?:string;frameRate?:string;resolution?:string;audio?:string;
  audioProfile?:string;videoProfile?:string;captionStyle?:string;agents?:string[];reviewWorkflow?:string}
/** Resolve a pipeline preset (plus explicit overrides) into a stage-by-stage media plan. */
export function mediaPipelinePlan(options:MediaPipelineOptions={},catalog:MediaPresetCatalog=mediaPresets,registry:VoiceRegistry=voiceRegistry()){
  const pipeline=find('pipeline',options.pipeline,catalog);
  const script=stage(pipeline,'script')!,voice=stage(pipeline,'voice')!,render=stage(pipeline,'render'),mix=stage(pipeline,'mix'),encode=stage(pipeline,'encode')!,review=stage(pipeline,'review')!;
  const duration=find('duration',options.duration??pipeline.defaultDuration,catalog);
  if(!render&&(options.videoProfile||options.captionStyle||options.resolution||options.frameRate))throw new Error(`audio_only_pipeline: ${pipeline.id} takes no video options`);
  const deliveryProfile=find('audioProfile',options.audioProfile??encode.audioProfile,catalog);
  if(render&&deliveryProfile.codec!=='aac')throw new Error(`video_delivery_needs_aac_audio_profile: ${deliveryProfile.id}`);
  const deliveryAudio=audioProfileArgs(deliveryProfile,catalog);
  const agents=(options.agents?.length?options.agents:voice.agents).map(a=>resolveAgentPreset(a,catalog,registry));
  const workflow=find('reviewWorkflow',options.reviewWorkflow??review.workflow,catalog);
  const words={minimum:Math.floor(duration.seconds*script.wordsPerMinute.minimum/60),maximum:Math.floor(duration.seconds*script.wordsPerMinute.maximum/60),kind:'planning-estimate' as const};
  const stages:Record<string,unknown>[]=[{stage:'script',wordsPerMinute:script.wordsPerMinute,narrationWordBudget:words},
    {stage:'voice',audioProfile:find('audioProfile',voice.audioProfile,catalog).id,agents}];
  let video:undefined|{plan:ReturnType<typeof mediaPresetPlan>;profile:VideoProfilePreset;captionStyle?:CaptionStylePreset;captionForceStyle?:string;ffmpegOutputArgs:string[]};
  if(render){
    const base=mediaPresetPlan(duration.id,options.frameRate??render.frameRate,options.resolution??render.resolution,options.audio??deliveryProfile.delivery);
    const profile=find('videoProfile',options.videoProfile??encode.videoProfile,catalog);
    const captionStyle=options.captionStyle??encode.captionStyle?find('captionStyle',options.captionStyle??encode.captionStyle,catalog):undefined;
    const [t,seconds,vf,filter,r,rate]=base.ffmpegOutputArgs;
    video={plan:base,profile,...(captionStyle?{captionStyle,captionForceStyle:captionForceStyle(captionStyle,base.resolution.width,base.resolution.height)}:{}),
      ffmpegOutputArgs:[t,seconds,vf,filter,r,rate,...videoProfileArgs(profile),'-af',deliveryAudio.filter,...deliveryAudio.args,'-movflags','+faststart']};
    stages.push({stage:'render',resolution:base.resolution,frameRate:base.frameRate,targetFrameCount:base.targetFrameCount});
  }
  if(mix){const bed=mix.musicBed?find('audioProfile',mix.musicBed,catalog):undefined;
    stages.push({stage:'mix',audioProfile:mix.audioProfile,loudness:audioProfileArgs(find('audioProfile',mix.audioProfile,catalog),catalog).filter,...(bed?{musicBed:{id:bed.id,loudness:audioProfileArgs(bed,catalog).filter}}:{})});}
  stages.push({stage:'encode',audioProfile:deliveryProfile.id,container:deliveryProfile.container,...(video?{videoProfile:video.profile.id,captionStyle:video.captionStyle?.id,ffmpegOutputArgs:video.ffmpegOutputArgs}
    :{ffmpegOutputArgs:['-t',String(duration.seconds),'-vn','-af',deliveryAudio.filter,...deliveryAudio.args]})});
  stages.push({stage:'review',workflow});
  return {schemaVersion:'1.1.0',pipeline:{id:pipeline.id,label:pipeline.label},duration,audioProfile:deliveryProfile,agents,video,reviewWorkflow:workflow,stages,
    voiceDistinctness:agents.length>1?blendDistinctness(agents,workflow):undefined,
    limitations:['Plans describe settings; they do not synthesize, render or review anything by themselves.',
      'The native a2swe worker applies the request mediaPipeline (resolution, frame rate, video and audio profile, captions) and ends with media-review.']};
}

/** Cosine similarity of stock-voice blend weights; identical blends are 1, blends with no shared stock voice are 0. */
export function blendSimilarity(a:{blend:{voiceId:string;weight:number}[]},b:{blend:{voiceId:string;weight:number}[]}){
  const dot=a.blend.reduce((sum,x)=>sum+x.weight*(b.blend.find(y=>y.voiceId===x.voiceId)?.weight??0),0);
  const norm=(v:typeof a)=>Math.sqrt(v.blend.reduce((s,x)=>s+x.weight*x.weight,0));
  return dot/(norm(a)*norm(b));
}
function blendDistinctness(agents:{id:string;blend:{voiceId:string;weight:number}[]}[],workflow:ReviewWorkflowPreset){
  const pairs=[];for(let i=0;i<agents.length;i++)for(let j=i+1;j<agents.length;j++){const similarity=Number(blendSimilarity(agents[i],agents[j]).toFixed(4));pairs.push({a:agents[i].id,b:agents[j].id,similarity,passed:similarity<=workflow.voiceDistinctness.maxBlendSimilarity});}
  return {maxBlendSimilarity:workflow.voiceDistinctness.maxBlendSimilarity,pairs,passed:pairs.every(p=>p.passed)};
}

const words=(s:string)=>s.toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);
/** Word error rate: word-level Levenshtein distance divided by the reference word count. */
export function wordErrorRate(reference:string,hypothesis:string){
  const r=words(reference),h=words(hypothesis);if(!r.length)throw new Error('wer_reference_empty');
  let prev=Array.from({length:h.length+1},(_,j)=>j);
  for(let i=1;i<=r.length;i++){const row=[i];for(let j=1;j<=h.length;j++)row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(r[i-1]===h[j-1]?0:1));prev=row;}
  return {wer:prev[h.length]/r.length,errors:prev[h.length],referenceWords:r.length,hypothesisWords:h.length};
}

export interface MediaReviewMetrics{durationSeconds?:number;targetDurationSeconds?:number;samplePeakDbfs?:number;clippedSamples?:number;
  integratedLufs?:number;truePeakDbtp?:number;leadingSilenceSeconds?:number;trailingSilenceSeconds?:number;internalSilenceSeconds?:number[];
  wordErrorRate?:number;agents?:string[];medianF0Hz?:Record<string,number>;captionLines?:string[][]}
type CheckStatus='pass'|'fail'|'not_measured'|'not_applicable';
/** Evaluate measured metrics against a review workflow. Missing metrics are not_measured and fail the workflow. */
export function evaluateMediaReview(workflowId:string|undefined,metrics:MediaReviewMetrics,options:{audioProfile?:string;captionStyle?:string}={},catalog:MediaPresetCatalog=mediaPresets){
  const w=find('reviewWorkflow',workflowId,catalog),s=w.silence;
  const checks:Record<string,{status:CheckStatus;actual?:unknown;limit?:unknown}>={};
  const check=(name:string,actual:unknown,ok:(()=>boolean)|undefined,limit:unknown)=>{checks[name]=actual===undefined||ok===undefined?{status:'not_measured',limit}:{status:ok()?'pass':'fail',actual,limit};};
  const n=(v:number|undefined)=>v!==undefined&&Number.isFinite(v)?v:undefined;
  check('wordErrorRate',n(metrics.wordErrorRate),()=>metrics.wordErrorRate!<=w.maxWordErrorRate,{max:w.maxWordErrorRate});
  check('samplePeak',n(metrics.samplePeakDbfs),()=>metrics.samplePeakDbfs!<=w.maxSamplePeakDbfs,{maxDbfs:w.maxSamplePeakDbfs});
  check('clipping',n(metrics.clippedSamples),()=>metrics.clippedSamples!<=w.maxClippedSamples,{maxSamples:w.maxClippedSamples});
  check('leadingSilence',n(metrics.leadingSilenceSeconds),()=>metrics.leadingSilenceSeconds!<=s.maxLeadingSeconds,{maxSeconds:s.maxLeadingSeconds});
  check('trailingSilence',n(metrics.trailingSilenceSeconds),()=>metrics.trailingSilenceSeconds!<=s.maxTrailingSeconds,{maxSeconds:s.maxTrailingSeconds});
  const longestGap=metrics.internalSilenceSeconds?Math.max(0,...metrics.internalSilenceSeconds):undefined;
  check('internalSilence',longestGap,()=>longestGap!<=s.maxInternalSeconds,{maxSeconds:s.maxInternalSeconds});
  const fit=metrics.durationSeconds!==undefined&&metrics.targetDurationSeconds?Math.abs(metrics.durationSeconds-metrics.targetDurationSeconds)/metrics.targetDurationSeconds:undefined;
  check('durationFit',fit===undefined?undefined:Number(fit.toFixed(4)),()=>fit!<=w.durationTolerance,{maxRelativeError:w.durationTolerance,targetSeconds:metrics.targetDurationSeconds});
  if(options.audioProfile){const p=find('audioProfile',options.audioProfile,catalog);
    check('loudness',n(metrics.integratedLufs),()=>Math.abs(metrics.integratedLufs!-p.integratedLufs)<=w.loudnessToleranceLu,{targetLufs:p.integratedLufs,toleranceLu:w.loudnessToleranceLu});
    check('truePeak',n(metrics.truePeakDbtp),()=>metrics.truePeakDbtp!<=p.truePeakDbtp+0.5,{ceilingDbtp:p.truePeakDbtp,measurementAllowanceDb:0.5});}
  const agents=metrics.agents??[];
  if(agents.length>1){
    const presets=agents.map(a=>find('agent',a,catalog));
    const blend=blendDistinctness(presets,w);checks.voiceBlendDistinctness={status:blend.passed?'pass':'fail',actual:blend.pairs,limit:{maxBlendSimilarity:w.voiceDistinctness.maxBlendSimilarity}};
    const f0=metrics.medianF0Hz,pairs:{a:string;b:string;separationHz:number}[]=[];
    if(f0&&agents.every(a=>Number.isFinite(f0[a])))for(let i=0;i<agents.length;i++)for(let j=i+1;j<agents.length;j++)pairs.push({a:agents[i],b:agents[j],separationHz:Number(Math.abs(f0[agents[i]]-f0[agents[j]]).toFixed(1))});
    check('voicePitchDistinctness',pairs.length?pairs:undefined,()=>pairs.every(p=>p.separationHz>=w.voiceDistinctness.minMedianF0SeparationHz),{minMedianF0SeparationHz:w.voiceDistinctness.minMedianF0SeparationHz});
  }else checks.voiceDistinctness={status:'not_applicable'};
  if(options.captionStyle){const c=find('captionStyle',options.captionStyle,catalog);const cues=metrics.captionLines;
    const bad=cues?.filter(lines=>lines.length>c.maxLines||lines.some(l=>[...l].length>c.maxCharsPerLine));
    check('captionLayout',cues?{cues:cues.length,violations:bad!.length}:undefined,()=>bad!.length===0,{maxLines:c.maxLines,maxCharsPerLine:c.maxCharsPerLine});}
  const statuses=Object.values(checks).map(c=>c.status);
  return {schemaVersion:'1.1.0',workflow:w.id,passed:statuses.every(x=>x==='pass'||x==='not_applicable'),checks,
    notMeasured:Object.entries(checks).filter(([,c])=>c.status==='not_measured').map(([k])=>k)};
}

/** Parse SRT/WebVTT cue text into lines per cue (timing and index lines removed). */
export function captionCueLines(source:string){
  return source.replace(/\r/g,'').replace(/^WEBVTT.*\n/,'').split(/\n\s*\n/).map(block=>block.split('\n').filter(l=>l.trim()&&!/^\d+$/.test(l.trim())&&!l.includes('-->')))
    .filter(lines=>lines.length).map(lines=>lines.map(l=>l.replace(/<[^>]+>/g,'').trim()));
}

/**
 * Machine transcription with the repository's faster-whisper ASR (scripts/video-transcribe.py, local model files only).
 * python defaults to A2SWE_ASR_PYTHON, then python3/python; it must import faster_whisper and gen_audio.
 * Review decodes in float32: int8 CPU decoding was observed to be nondeterministic on some hosts, which a gate cannot use.
 */
export async function transcribeMedia(file:string,model:AsrModel,python=process.env.A2SWE_ASR_PYTHON){
  const {mkdtemp,readFile,rm}=await import('node:fs/promises');const os=await import('node:os');const path=await import('node:path');
  const script=new URL('../../../scripts/video-transcribe.py',import.meta.url);
  const dir=await mkdtemp(path.join(os.tmpdir(),'a2swe-asr-'));
  try{
    const out=path.join(dir,'transcript.json');let last='';
    for(const candidate of python?[python]:['python3','python']){
      const run=spawnSync(candidate,[decodeURIComponent(script.pathname.replace(/^\/([A-Za-z]:)/,'$1')),file,'--out',out,'--model',model,'--compute-type','float32'],{encoding:'utf8',maxBuffer:16*1024*1024});
      if(run.error){last=run.error.message;continue;}
      if(run.status!==0)throw new Error(`media_review_asr_failed: ${(run.stderr||run.stdout||'').trim().slice(-600)}`);
      const transcript=JSON.parse(await readFile(out,'utf8')) as {segments:{text:string}[];engine:string;model:string;computeType:string;packages:Record<string,string>};
      return {text:transcript.segments.map(s=>s.text).join(' ').trim(),engine:transcript.engine,model:transcript.model,computeType:transcript.computeType,packages:transcript.packages,segments:transcript.segments.length};
    }
    throw new Error(`media_review_asr_unavailable: ${last}`);
  }finally{await rm(dir,{recursive:true,force:true});}
}

function ffmpegBinary(){return process.env.A2SWE_FFMPEG||'ffmpeg';}
/** Stream decoded float samples through a callback (all channels, native rate unless overridden). */
function decodeSamples(file:string,extra:string[],onSamples:(s:Float32Array)=>void){
  return new Promise<void>((resolve,reject)=>{
    const child=spawn(ffmpegBinary(),['-v','error','-nostdin','-i',file,'-vn',...extra,'-f','f32le','-acodec','pcm_f32le','pipe:1'],{stdio:['ignore','pipe','pipe']});
    let rest=Buffer.alloc(0),err='';
    child.stdout.on('data',(chunk:Buffer)=>{const buf=rest.length?Buffer.concat([rest,chunk]):chunk;const usable=buf.length-buf.length%4;
      onSamples(new Float32Array(buf.buffer.slice(buf.byteOffset,buf.byteOffset+usable)));rest=Buffer.from(buf.subarray(usable));});
    child.stderr.on('data',d=>{err+=d;});child.on('error',reject);
    child.on('close',code=>code===0?resolve():reject(new Error(`media_review_decode_failed: ${err.trim().slice(0,400)}`)));
  });
}
/** Median F0 of voiced frames (normalized autocorrelation, 60-400 Hz) on a 16 kHz mono decode. */
export async function medianF0Hz(file:string){
  const rate=16000,frame=640,minLag=Math.floor(rate/400),maxLag=Math.ceil(rate/60);let pending:number[]=[];const f0:number[]=[];
  await decodeSamples(file,['-ac','1','-ar',String(rate)],samples=>{
    for(const s of samples)pending.push(s);
    while(pending.length>=frame+maxLag){const x=pending.slice(0,frame+maxLag);pending=pending.slice(frame);
      let energy=0;for(let i=0;i<frame;i++)energy+=x[i]*x[i];if(energy/frame<1e-4)continue;
      let best=0,bestLag=0;for(let lag=minLag;lag<=maxLag;lag++){let num=0,den=0;for(let i=0;i<frame;i++){num+=x[i]*x[i+lag];den+=x[i+lag]*x[i+lag];}
        const r=num/Math.sqrt(energy*den||1);if(r>best){best=r;bestLag=lag;}}
      if(best>0.6&&bestLag)f0.push(rate/bestLag);}
  });
  if(!f0.length)return undefined;f0.sort((a,b)=>a-b);return Number(f0[Math.floor(f0.length/2)].toFixed(1));
}
/** Measure a rendered audio or video file with FFmpeg: duration, sample peak, clipped samples, EBU R128 loudness and silence spans. */
export async function measureMediaFile(file:string,workflowId?:string,catalog:MediaPresetCatalog=mediaPresets):Promise<MediaReviewMetrics>{
  const w=find('reviewWorkflow',workflowId,catalog);
  let peak=0,clipped=0;
  await decodeSamples(file,[],samples=>{for(const s of samples){const a=Math.abs(s);if(a>peak)peak=a;if(a>=0.99997)clipped++;}});
  const run=spawnSync(ffmpegBinary(),['-hide_banner','-nostdin','-nostats','-i',file,'-vn','-af',`silencedetect=noise=${w.silence.thresholdDb}dB:d=${w.silence.minimumSeconds},ebur128=peak=true:framelog=quiet`,'-f','null','-'],{encoding:'utf8',maxBuffer:64*1024*1024});
  if(run.status!==0)throw new Error(`media_review_measure_failed: ${(run.stderr||'').trim().slice(-400)}`);
  const log=run.stderr;
  const duration=[...log.matchAll(/Duration: (\d+):(\d+):([\d.]+)/g)].map(m=>Number(m[1])*3600+Number(m[2])*60+Number(m[3]))[0];
  const summary=log.slice(log.lastIndexOf('Summary:'));
  const lufs=Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(summary)?.[1]),tp=Number(/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1]);
  const starts=[...log.matchAll(/silence_start: (-?[\d.]+)/g)].map(m=>Math.max(0,Number(m[1]))),ends=[...log.matchAll(/silence_end: ([\d.]+)/g)].map(m=>Number(m[1]));
  const spans=starts.map((start,i)=>({start,end:ends[i]??duration}));
  const edge=0.05;
  const leading=spans.find(s=>s.start<=edge),trailing=spans.find(s=>duration!==undefined&&s.end>=duration-edge);
  return {durationSeconds:duration,samplePeakDbfs:peak>0?Number((20*Math.log10(peak)).toFixed(2)):-Infinity,clippedSamples:clipped,
    integratedLufs:Number.isFinite(lufs)?lufs:undefined,truePeakDbtp:Number.isFinite(tp)?tp:undefined,
    leadingSilenceSeconds:leading?Number((leading.end-leading.start).toFixed(3)):0,trailingSilenceSeconds:trailing?Number((trailing.end-trailing.start).toFixed(3)):0,
    internalSilenceSeconds:spans.filter(s=>s!==leading&&s!==trailing).map(s=>Number((s.end-s.start).toFixed(3)))};
}
