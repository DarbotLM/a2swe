import {useCallback, useEffect, useRef, useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {Camera, Film, Pause, Play, RefreshCw, Waves} from 'lucide-react';
import {FrameGenStudio} from './FrameGenStudio';
import {bridgeRequest, isNative, subscribeToBridgeEvents} from './bridge';
import type {BridgeEvent} from './types';
import type {ReviewListItem, ReviewState} from '../../../library/integrations/copilot/media-review.types';

type ImageResult = {mimeType: 'image/png'; data: string};
function reviewState(event: BridgeEvent): ReviewState | undefined {
  const state = event.data?.state;
  if (!state || typeof state !== 'object' || !('reviewId' in state) || typeof state.reviewId !== 'string'
    || !('playback' in state) || !('tracks' in state)) return undefined;
  return state as ReviewState;
}

function timeLabel(seconds: number) {
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
}

function mediaError(element: HTMLMediaElement) {
  switch (element.error?.code) {
    case MediaError.MEDIA_ERR_ABORTED: return 'Media loading was interrupted.';
    case MediaError.MEDIA_ERR_NETWORK: return 'The media service stopped sending data.';
    case MediaError.MEDIA_ERR_DECODE: return 'The player could not decode this preview.';
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED: return 'Preview unavailable or unsupported. Check FFmpeg and reopen the media.';
    default: return document.hidden ? 'Restore the review window to load the preview.'
      : `Waiting for preview metadata (network ${element.networkState}, ready ${element.readyState}). Retry when conversion finishes.`;
  }
}

function useProjectMedia(active: boolean, projectId: string, reportError: (error: unknown) => void) {
  const [items, setItems] = useState<ReviewListItem[]>();
  const pending = useRef(false);
  const refresh = useCallback(async () => {
    if (!isNative || !projectId || pending.current) return;
    pending.current = true;
    try {
      const result = await bridgeRequest<{items: ReviewListItem[]}>('review.list', {projectId});
      setItems(result.items);
    } finally { pending.current = false; }
  }, [projectId]);
  useEffect(() => {
    if (!active) return;
    const load = () => void refresh().catch(reportError);
    load();
    const interval = window.setInterval(load, 12000);
    return () => window.clearInterval(interval);
  }, [active, refresh, reportError]);
  return {items, refresh};
}

export function VideoTools({active, projectId, reportError}: {
  active: boolean; projectId: string; reportError: (error: unknown) => void;
}) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState('');
  const [opening, setOpening] = useState(false);
  const {items, refresh} = useProjectMedia(active, projectId, reportError);
  const exports = items?.filter(item => item.kind === 'video' && item.path.startsWith(`projects/${projectId}/renders/framegen/`)) ?? [];
  const path = exports.find(item => item.path === selected)?.path ?? exports[0]?.path;
  useEffect(() => {
    if (!active || !isNative || !projectId) return;
    let current = true;
    setError('');
    void invoke<string>('start_video_tools', {projectId}).then(value => {
      if (current) setUrl(value);
    }).catch(reason => {
      if (current) {setUrl('');setError(String(reason));}
    });
    return () => {current = false;};
  }, [active, projectId, attempt]);

  async function review() {
    if (!path || opening) return;
    setOpening(true);
    try {
      await bridgeRequest('review.open', {projectId, path, kind: 'video'});
    } catch (error) {reportError(error);} finally {setOpening(false);}
  }

  return <section className="studio-workspace tab-content" hidden={!active}>
    <div className="review-toolbar studio-toolbar"><strong>FrameGen</strong>
      {path ? <><select aria-label="Saved FrameGen video" className="studio-source" value={path}
        onChange={event => setSelected(event.target.value)}>
        {exports.map(item => <option key={item.id} value={item.path}>{item.title}</option>)}
      </select>
      <button className="primary-button" disabled={opening} onClick={() => void review()}>{opening ? 'Opening…' : 'Open in Media review'}</button></>
        : <span>Saved project videos appear here.</span>}
      <button className="secondary-button" disabled={!isNative || !projectId} onClick={() => void refresh().catch(reportError)}><RefreshCw size={15}/> Refresh</button>
    </div>
    {url ? <iframe title="FrameGen Video Tools" className="studio-frame" src={url}
      sandbox="allow-scripts allow-same-origin allow-forms allow-downloads" allow="fullscreen" allowFullScreen/>
      : <div className="review-toolbar" role="status">
        {!isNative ? 'Open the native desktop to run Video Tools.' : !projectId ? 'Choose a project to start Video Tools.' : error || 'Starting FrameGen Studio…'}
        {error && <button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Retry</button>}
      </div>}
  </section>;
}

export function StudioWorkspace({active, projectId, onActivate, onVideoTools, reportError}: {
  active: boolean; projectId: string; onActivate: () => void; onVideoTools: () => void; reportError: (error: unknown) => void;
}) {
  const [studio, setStudio] = useState<ReviewState>();
  const [scope, setScope] = useState('project');
  const [preview, setPreview] = useState<ReviewState>();
  const [videoPath, setVideoPath] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const {items,refresh} = useProjectMedia(active, projectId, reportError);
  const videos = items?.filter(item => item.kind === 'video') ?? [];
  const chosenVideo = videos.find(item => item.path === videoPath)?.path ?? videos[0]?.path;
  useEffect(() => {
    if (!active || !chosenVideo || scope !== 'project' || preview?.media?.path === chosenVideo) return;
    let current = true;
    void bridgeRequest<{state: ReviewState}>('review.open', {projectId, path: chosenVideo, kind: 'video', announce: false})
      .then(result => {
        if (!current) return;
        // Pin the first selection so a new render cannot replace the active edit on refresh.
        setVideoPath(chosenVideo);
        setPreview(result.state);
      })
      .catch(error => {if (current) reportError(error);});
    return () => {current = false;};
  }, [active, chosenVideo, projectId, reportError, scope, preview]);
  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    void subscribeToBridgeEvents(event => {
      const state = reviewState(event);
      if (event.event === 'review.opened' && state?.studio?.url &&
          state.projectId === (scope === 'project' ? projectId : undefined)) {
        setStudio(state);onActivate();
      }
    }).then(unlisten => {if (cancelled) unlisten(); else dispose = unlisten;}).catch(reportError);
    return () => {cancelled = true;dispose?.();};
  }, [onActivate, projectId, reportError, scope]);
  async function open() {
    setBusy(true);setNotice('');
    try {
      const result = await bridgeRequest<{state?: ReviewState}>('review.studio', scope === 'project' ? {projectId} : {});
      if (!result.state?.studio?.url) {
        setNotice(scope === 'project' ? 'No editable Studio bundle. Rendered project videos are available below.'
          : 'The template Studio bundle needs to be built.');
        return;
      }
      setStudio(result.state);
    } catch (error) { reportError(error); } finally { setBusy(false); }
  }
  return <section className="studio-workspace tab-content" hidden={!active}>
    <div className="review-toolbar studio-toolbar"><Film size={18}/><strong>FrameGen Studio</strong>
      <button className="secondary-button" disabled={!projectId} onClick={onVideoTools}>Video Tools</button>
      {!studio && scope === 'project' && chosenVideo && <select className="studio-source" aria-label="Project video" title={videos.find(item => item.path === chosenVideo)?.title} value={chosenVideo} onChange={event => setVideoPath(event.target.value)}>
        {videos.map(item => <option key={item.id} value={item.path}>{item.title}</option>)}
      </select>}
      <select aria-label="Studio source" value={scope} disabled={busy}
        onChange={event => {setScope(event.target.value);setStudio(undefined);setNotice('');}}>
        <option value="project">Project Studio</option><option value="template">Template Studio</option>
      </select>
      <button className="primary-button" disabled={!isNative || busy || (scope === 'project' && !projectId)} onClick={() => void open()}>
        <RefreshCw size={15}/>{busy ? 'Opening…' : 'Open Remotion'}
      </button>
      {studio && <button className="secondary-button" onClick={() => setStudio(undefined)}>Back to videos</button>}
    </div>
    {notice && <p className="review-note" role="status">{notice}</p>}
    {active && studio?.studio?.url && <iframe key={studio.reviewId} title="Remotion Studio" className="studio-frame" src={studio.studio.url}
          sandbox="allow-scripts allow-same-origin allow-downloads" allow="autoplay; fullscreen" allowFullScreen />}
    {scope === 'project' && chosenVideo
        ? preview?.media?.path === chosenVideo
          ? <FrameGenStudio key={preview.reviewId} state={preview} active={active && !studio} refresh={refresh}/>
          : <p role="status" className="review-note">Opening video…</p>
        : studio ? null
        : <div className="empty-state">{scope === 'project'
          ? items ? 'Project videos will appear here as renders finish.' : 'Loading project videos…'
          : 'Open the compiled template Studio.'}</div>}
  </section>;
}

export function MediaWorkspace({active, projectId, onActivate, reportError}: {
  active: boolean; projectId: string; onActivate: () => void; reportError: (error: unknown) => void;
}) {
  const {items, refresh} = useProjectMedia(active, projectId, reportError);
  const [review, setReview] = useState<ReviewState>();
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [frame, setFrame] = useState('');
  const [frameTime, setFrameTime] = useState(0);
  const [spectrogram, setSpectrogram] = useState('');
  const [evidenceKind, setEvidenceKind] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('video');
  const [captionOverlay, setCaptionOverlay] = useState(false);
  const media = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const current = useRef<ReviewState | undefined>(undefined);
  const lastUpdate = useRef(0);
  useEffect(() => {
    if (!active) media.current?.pause();
  }, [active]);
  const applyState = useCallback((state: ReviewState) => {
    if (current.current?.reviewId !== state.reviewId) {
      setFrame('');setSpectrogram('');setEvidenceKind('');setTime(state.playback.timeSeconds);setDuration(0);
    }
    current.current = state;setReview(state);
  }, []);
  const applyControl = useCallback(async (event: BridgeEvent) => {
    const data = event.data;
    if (!data || typeof data.reviewId !== 'string' || typeof data.requestId !== 'string' || current.current?.reviewId !== data.reviewId) return;
    onActivate();
    try {
      const element = media.current;
      if (!element || element.dataset.reviewId !== data.reviewId) throw new Error('The requested media player is not ready for playback control');
      if (element.error) throw new Error(mediaError(element));
      if (data.action === 'seek' && element.readyState === HTMLMediaElement.HAVE_NOTHING) await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => finish(new Error(mediaError(element))), 7000);
        const finish = (error?: Error) => {clearTimeout(timer);element.removeEventListener('loadedmetadata', loaded);element.removeEventListener('error', failed);error ? reject(error) : resolve();};
        const loaded = () => finish();
        const failed = () => finish(new Error(mediaError(element)));
        element.addEventListener('loadedmetadata', loaded, {once: true});element.addEventListener('error', failed, {once: true});
        if (element.networkState !== HTMLMediaElement.NETWORK_LOADING) element.load();
      });
      if (media.current !== element) throw new Error('The selected review changed during playback preparation.');
      if (data.action === 'seek') {
        if (typeof data.timeSeconds !== 'number' || !Number.isFinite(data.timeSeconds) || data.timeSeconds < 0 || data.timeSeconds > element.duration) throw new Error('Seek is outside this media duration');
        if (Math.abs(element.currentTime - data.timeSeconds) > 0.01) await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => {element.removeEventListener('seeked', done);reject(new Error('Media seek timed out'));}, 7000);
          const done = () => {clearTimeout(timer);resolve();};
          element.addEventListener('seeked', done, {once: true});element.currentTime = data.timeSeconds as number;
        });
      } else if (data.action === 'play') await element.play();
      else if (data.action === 'pause') element.pause();
      else throw new Error('Unsupported playback action');
      setTime(element.currentTime);
      await bridgeRequest('review.ack', {reviewId: data.reviewId, requestId: data.requestId, timeSeconds: element.currentTime, playing: !element.paused});
    } catch (error) {
      reportError(error);
      await bridgeRequest('review.ack', {reviewId: data.reviewId, requestId: data.requestId, error: error instanceof Error ? error.message : String(error)});
    }
  }, [onActivate, reportError]);
  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    void subscribeToBridgeEvents(event => {
      const state = reviewState(event);
      if (event.event === 'review.opened' && state?.projectId === projectId && state?.media && state.media.kind !== 'studio') {
        applyState(state);onActivate();
      } else if (event.event === 'review.state' && state && state.reviewId === current.current?.reviewId) applyState(state);
      else if (event.event === 'review.control.requested') void applyControl(event).catch(reportError);
      else if (event.event === 'review.progress' && event.data && event.data.reviewId === current.current?.reviewId) setProgress(`${event.data.action}: ${event.data.status}`);
    }).then(unlisten => {if (cancelled) unlisten();else dispose = unlisten;}).catch(reportError);
    return () => {cancelled = true;dispose?.();};
  }, [applyControl, applyState, onActivate, projectId, reportError]);
  async function open(item: ReviewListItem) {
    setBusy(true);
    const previous = current.current?.reviewId;
    try {
      const result = await bridgeRequest<{state: ReviewState}>('review.open', {projectId, path: item.path, kind: item.kind});
      if (current.current?.reviewId === previous || current.current?.reviewId === result.state.reviewId) applyState(result.state);
    }
    catch (error) {reportError(error);} finally {setBusy(false);}
  }
  async function image(kind: 'frame' | 'spectrogram') {
    if (!review) return;
    const captureTime = media.current?.dataset.reviewId === review.reviewId ? media.current.currentTime : time;
    setBusy(true);
    try {
      const result = await bridgeRequest<ImageResult>(`review.${kind}`, {reviewId: review.reviewId, ...(kind === 'frame' ? {timeSeconds: captureTime} : {})});
      if (current.current?.reviewId !== review.reviewId) return;
      const url = `data:${result.mimeType};base64,${result.data}`;
      if (kind === 'frame') {setFrame(url);setFrameTime(captureTime);} else setSpectrogram(url);
    } catch (error) {reportError(error);} finally {setBusy(false);}
  }
  function reportPlayback(force = false) {
    const element = media.current, state = current.current;
    if (!element || !state || element.dataset.reviewId !== state.reviewId) return;
    setTime(element.currentTime);
    if (!force && Date.now() - lastUpdate.current < 750) return;
    lastUpdate.current = Date.now();
    void bridgeRequest('review.update', {reviewId: state.reviewId, timeSeconds: element.currentTime, playing: !element.paused, rate: element.playbackRate}).catch(reportError);
  }
  function seek(seconds: number) {
    if (!review) return;
    void bridgeRequest('review.seek', {reviewId: review.reviewId, timeSeconds: seconds}).catch(reportError);
  }
  const cues = review?.tracks.subtitleCues ?? review?.tracks.subtitles.flatMap(track => track.cues ?? []) ?? [];
  const selectedCue = cues.find(cue => time >= cue.startSeconds && time < cue.endSeconds);
  const evidence = review?.analysis?.evidence ?? [];
  const findings = review?.analysis?.findings ?? [];
  const shownEvidence = evidence.find(entry => entry.kind === evidenceKind);
  const displayed = (items ?? []).filter(item => item.kind !== 'studio' && (filter === 'all' || item.kind === filter));
  return <section className="media-workspace tab-content" hidden={!active}>
    <div className="review-toolbar"><Film size={18}/><strong>Project media</strong>
      <select aria-label="Output media type" value={filter} onChange={event => setFilter(event.target.value)}><option value="video">Videos</option><option value="audio">Audio</option><option value="image">Images</option><option value="all">All media</option></select>
      <button className="secondary-button" disabled={!isNative || !projectId} onClick={() => void refresh().catch(reportError)}><RefreshCw size={15}/> Refresh</button>
      <span role="status">{progress}</span>
    </div>
    <div className="media-review-layout"><aside className="media-output-list">
      {displayed.map(item => <button key={item.id} title={item.path} className={review?.media?.path === item.path ? 'selected' : ''} disabled={busy} onClick={() => void open(item)}>
        <strong>{item.title}</strong>
        {item.tags?.length ? <span>{item.tags.join(' · ')}</span> : null}
        <span>{item.byteSize ? `${(item.byteSize / 1e6).toFixed(1)} MB` : item.kind}{item.hasSubtitles && ' · Captions'}</span>
      </button>)}
      {!displayed.length && <p>{items ? 'No matching media yet. New renders appear here automatically.' : 'Loading project media…'}</p>}
    </aside><div className="media-inspector">
      {review?.media?.url ? <>
        <div className="media-stage">
          {review.media.kind === 'video' ? <video key={review.reviewId} data-review-id={review.reviewId} ref={element => {media.current = element;}} src={review.media.previewUrl ?? review.media.url}
            controls playsInline preload="auto" onTimeUpdate={() => reportPlayback()} onPlay={() => reportPlayback(true)} onPause={() => reportPlayback(true)}
            onSeeked={() => reportPlayback(true)} onLoadedMetadata={() => {setDuration(media.current?.duration ?? 0);reportPlayback(true);}}
            onError={event => reportError(mediaError(event.currentTarget))} />
            : review.media.kind === 'audio' ? <audio key={review.reviewId} data-review-id={review.reviewId} ref={element => {media.current = element;}} src={review.media.url} controls preload="metadata"
                onTimeUpdate={() => reportPlayback()} onPlay={() => reportPlayback(true)} onPause={() => reportPlayback(true)} onSeeked={() => reportPlayback(true)}
                onLoadedMetadata={() => {setDuration(media.current?.duration ?? 0);reportPlayback(true);}} onError={() => reportError('Audio could not be decoded.')} />
              : <img src={review.media.url} alt={review.media.path}/>}
        </div>
        {(captionOverlay || review.media.kind === 'audio') && <p className="review-caption">{selectedCue?.text || 'No active cue'}</p>}
        <div className="review-toolbar">{['video', 'audio'].includes(review.media.kind) && <><button className="secondary-button" disabled={!duration} onClick={() => void bridgeRequest('review.play', {reviewId: review.reviewId}).catch(reportError)}><Play size={14}/> {duration ? 'Play' : 'Loading…'}</button>
          <button className="secondary-button" onClick={() => void bridgeRequest('review.pause', {reviewId: review.reviewId}).catch(reportError)}><Pause size={14}/> Pause</button>
          <input aria-label="Review timestamp" type="number" min={0} max={duration || undefined} step={0.1} value={Number(time.toFixed(1))} onChange={event => seek(Number(event.target.value))}/>
          <span>{timeLabel(time)} / {timeLabel(duration)}</span></>}
          {review.media.kind === 'video' && <label><input type="checkbox" checked={captionOverlay} onChange={event => setCaptionOverlay(event.target.checked)}/> Transcript</label>}
          {review.media.kind === 'video' && <button className="secondary-button" disabled={busy} onClick={() => void image('frame')}><Camera size={14}/> Capture frame</button>}
          {['video', 'audio'].includes(review.media.kind) && <button className="secondary-button" disabled={busy} onClick={() => void image('spectrogram')}><Waves size={14}/> Spectrogram</button>}
          {evidence.length > 0 && <select aria-label="Measured evidence" value={evidenceKind} onChange={event => setEvidenceKind(event.target.value)}>
            <option value="">Measured evidence...</option>
            {evidence.map(entry => <option key={entry.kind} value={entry.kind}>{entry.title}</option>)}
          </select>}
        </div>
        <p className="review-note">{review.media.path}{review.media.digest ? ` · SHA-256 ${review.media.digest}` : ''}</p>
        {spectrogram && <figure className="spectrogram-view"><img src={spectrogram} alt="Measured frequency energy over time for the selected media"/><figcaption>Measured audio spectrogram. Use source/encoded QC and listening together; this image alone does not establish perceptual quality.</figcaption></figure>}
        {shownEvidence && <figure className="spectrogram-view"><img src={shownEvidence.url} alt={`${shownEvidence.title} for ${review.media.path}`}/><figcaption>{shownEvidence.title} from revisions-analyze · {shownEvidence.path}</figcaption></figure>}
        {frame && <figure className="captured-frame"><img src={frame} alt={`Decoded video frame at ${timeLabel(frameTime)}`}/><figcaption>Decoded frame at {timeLabel(frameTime)}</figcaption></figure>}
        <details className="review-evidence"><summary>Subtitles and quality evidence ({cues.length} cues, {findings.length} findings)</summary>
          <div className="subtitle-list">{cues.map((cue, index) => <button key={`${index}-${cue.startSeconds}`} className={selectedCue === cue ? 'active' : ''} onClick={() => seek(cue.startSeconds)}>
            <time>{timeLabel(cue.startSeconds)}</time><span>{cue.text}</span></button>)}</div>
          {!cues.length && <p>No subtitle track is bound to this output.</p>}
          {findings.map((finding, index) => <p key={`${finding.code}-${index}`}><strong>{finding.severity} · {finding.code}</strong>: {finding.message}</p>)}
          {review.qc.receipts.map(receipt => <p key={receipt.path}><strong>{receipt.kind}</strong>: {receipt.path} {receipt.summary}</p>)}
        </details>
      </> : <div className="empty-state">Select a project output to review playback, captions and quality evidence.</div>}
    </div></div>
  </section>;
}
