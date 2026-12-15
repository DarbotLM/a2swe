import {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {catalog, LibraryShell, Modal, Player, Poster, SourceLink, Stats, videos, type Project, type Video} from '../components/library/shared';

import {conkerProject} from '../components/library/conker';
import {VideoFlipcard} from '../components/library/VideoFlipcard';
import {parseReviews, rankScore, reviewFor, reviewKey, reviewStorageKey} from '../components/library/flipcards.mjs';

type Review = {vote: -1 | 0 | 1; comment: string};
type Reviews = Record<string, Review>;

function RevisionViewer({video, onClose}: {video: Video; onClose: () => void}) {
  const project = catalog.projects.find((item) => item.id === video.projectId)!;
  const [compare, setCompare] = useState(video.visualRegeneration
    ? project.revisions.find((item) => item.visualGroupId === video.visualGroupId && !item.visualRegeneration && item.movie)?.id ?? '' : '');
  const other = videos.find((item) => item.id === compare);
  return <Modal title={video.title} onClose={onClose}>
    <p className="library-notice">{project.note}</p>
    <div className={other ? 'library-comparison' : ''}>
      <section><h3>{video.title}</h3><Player key={video.id} video={video} /></section>
      {other && <section><h3>{other.title}</h3><Player key={other.id} video={other} /></section>}
    </div>
    <label className="library-field">Compare another render
      <select value={compare} onChange={(event) => setCompare(event.target.value)}>
        <option value="">No comparison</option>
        {project.revisions.filter((item) => item.id !== video.id && item.movie).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    <p className="library-meta">Independent playback controls let you pause and seek each revision. Original, Editorial and Studio identify visual comparisons; narration voice and engine remain separate.</p>
    {video.visualRegeneration && <p className="library-notice">Visual review is pending. This reference recomposition preserves the original narration and picture. <SourceLink source={video.originalSource ?? video.source}>Original video</SourceLink>
      {video.visualRegeneration.evidencePath && <> / <SourceLink source={`projects/${video.projectId}/${video.visualRegeneration.evidencePath}`}>Design evidence</SourceLink></>}</p>}
    {other?.digest === video.digest && <p className="library-notice">These revisions contain identical movie bytes (matching SHA-256).</p>}
    <details><summary>File integrity and evidence</summary>
      <p>SHA-256 <code className="library-digest">{video.digest}</code></p>
      <div className="library-actions"><SourceLink source={video.source}>Source movie</SourceLink>
        {video.visualRegeneration?.evidencePath && <><SourceLink source={`projects/${video.projectId}/${video.visualRegeneration.evidencePath}/review.json`}>Technical comparison</SourceLink>
          <SourceLink source={`projects/${video.projectId}/${video.visualRegeneration.evidencePath}/comparison.jpg`}>Before and after frames</SourceLink></>}
        {video.qc ? <SourceLink source={video.qc}>Matching media analysis</SourceLink> : <span>No matching media analysis recorded.</span>}
        {project.evidence.map((source) => <SourceLink key={source} source={source} />)}
      </div>
    </details>
    <Link className="button button--primary" to={`/tagging?video=${encodeURIComponent(video.id)}`}>Tag this revision</Link>
  </Modal>;
}

function ProjectCard({project, video, onPlay, reviews, ready, save}: {
  project: Project; video?: Video; onPlay: (video: Video) => void; reviews: Reviews;
  ready: boolean; save: (video: Video, patch: Partial<Review>) => boolean;
}) {
  const [revisionId, setRevisionId] = useState(video?.id ?? project.revisions[0]?.id ?? '');
  const [flipped, setFlipped] = useState(false);
  const flipButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!flipped && restoreFocus.current) {flipButton.current?.focus(); restoreFocus.current = false;}
  }, [flipped]);
  const selected = video ?? project.revisions.find((item) => item.id === revisionId) ?? project.revisions[0];
  const review = reviewFor(selected, reviews);
  if (flipped) return <article className="library-card">
    <VideoFlipcard key={selected ? reviewKey(selected) : project.id} project={project} video={selected}
      review={review} editable={ready} save={save} close={() => {restoreFocus.current = true; setFlipped(false);}} />
  </article>;
  return <article className="library-card">
    {selected?.externalEvidence ? <Poster video={selected} /> : selected ? <button className="library-play" onClick={() => onPlay(selected)} aria-label={`Play ${selected.title}`}>
      <Poster video={selected} /><span className="library-play-icon" aria-hidden="true">&#9654;</span>
    </button> : <div className="library-unrendered"><span aria-hidden="true">&#9719;</span><strong>No video rendered</strong><p>Evidence and next steps below</p></div>}
    <div className="library-card-body">
      <div className="library-meta"><span className={`library-badge ${selected ? '' : 'library-badge--warning'}`}>{selected?.state ?? 'Not rendered'}</span>
        {selected && !selected.externalEvidence && <span className="library-badge">{selected.visualLabel ?? 'Original'}</span>}
        {selected?.visualRegeneration && <span className="library-badge library-badge--warning">Visual review pending</span>}
        <span>{project.revisions.length} renders</span>
        {review.vote !== 0 && <span className="library-badge">{review.vote > 0 ? '👍 Ranked up' : '👎 Ranked down'}</span>}</div>
      <h2>{video ? video.title : project.title}</h2><p>{project.description}</p>
      {selected && !video && <label className="library-field">Revision
        <select value={selected.id} onChange={(event) => setRevisionId(event.target.value)}>
          {project.revisions.map((item) => <option key={item.id} value={item.id}>{item.revision}{item.voice ? ` / ${item.voice}` : ''} / {item.externalEvidence ? 'SWE Swarm source' : `${item.visualLabel ?? 'Original'}${item.latest ? ' / current' : item.movie ? ' / previous' : ' / repository only'}`}</option>)}
        </select>
      </label>}
      {selected?.externalEvidence ? <div className="library-actions"><SourceLink source={selected.source}>Watch at source</SourceLink></div> : selected ? <div className="library-actions">
        <button className="library-primary" onClick={() => onPlay(selected)}>Watch &amp; compare</button>
        <Link to={`/tagging?video=${encodeURIComponent(selected.id)}`}>Add feedback</Link>
      </div> : <><ul className="library-blockers">{project.blockers.map((reason) => <li key={reason}>{reason}</li>)}</ul>
        <details><summary>Why it stopped</summary><p>{project.note}</p></details></>}
      <div className="library-actions library-card-footer"><button type="button" ref={flipButton} onClick={() => setFlipped(true)}>Flipcard details</button>{project.evidence.slice(0, 2).map((source) => <SourceLink key={source} source={source} />)}</div>
    </div>
  </article>;
}

const whiteout = {
  title: 'Whiteout / 3D motion guides and single-shot revisions',
  author: 'Chase AI (@chase.h.ai)',
  url: 'https://www.instagram.com/p/Dg61ZtSnIhO/',
  summary: 'Chase AI compares C++, Three.js and Blender for building and revising a motion guide. To fix an early reveal, the creator used two frames to generate a three-second replacement in HappyWan and spliced it into the film with FFmpeg.',
};

export default function VideoLibrary() {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [filter, setFilter] = useState('all');
  const [visualFilter, setVisualFilter] = useState('all');
  const [allRevisions, setAllRevisions] = useState(false);
  const [selected, setSelected] = useState<Video | null>(null);
  const [order, setOrder] = useState('catalog');
  const [reviews, setReviews] = useState<Reviews>({});
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  useEffect(() => {
    function refresh() {
      try {
        setReviews(parseReviews(window.localStorage.getItem(reviewStorageKey)));
        setReady(true); setStorageError('');
      } catch {
        setReady(false); setStorageError('Local Flipcard reviews could not be read. Existing data was not changed.');
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === reviewStorageKey || event.key === null) refresh();
    }
    refresh();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function saveReview(video: Video, patch: Partial<Review>) {
    if (!ready) return false;
    try {
      const latest = parseReviews(window.localStorage.getItem(reviewStorageKey));
      const key = reviewKey(video);
      const updated = {...reviewFor(video, latest), ...patch};
      if (updated.vote || updated.comment) latest[key] = updated;
      else delete latest[key];
      window.localStorage.setItem(reviewStorageKey, JSON.stringify({version: 1, reviews: latest}));
      setReviews(latest); setStorageError(''); return true;
    } catch {
      setStorageError('Local Flipcard review could not be saved. Existing data was not changed.');
      return false;
    }
  }

  const showWhiteout = (source === 'all' || source === 'instagram') &&
    filter === 'all' && visualFilter === 'all' &&
    [whiteout.title, whiteout.author, whiteout.summary, whiteout.url, 'Instagram GPT-6.3 Astra']
      .join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const libraryProjects = source === 'instagram' ? [] : source === 'swarm' ? [conkerProject] :
    source === 'a2swe' ? catalog.projects : [...catalog.projects, conkerProject];
  const projects = libraryProjects.map((project) => ({...project, revisions: project.revisions.filter((video) =>
    visualFilter === 'all' || (!video.externalEvidence && (video.visualLabel ?? 'Original') === visualFilter))})).filter((project) =>
    (visualFilter === 'all' || project.revisions.length > 0) &&
    (filter === 'all' || (filter === 'rendered' ? project.revisions.length > 0 : project.revisions.length === 0)) &&
    `${project.title} ${project.description} ${project.revisions.map((v) => v.title).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const showRevisions = allRevisions || order === 'ranking';
  const cards = projects.flatMap((project): {project: Project; video?: Video}[] =>
    showRevisions && project.revisions.length ? project.revisions.map((video) => ({project, video})) : [{project}]);
  if (order === 'ranking') cards.sort((a, b) => rankScore(b.video, reviews) - rankScore(a.video, reviews));
  return <LibraryShell title="Video Library" description="Watch the work. Compare the iterations. See exactly what shipped as a candidate and what is still waiting to be made.">
    <Stats items={[{value: videos.length, label: 'Playable A2SWE renders'}, {value: catalog.projects.flatMap((p) => p.revisions).length, label: 'Recorded A2SWE renders'}, {value: catalog.projects.length, label: 'A2SWE projects'}, {value: conkerProject.revisions.length, label: 'SWE Swarm source videos'}]} />
    <p className="library-notice">Every project keeps its render history in <code>renders/&lt;project&gt;-&lt;year&gt;-&lt;NN&gt;/</code>. The current revision provides one full render per narration voice and engine; older revisions remain in the repository with their measured analysis. <Link to="/docs/platform/video-library">Catalog contract</Link></p>
    <div className="library-toolbar">
      <label className="library-field library-search">Search projects and references<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Copilot, Datadog, Microsoft..." /></label>
      <label className="library-field">Production state<select value={filter} disabled={source === 'instagram'} onChange={(event) => setFilter(event.target.value)}><option value="all">All projects</option><option value="rendered">Has video</option><option value="blocked">Not rendered</option></select></label>
      <label className="library-field">Visual version<select value={visualFilter} disabled={source === 'swarm' || source === 'instagram'} onChange={(event) => setVisualFilter(event.target.value)}><option value="all">All visuals</option>{['Original', 'Editorial', 'Studio'].map((label) => <option key={label}>{label}</option>)}</select></label>
      <label className="library-field">Source<select value={source} onChange={(event) => {setSource(event.target.value); if (['swarm', 'instagram'].includes(event.target.value)) setVisualFilter('all'); if (event.target.value === 'instagram') setFilter('all');}}><option value="all">All sources</option><option value="a2swe">A2SWE</option><option value="swarm">SWE Swarm</option><option value="instagram">Instagram</option></select></label>
      <label className="library-field">Sort<select value={order} onChange={(event) => setOrder(event.target.value)}><option value="catalog">Catalog order</option><option value="ranking">My ranking</option></select></label>
      <label className="library-checkbox"><input type="checkbox" checked={showRevisions} disabled={order === 'ranking'} onChange={(event) => setAllRevisions(event.target.checked)} />Show every render</label>
    </div>
    {storageError && <p role="alert" className="library-error">{storageError}</p>}
    {order === 'ranking' && <p className="library-notice">My ranking shows individual renders. Thumbs up first, then unranked, then thumbs down. Ties keep catalog order. Rankings stay in this browser.</p>}
    <p role="status">{cards.length} {showRevisions ? 'items' : 'projects'} shown{showWhiteout && ' · 1 external reference'}</p>
    {showWhiteout && <article id="whiteout" className="library-notice" style={{scrollMarginTop: '6rem'}}>
      <div className="library-meta">External reference · Instagram · {whiteout.author}</div>
      <h2>{whiteout.title}</h2>
      <p>{whiteout.summary}</p>
      <a href={whiteout.url} target="_blank" rel="noopener noreferrer">View the original post on Instagram ↗</a>
    </article>}
    <div className="library-grid">{cards.map(({project, video}) =>
      <ProjectCard key={video ? `render:${video.id}` : `project:${project.id}`} project={project} video={video}
        onPlay={setSelected} reviews={reviews} ready={ready} save={saveReview} />)}</div>
    {!projects.length && !showWhiteout && <p className="library-empty">No projects match. Change the search or production-state filter.</p>}
    {selected && <RevisionViewer video={selected} onClose={() => setSelected(null)} />}
  </LibraryShell>;
}
