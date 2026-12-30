import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import {ChevronLeft, ChevronRight, Repeat, Flag, Scissors, X, Undo2, Redo2, Maximize, Play, Pause, ArrowUp, ArrowDown, ExternalLink} from 'lucide-react';
import type {ReviewState} from '../../../library/integrations/copilot/media-review.types';
import {bridgeRequest} from './bridge';
import './framegen.css';

type Clip = {start:number;end:number};
type Edit = {range:Clip;clips:Clip[];marks:number[]};
type Companion = {id:string;name:string;purpose:string;version?:string;url:string};
type Panel = 'Edit' | 'Voice' | 'Transcript' | 'Tools';
type VoiceTool = {id:string;label:string;action:string;missing:string[]};
type VoiceResult = {engine:string;transcript?:string;segments?:{start:number;end:number;speaker?:number}[];
  words?:{word:string;start:number;end:number}[];cosineSimilarity?:number;receivedSamples?:number;
  url?:string;path?:string;id?:string;seconds?:number;sampleRate?:number};
const voiceActions:Record<string,string> = {speak:'Generate speech',transcribe:'Transcribe',speakers:'Find speakers',inspect:'Analyze',clean:'Denoise'};

// The UI shows inclusive frame numbers. FFmpeg and stored cuts use an exclusive end.
export function FrameGenStudio({state,active,refresh}: {state:ReviewState;active:boolean;refresh:()=>Promise<void>}) {
  const source = state.media!;
  const player = useRef<HTMLVideoElement>(null);
  const [panel,setPanel] = useState<Panel>();
  const [frame,setFrame] = useState(0);
  const [playing,setPlaying] = useState(false);
  const [loop,setLoop] = useState(false);
  const [speed,setSpeed] = useState(1);
  const [zoom,setZoom] = useState(1);
  const [ready,setReady] = useState(false);
  const [failure,setFailure] = useState(false);
  const [name,setName] = useState('edit-01');
  const [silent,setSilent] = useState(false);
  const [rendering,setRendering] = useState(false);
  const [message,setMessage] = useState('');
  const [companions,setCompanions] = useState<Companion[]>();
  const [catalogStatus,setCatalogStatus] = useState('');
  const [tools,setTools] = useState<VoiceTool[]>([]);
  const [engine,setEngine] = useState('kokoro');
  const [text,setText] = useState('');
  const [voice,setVoice] = useState('');
  const [working,setWorking] = useState(false);
  const [status,setStatus] = useState('');
  const [result,setResult] = useState<VoiceResult>();
  const [track,setTrack] = useState<VoiceResult>();
  const [replace,setReplace] = useState(false);
  const tool = tools.find(t=>t.id===engine);
  const speak = tool?.action==='speak';
  const voiceHint:Record<string,string> = {kokoro:'af_heart',personaplex:'NATF2','qwen-custom':'Ryan','qwen-voice-design':'Warm, precise English narration'};
  async function loadVoices() {
    setWorking(true);setStatus('Checking local files…');
    try {
      const data = await bridgeRequest<{tools:VoiceTool[]}>('framegen.voice',{reviewId:state.reviewId,engine:'catalog'});
      setTools(data.tools);setStatus('');
    } catch (error) {setStatus(String(error));} finally {setWorking(false);}
  }
  useEffect(()=>{if(panel==='Voice' && !tools.length && !working) void loadVoices();},[panel]);
  async function runVoice() {
    stop();setWorking(true);setStatus('Running '+tool?.label+' locally. CPU inference can take several minutes.');setResult(undefined);
    try {
      const data = await bridgeRequest<VoiceResult>('framegen.voice',{reviewId:state.reviewId,engine,text,voice,...range});
      setResult(data);
      if (data.url) {setTrack(data);setReplace(false);}
      setStatus(tool?.label+(speak?'':' · from frame '+range.start));
    } catch (error) {setStatus(String(error));} finally {setWorking(false);}
  }
  const fps = source.fps ?? 0, frames = source.frames ?? 0;
  const whole = {start:0,end:frames};
  const [history,setHistory] = useState<Edit[]>([{range:whole,clips:[],marks:[]}]);
  const [index,setIndex] = useState(0);
  const {range,marks,clips} = history[index];
  const cues = state.tracks.subtitleCues ?? [];
  const head = useRef(0);
  const sequence = useRef<number | null>(null);
  const [previewing,setPreviewing] = useState(false);
  const usable = ready && fps > 0 && frames > 0;
  const listing = clips.length ? clips : [range];
  const total = listing.reduce((n,c) => n + c.end - c.start,0);
  const seconds = (n:number) => (n/fps).toFixed(2) + ' s';
  function edit(change:Partial<Edit>) {
    stop();
    const next = [...history.slice(0,index+1),{...history[index],...change}].slice(-80);
    setHistory(next);setIndex(next.length-1);setMessage('');
  }
  function stop() {
    player.current?.pause();sequence.current=null;setPreviewing(false);
  }
  function seek(value:number) {
    if (!player.current || !usable) return;
    const target = Math.max(0,Math.min(frames-1,Math.round(value)));
    head.current=target;setFrame(target);
    player.current.currentTime=(target+0.1)/fps;
  }
  function jump(value:number) {stop();seek(value);}
  function play() {
    void player.current?.play().catch(error => {
      if (error.name !== 'AbortError') {stop();setMessage(String(error));}
    });
  }
  function reportPlayback(video: HTMLVideoElement) {
    void bridgeRequest('review.update', {reviewId:state.reviewId,timeSeconds:video.currentTime,
      playing:!video.paused,rate:video.playbackRate}).catch(error => setMessage(String(error)));
  }
  function toggle() {
    if (!player.current?.paused) return stop();
    if (head.current < range.start || head.current >= range.end-1) seek(range.start);
    play();
  }
  function mark() {
    edit({marks:marks.includes(frame) ? marks.filter(n => n!==frame) : [...marks,frame].sort((a,b)=>a-b)});
  }
  function setIn() {edit({range:{start:frame,end:frame >= range.end ? frames : range.end}});}
  function setOut() {edit({range:{start:frame < range.start ? 0 : range.start,end:frame+1}});}
  function stepHistory(delta:number) {
    stop();setIndex(Math.max(0,Math.min(history.length-1,index+delta)));
  }
  function advance() {
    const current = sequence.current;
    if (current !== null && current+1 < clips.length) {
      sequence.current=current+1;seek(clips[current+1].start);play();
    } else if (loop) {
      if (current !== null) sequence.current=0;
      seek(current === null ? range.start : clips[0].start);play();
    } else {
      jump((current === null ? range : clips[current]).end-1);
    }
  }
  useEffect(() => {if (!active) stop();}, [active]);
  useEffect(() => {
    const video = player.current;
    if (!video || !playing || !usable || !active) return;
    let request = 0;
    function tick() {
      if (!video || video.paused) return;
      const selected = sequence.current === null ? range : clips[sequence.current];
      const f = Math.floor(video.currentTime*fps + 0.0001);
      if (!video.seeking && f >= selected.end) advance();
      else if (!video.seeking && head.current!==f) {head.current=f;setFrame(f);}
      request=requestAnimationFrame(tick);
    }
    request=requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing,usable,range,loop,clips,active]);
  function onKey(event: KeyboardEvent) {
    if (!usable || event.altKey || (event.target as HTMLElement).closest('select,textarea,input,button,video,a')) return;
    const key=event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key !== 'z' && key !== 'y') return;
      stepHistory(key === 'y' || event.shiftKey ? 1 : -1);
    } else switch (key) {
      case ' ': toggle();break;
      case 'arrowleft':jump(frame-(event.shiftKey ? fps : 1));break;
      case 'arrowright':jump(frame+(event.shiftKey ? fps : 1));break;
      case 'a':jump(range.start);break;
      case 'e':jump(range.end-1);break;
      case 'i':setIn();break;
      case 'o':setOut();break;
      case 'x':edit({range:whole});break;
      case 'm':mark();break;
      case 'k':stop();break;
      case 'l':if(event.shiftKey)setLoop(!loop);else if (!playing)toggle();break;
      default:return;
    }
    event.preventDefault();
  }
  async function render() {
    stop();setRendering(true);setMessage('Rendering ' + total + ' frames…');
    try {
      const result = await bridgeRequest<{path:string;frames:number}>('framegen.render',
        {reviewId:state.reviewId,clips:listing,name,muted:silent,voiceId:replace?track?.id:undefined});
      setMessage('Rendered ' + result.frames + ' frames · ' + result.path);
      await refresh();
    } catch(error) {setMessage(String(error));} finally {setRendering(false);}
  }
  async function loadCatalog() {
    setCatalogStatus('Checking signature…');
    try {
      setCompanions(await bridgeRequest<Companion[]>('framegen.catalog'));
      setCatalogStatus('Signature verified');
    } catch(error) {setCatalogStatus(String(error));}
  }
  const label = (clip:Clip) => clip.start + ' – ' + (clip.end-1);
  return <div hidden={!active} className="fg" tabIndex={0} onKeyDown={onKey} aria-label="FrameGen timeline">
    <div className="fg-work">
      <div className="fg-stage" onClick={event=>event.currentTarget.parentElement?.parentElement?.focus()}>
        <video aria-label="Project video preview" controls playsInline preload="auto" muted={silent} ref={player} src={source.previewUrl ?? source.url}
          onLoadedMetadata={event=>{setReady(true);setFailure(false);reportPlayback(event.currentTarget);}}
          onError={()=>{setFailure(true);setReady(false);}}
          onPlay={event=>{
            if (usable && sequence.current===null && (event.currentTarget.currentTime*fps < range.start || event.currentTarget.currentTime*fps >= range.end)) seek(range.start);
            setPlaying(true);reportPlayback(event.currentTarget);
          }} onPause={event=>{setPlaying(false);reportPlayback(event.currentTarget);}}
          onSeeked={event=>{if (fps) {head.current=Math.min(frames-1,Math.floor(event.currentTarget.currentTime*fps));setFrame(head.current);}reportPlayback(event.currentTarget);}}
          onEnded={()=>{if(usable && (loop || sequence.current!==null))advance();}}/>
        {!ready && <div className="fg-load" role="status">{failure ? <>Preview unavailable. Check FFmpeg or the source file.
          <button onClick={()=>{setFailure(false);player.current?.load();}}>Retry</button></> : 'Preparing playback…'}</div>}
      </div>
      {panel && <aside className="fg-inspector">
        <header><strong>{panel}</strong><button aria-label="Close inspector" onClick={()=>setPanel(undefined)}><X size={15}/></button></header>
        {panel==='Edit' && <>
          <small>{source.width} × {source.height} · {fps.toFixed(3)} fps · {frames} frames</small>
          <p>In / out · {label(range)}</p>
          <div className="fg-row"><button disabled={!usable || clips.length>=32} onClick={()=>edit({clips:[...clips,range]})}><Scissors size={14}/> Add clip</button>
            <button title="Undo" disabled={!index} onClick={()=>stepHistory(-1)}><Undo2 size={15}/></button>
            <button title="Redo" disabled={index===history.length-1} onClick={()=>stepHistory(1)}><Redo2 size={15}/></button></div>
          {clips.map((c,i)=><div className="fg-row" key={i}>
            <button onClick={()=>jump(c.start)}>{i+1}. {label(c)}</button>
            {[-1,1].map(delta=><button key={delta} title={delta<0?'Move up':'Move down'} disabled={!clips[i+delta]} onClick={()=>{
              const next=[...clips];next.splice(i,1);next.splice(i+delta,0,c);edit({clips:next});
            }}>{delta<0?<ArrowUp size={14}/>:<ArrowDown size={14}/>}</button>)}
            <button title="Remove clip" onClick={()=>edit({clips:clips.filter((_,j)=>j!==i)})}><X size={14}/></button>
          </div>)}
          {clips.length>0 && <button disabled={!usable} onClick={()=>{if(previewing)return stop();sequence.current=0;setPreviewing(true);seek(clips[0].start);play();}}>{previewing?'Stop sequence':'Preview sequence'}</button>}
          <p>Export {clips.length ? 'sequence' : 'selection'} · {fps ? seconds(total) : 'Timing unavailable'}</p>
          <label>File name without extension<input value={name} maxLength={64} onChange={e=>setName(e.target.value)}/></label>
          <label><input type="checkbox" checked={silent} onChange={e=>{setSilent(e.target.checked);setReplace(false);}}/> Remove audio</label>
          {track && <><label><input type="checkbox" checked={replace} onChange={e=>{setReplace(e.target.checked);setSilent(false);}}/> Replace export audio with {track.engine}</label>
            {replace && <small>Starts at the first frame of the cut. The {track.seconds?.toFixed(2)} s track will be trimmed or padded with silence to fit. Preview plays the source.</small>}</>}
          <button className="primary-button" disabled={!usable || rendering || !name.trim()} onClick={()=>void render()}>{rendering?'Rendering…':'Render MP4'}</button>
          <small>Original resolution · up to 10 minutes · renders/framegen</small>
          <small>Clips and markers reset when you switch sources or close the project.</small>
          <p role="status">{message}</p>
        </>}
        {panel==='Voice' && <>
          <label>Local voice tool<select disabled={working} value={engine} onChange={e=>{
            setEngine(e.target.value);setVoice('');setResult(undefined);setStatus('');
          }}>{Object.entries(voiceActions).map(([action,label])=><optgroup key={action} label={label}>
            {tools.filter(t=>t.action===action).map(t=><option key={t.id} value={t.id} disabled={!!t.missing.length}>
              {t.label}{t.missing.length?' (missing files)':''}</option>)}
          </optgroup>)}</select></label>
          {speak ? <>
            <label>Narration<textarea rows={4} maxLength={320} value={text} disabled={working}
              placeholder="Write up to 60 words" onChange={e=>setText(e.target.value)}/></label>
            {voiceHint[engine] && <label>{engine==='qwen-voice-design'?'Voice description':'Voice name'}
              <input value={voice} disabled={working} maxLength={200} placeholder={voiceHint[engine]} onChange={e=>setVoice(e.target.value)}/></label>}
            {engine==='livekit' && <small>Publishes generated speech to a temporary local room. Preview plays the monitor’s received audio. No microphone.</small>}
          </> : tool && <small>{source.hasAudio ? 'Selected audio · '+seconds(range.end-range.start)+' · up to 30 s. Times are relative to In.' : 'Select a video with audio.'}</small>}
          <button className="primary-button" disabled={!tool || !!tool.missing.length || working || (speak?!text.trim():!usable || !source.hasAudio || range.end-range.start>fps*30)}
            onClick={()=>void runVoice()}>{working?'Working…':tool?voiceActions[tool.action]:'Unavailable'}</button>
          <small role="status">{status}</small>
          {result?.transcript!==undefined && <p>{result.transcript || 'No speech recognized.'}</p>}
          {result?.cosineSimilarity!==undefined && <p>Voice similarity · {result.cosineSimilarity.toFixed(3)} cosine</p>}
          {result?.segments?.length===0 && <p>No speech intervals detected.</p>}
          {result?.segments?.map((s,i)=><small key={i}>{s.speaker===undefined?'Speech':'Speaker '+s.speaker} · {s.start.toFixed(2)}–{s.end.toFixed(2)} s</small>)}
          {result?.words?.map((w,i)=><small key={i}>{w.word} · {w.start.toFixed(2)}–{w.end.toFixed(2)} s</small>)}
          {track && <>
            <strong>{track.engine} · {track.seconds?.toFixed(2)} s</strong>
            <audio aria-label="Voice output" src={track.url} controls onPlay={stop}/>
            <small>{track.receivedSamples && 'Monitor received '+track.receivedSamples+' samples. '}{track.path}</small>
            <button onClick={()=>{setReplace(true);setSilent(false);setPanel('Edit');}}>Use as export audio</button>
          </>}
          <button disabled={working} onClick={()=>void loadVoices()}>Recheck local files</button>
        </>}
        {panel==='Transcript' && (cues.length ? cues.map((cue,i)=><button key={i} disabled={!usable}
          aria-current={frame/fps>=cue.startSeconds && frame/fps<cue.endSeconds}
          onClick={()=>jump(Math.ceil(cue.startSeconds*fps))}>{cue.startSeconds.toFixed(1)}s · {cue.text}</button>) : <p>No subtitle track for this video.</p>)}
        {panel==='Tools' && <>
          <strong>Timeline shortcuts</strong><p>Focus the timeline. Space plays or pauses. Arrows move a frame. Hold Shift for one second.</p>
          <p>I / O set the range. X clears it. A / E jump to its ends. M toggles a marker. Shift + L loops.</p>
          <strong>FrameGen companions</strong>
          <button onClick={()=>void loadCatalog()}>Check signed catalog</button><small role="status">{catalogStatus}</small>
          {companions?.map(app=><a key={app.id} href={app.url} target="_blank" rel="noreferrer">{app.name} {app.version} <ExternalLink size={12}/><small>{app.purpose}</small></a>)}
        </>}
      </aside>}
    </div>
    <div className="fg-controls">
      <div className="fg-row">
        <button disabled={!ready} title="Play or pause" onClick={toggle}>{playing?<Pause size={15}/>:<Play size={15}/>}</button>
        <button disabled={!usable} title="Previous frame" onClick={()=>jump(frame-1)}><ChevronLeft size={16}/></button>
        <input aria-label="Go to frame" type="number" min={0} max={frames-1} disabled={!usable} value={frame} onFocus={event=>event.currentTarget.select()} onChange={e=>jump(Number(e.target.value))}/>
        <button disabled={!usable} title="Next frame" onClick={()=>jump(frame+1)}><ChevronRight size={16}/></button>
        <select aria-label="Playback speed" value={speed} onChange={e=>{const rate=Number(e.target.value);setSpeed(rate);if(player.current)player.current.playbackRate=rate;}}>
          {[0.25,0.5,0.75,1,1.25,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select>
        <button title="Loop selection" disabled={!usable} aria-pressed={loop} onClick={()=>setLoop(!loop)}><Repeat size={15}/></button>
        <button disabled={!usable} title="Set in point (I)" onClick={setIn}>In</button>
        <button disabled={!usable} title="Set out point (O)" onClick={setOut}>Out</button>
        <button disabled={!usable} title="Clear range (X)" onClick={()=>edit({range:whole})}>Clear</button>
        <button disabled={!usable} title="Toggle marker (M)" onClick={mark}><Flag size={14}/></button>
        <select aria-label="Timeline zoom" value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[1,2,4,8].map(n=><option key={n} value={n}>{n===1?'Fit':n+'×'}</option>)}</select>
        <span className="fg-spacer"/>
        {(['Edit','Voice','Transcript','Tools'] as const).map(p=><button key={p} aria-pressed={panel===p} onClick={()=>setPanel(panel===p?undefined:p)}>{p}</button>)}
        <button title="Toggle fullscreen" onClick={event=>{const el=event.currentTarget.closest('.fg')!;void (document.fullscreenElement?document.exitFullscreen():el.requestFullscreen()).catch(()=>player.current?.requestFullscreen());}}><Maximize size={14}/></button>
      </div>
      {frames>0 && <div className="fg-scroll"><div className="fg-track" style={{width:zoom*100+'%'}}>
        <div className="fg-range" style={{left:range.start/frames*100+'%',width:(range.end-range.start)/frames*100+'%'}}/>
        {cues.map((c,i)=><span key={i} className="fg-cue" style={{left:c.startSeconds*fps/frames*100+'%',width:(c.endSeconds-c.startSeconds)*fps/frames*100+'%'}}/>)}
        <input type="range" aria-label="Timeline scrubber" min={0} max={frames-1} disabled={!usable} value={frame}
          onChange={e=>jump(Number(e.target.value))} onPointerUp={e=>e.currentTarget.closest<HTMLElement>('.fg')?.focus()}/>
        {marks.map(n=><button key={n} title={'Frame '+n} aria-label={'Jump to marker '+n} style={{left:n/frames*100+'%'}} onClick={()=>jump(n)}/>)}
      </div></div>}
    </div>
  </div>;
}
