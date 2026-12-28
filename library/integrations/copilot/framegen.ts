import { execFile, spawn } from 'node:child_process';
import path from 'node:path';
import {DEFAULT_WORKSPACE} from './helpers.ts';
import { verify } from 'node:crypto';
import { promisify } from 'node:util';
import type { ReviewMedia } from './media-review.types.ts';

// DarbotLM/framegen @ 745bd19c, crates/core/build.rs and
// crates/core/assets/launcher-catalog-public-key.pem. Read-only companion discovery.
const catalogKey = '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEArvYP9xTYyIXT+nJ3kRzhHtkTqbC1UnDCHPvO8iP/qRs=\n-----END PUBLIC KEY-----';
const catalog = 'https://getartcraft.com/launcher-catalog.toml';
async function readLimited(url: string, max: number) {
  const response = await fetch(url, {signal: AbortSignal.timeout(12000), redirect: 'error'});
  if (!response.ok || !response.body) throw new Error('FrameGen catalog unavailable');
  const chunks: Buffer[] = [];
  const reader = response.body.getReader();
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    max -= value.length;
    if (max < 0) { await reader.cancel(); throw new Error('FrameGen catalog size exceeded'); }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

export async function framegenCatalog() {
  const [data, signature] = await Promise.all([readLimited(catalog, 1 << 20), readLimited(catalog + '.sig', 128)]);
  if (!verify(null, data, catalogKey, Buffer.from(signature.toString().trim(), 'base64'))) {
    throw new Error('FrameGen catalog signature mismatch');
  }
  // Only use the simple string fields in the signed app headers. Never execute a catalog command.
  const apps = data.toString().split(/^\[\[apps\]\]\s*$/m).slice(1).flatMap(block => {
    const header = block.split(/^\[/m)[0];
    const id = /^id = "([a-z]+)"/m.exec(header)?.[1];
    if (!id || !['filmcraft','effectcraft','soundcraft','anicraft'].includes(id)) return [];
    const url = /^website = "([^"]+)"/m.exec(header)?.[1];
    if (url !== 'https://getartcraft.com/apps/' + id && url !== 'https://github.com/storytold/' + id) return [];
    return [{id, url, name: /^name = "([^"]+)"/m.exec(header)?.[1] ?? id,
      purpose: /^tagline = "([^"]+)"/m.exec(header)?.[1] ?? '',
      version: /^\[apps\.releases\.stable\]\s+tag = "([^"]+)"/m.exec(block)?.[1]}];
  });
  if (!apps.length) throw new Error('No supported video tools in this catalog');
  return apps;
}

export async function probeVideo(file: string) {
  const {stdout} = await promisify(execFile)(process.env.FFPROBE_PATH || 'ffprobe',
    ['-v','error','-protocol_whitelist','file','-show_entries',
      'stream=codec_type,width,height,avg_frame_rate,nb_frames,duration:format=duration','-of','json',file],
    {timeout:12000, windowsHide:true, maxBuffer:256 * 1024});
  const result = JSON.parse(stdout);
  const video = result.streams.find((s: {codec_type: string}) => s.codec_type === 'video');
  const [n,d] = String(video?.avg_frame_rate).split('/').map(Number);
  const fps = n / d;
  const durationSeconds = Number(video?.duration ?? result.format?.duration);
  if (!(fps > 0 && fps <= 240 && durationSeconds > 0 && Number.isFinite(durationSeconds))) throw new Error('Invalid video timing');
  const frames = Number(video.nb_frames) || Math.max(1, Math.round(fps * durationSeconds));
  return {fps, frames, durationSeconds, width:Number(video.width), height:Number(video.height),
    hasAudio:result.streams.some((s: {codec_type:string}) => s.codec_type === 'audio')};
}

export type VoiceTool = {id:string;label:string;action:string;missing:string[]};
export type VoiceResponse = {tools?:VoiceTool[];engine?:string;sha256?:string;seconds?:number;error?:string};

// Only the bridge constructs paths. Use stdin so narration stays out of process listings.
export function voiceWorker(request:Record<string,unknown>):Promise<VoiceResponse> {
  const root = process.env.GEN_AUDIO_HOME || path.resolve(DEFAULT_WORKSPACE, '..', 'gen-audio');
  return new Promise((resolve,reject)=>{
    const worker = spawn(path.join(root,'.venv','Scripts','python.exe'),['-B','-P','-s','-m','gen_audio.studio_voice'], {
      cwd:root, windowsHide:true, timeout:1180000,
      env:{...process.env,PYTHONPATH:path.join(root,'src'),PYTHONUTF8:'1',OMP_NUM_THREADS:'6',MKL_NUM_THREADS:'6'},
    });
    let result = '', detail = '';
    worker.stdout.setEncoding('utf8').on('data',chunk=>{
      result += chunk;
      if (result.length > 256*1024) worker.kill();
    });
    worker.stderr.setEncoding('utf8').on('data',chunk=>{detail=(detail+chunk).slice(-500);});
    worker.once('error',reject);
    worker.stdin.once('error',reject);
    worker.once('close',code=>{
      try {
        const data = JSON.parse(result.trim()) as VoiceResponse;
        if (code !== 0 || data.error) reject(new Error(data.error || detail || 'Voice worker stopped'));
        else resolve(data);
      } catch {reject(new Error(detail || 'Gen-Audio returned no valid voice result'));}
    });
    worker.stdin.end(JSON.stringify(request));
  });
}

export function cutArgs(media: ReviewMedia, clips: unknown, muted: boolean, narration?:string) {
  const {fps,frames} = media;
  if (!fps || !frames || !Array.isArray(clips) || !clips.length || clips.length > 32) throw new Error('Select 1–32 clips with known frame timing');
  const sound = media.hasAudio && !muted && !narration;
  const chains: string[] = [];
  let inputs = '', length = 0;
  for (const [i,clip] of clips.entries()) {
    const {start,end} = clip ?? {};
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end > frames)
      throw new Error('Invalid frame range');
    length += end - start;
    chains.push('[0:v:0]trim=start_frame=' + start + ':end_frame=' + end + ',setpts=PTS-STARTPTS[v' + i + ']');
    inputs += '[v' + i + ']';
    if (sound) {
      chains.push('[0:a:0]atrim=start=' + (start/fps) + ':end=' + (end/fps) + ',asetpts=PTS-STARTPTS[a' + i + ']');
      inputs += '[a' + i + ']';
    }
  }
  if (length / fps > 600) throw new Error('Keep the assembled cut within 10 minutes');
  chains.push(inputs + 'concat=n=' + clips.length + ':v=1:a=' + (sound ? '1[v][a]' : '0[v]'));
  if (narration) chains.push('[1:a:0]apad,atrim=duration='+(length/fps)+',asetpts=PTS-STARTPTS[a]');
  return [...(narration ? ['-protocol_whitelist','file','-i',narration] : []),
    '-filter_complex',chains.join(';'),'-map','[v]',...(sound || narration ? ['-map','[a]','-c:a','aac','-b:a','192k'] : ['-an']),
    '-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart'];
}
