import {readFileSync} from 'node:fs';
export interface MediaPresetCatalog {
  schemaVersion:string; catalogId:string;
  durationPresets:{id:string;seconds:number;label:string}[];
  frameRatePresets:{id:string;numerator:number;denominator:number}[];
  resolutionPresets:{id:string;width:number;height:number}[];
  audioPresets:{id:string;sampleRate:number;channels:number}[];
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
    limitations:['Output arguments do not synthesize missing content.','Duration is a target; measure encoded duration.','Native a2swe production currently emits 1080p/30; use an explicit export conversion for other formats.']};
}

export function evaluateMediaPreset(plan:ReturnType<typeof mediaPresetPlan>,actual:{durationSeconds:number;width:number;height:number;fps:number;sampleRate:number;channels:number}) {
  const fps=plan.frameRate.numerator/plan.frameRate.denominator;
  const checks={duration:Number.isFinite(actual.durationSeconds)&&Math.abs(actual.durationSeconds-plan.duration.seconds)<=Math.max(0.1,1/fps),
    resolution:actual.width===plan.resolution.width&&actual.height===plan.resolution.height,
    frameRate:Number.isFinite(actual.fps)&&Math.abs(actual.fps-fps)<0.002,
    audio:actual.sampleRate===plan.audio.sampleRate&&actual.channels===plan.audio.channels};
  return {passed:Object.values(checks).every(Boolean),checks,durationErrorSeconds:actual.durationSeconds-plan.duration.seconds};
}
