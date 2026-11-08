import {useEffect, useMemo, useState} from 'react';
import {FolderPlus, Sparkles, X} from 'lucide-react';
import {bridgeRequest, isNative} from './bridge';
import type {GenerationRequest} from '../../../packages/core/src/contracts.generated';
import type {LibraryItem} from './types';

export type GenerationLaunch = {projectId: string; path: string; sessionId: string; state: string; requestPath: string};
type OutputFormat = GenerationRequest['formats'][number];
type GenerationDraft = Partial<Omit<GenerationRequest, 'schemaVersion' | 'sources' | 'libraryPaths' | 'formats'>> & {
  brief: string; sources?: string[]; libraryPaths?: string[]; formats?: OutputFormat[];
};
const formats: {id: GenerationRequest['formats'][number]; name: string}[] = [
  {id: 'remotion', name: 'Video + narration'}, {id: 'pptx', name: 'PowerPoint'}, {id: 'pdf', name: 'PDF'},
  {id: 'docx', name: 'Word'}, {id: 'html', name: 'HTML'}, {id: 'adaptiveDeck', name: 'AdaptiveDeck'},
  {id: 'png', name: 'PNG'}, {id: 'jpeg', name: 'JPEG'}
];

export function NewProject({library, profiles, selected, onClose, onLaunched, reportError, busyAgent}: {
  library: LibraryItem[]; profiles: LibraryItem[]; selected: string[]; onClose: () => void;
  onLaunched: (launch: GenerationLaunch, mode: 'guided' | 'auto') => Promise<void>; reportError: (error: unknown) => void; busyAgent: boolean;
}) {
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [idEdited, setIdEdited] = useState(false);
  const [kind, setKind] = useState<GenerationRequest['kind']>('topic');
  const [audience, setAudience] = useState('Executive decision-makers');
  const [brief, setBrief] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [brandUrl, setBrandUrl] = useState('');
  const [distribution, setDistribution] = useState<'' | 'internal' | 'external'>('');
  const [paths, setPaths] = useState(selected);
  const [query, setQuery] = useState('');
  const [voiceProfile, setVoiceProfile] = useState(profiles.find(p => p.id === 'am_michael')?.id ?? profiles[0]?.id ?? '');
  const [voiceEdited, setVoiceEdited] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [outputs, setOutputs] = useState<OutputFormat[]>(formats.map(f => f.id));
  const [mode, setMode] = useState<'guided' | 'auto'>('auto');
  const [timeout, setRunTimeout] = useState<NonNullable<GenerationRequest['timeout']>>('1h');
  const [quickPass, setQuickPass] = useState(false);
  const [precisionPreset, setPrecisionPreset] = useState<NonNullable<GenerationRequest['precisionPreset']>>('standard');
  const [proMode, setProMode] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!voiceProfile && profiles.length) setVoiceProfile(profiles.find(p => p.id === 'am_michael')?.id ?? profiles[0].id);
  }, [profiles, voiceProfile]);
  const candidates = useMemo(() => {
    const seen = new Set<string>();
    return library.filter(item => item.path?.startsWith('library/') && !item.extractionStatus?.startsWith('protected'))
      .filter(item => { if (seen.has(item.path!)) return false; seen.add(item.path!); return true; })
      .filter(item => `${item.title ?? item.name} ${item.description ?? ''}`.toLowerCase().includes(query.toLowerCase()));
  }, [library, query]);
  async function generate() {
    setError('');
    const sources = [...new Set(sourceText.split(/\r?\n/).map(value => value.trim()).filter(Boolean))];
    if (!brief.trim()) { setError('Tell a2swe what you want to create.'); return; }
    if ((id && !/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) || !outputs.length || (voiceEdited && !voiceProfile)) {
      setError('Check the optional project ID, voice and output choices in Pro mode.'); return;
    }
    for (const source of sources) {
      try {
        const url = new URL(source);
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Unsupported source');
      } catch { setError(`Use a public HTTP/HTTPS URL without credentials: ${source}`); return; }
    }
    if (sources.length > 20 || paths.length > 40) { setError('Choose at most 20 URLs and 40 library items.'); return; }
    const brand = brandUrl.trim();
    if (brand) {
      try {
        const url = new URL(brand);
        if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Unsupported brand site');
      } catch { setError(`Use a public HTTPS brand site without credentials: ${brand}`); return; }
    }
    const request: GenerationDraft = {
      brief: brief.trim(),
      ...(id ? {id} : {}), ...(name.trim() ? {name: name.trim()} : {}),
      ...(kind !== 'topic' ? {kind} : {}),
      ...(audience !== 'Executive decision-makers' ? {audience} : {}),
      ...(sources.length ? {sources} : {}),
      ...(brand ? {brandUrl: brand} : {}),
      ...(distribution ? {distribution} : {}),
      ...(paths.length ? {libraryPaths: paths} : {}),
      ...(voiceEdited ? {voiceProfile} : {}),
      ...(speed !== 1 ? {speed} : {}),
      ...(outputs.length !== formats.length ? {formats: outputs} : {}),
      ...(mode !== 'auto' ? {mode} : {}),
      ...(timeout !== '1h' ? {timeout} : {}),
      ...(quickPass ? {quality: 'quick' as const} : {}),
      ...(precisionPreset !== 'standard' ? {precisionPreset} : {})
    };
    setStarting(true);
    try {
      const launch = await bridgeRequest<GenerationLaunch>('project.generate', request);
      await onLaunched(launch, mode);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      reportError(cause);
    } finally { setStarting(false); }
  }
  return <div className="settings-backdrop"><form className={`new-project-dialog ${proMode ? '' : 'quick-project-dialog'}`} aria-label="New a2swe project" onSubmit={event => {event.preventDefault();void generate();}}>
    <header><div><span className="eyebrow">Prompt to production</span><h2><FolderPlus size={21}/> New project</h2></div><button type="button" className="icon-button" aria-label="Close new project" disabled={starting} onClick={onClose}><X size={18}/></button></header>
    <label className="quick-project-prompt">What would you like to create?<textarea autoFocus aria-label="Project brief" rows={5} maxLength={12000} value={brief} onChange={event => setBrief(event.target.value)} placeholder="Explain our product for engineering leaders... or paste a company, product or documentation URL." required/></label>
    <p className="quick-project-summary"><strong>Your domain agent + {outputs.length === formats.length ? 'all presentation materials' : 'your selected materials'}.</strong> {formats.filter(format => outputs.includes(format.id)).map(format => format.name).join(', ')}. a2swe researches, builds, refines and verifies{mode === 'auto' ? ' automatically' : ' with tool approvals'}.</p>
    <div className="pro-mode-toggle"><button type="button" className="secondary-button" aria-expanded={proMode} aria-controls="project-pro-settings" onClick={() => setProMode(value => !value)}>{proMode ? 'Hide Pro settings' : 'Pro mode'}</button>
      <span>{paths.length ? `${paths.length} library item${paths.length === 1 ? '' : 's'} attached · ` : ''}{mode === 'auto' ? 'Auto generation' : 'Guided generation'}{outputs.length !== formats.length ? ` · ${outputs.length} selected formats` : ''}</span></div>
    <div id="project-pro-settings" className="new-project-columns" hidden={!proMode}><section>
      <label>Audience<input aria-label="Project audience" maxLength={200} value={audience} onChange={event => setAudience(event.target.value)}/></label>
      <label>Project name (optional)<input aria-label="Project name" placeholder="From your prompt" maxLength={160} value={name} onChange={event => {
        setName(event.target.value);
        if (!idEdited) setId(event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80));
      }}/></label>
      <div className="form-row"><label>Project ID (optional)<input aria-label="Project ID" placeholder="Generated automatically" pattern="[a-z0-9][a-z0-9-]{0,79}" value={id} onChange={event => {setIdEdited(true);setId(event.target.value);}}/></label>
        <label>Context type<select aria-label="Context type" value={kind} onChange={event => setKind(event.target.value as GenerationRequest['kind'])}>
          {['topic', 'company', 'customer', 'framework', 'repository', 'tool'].map(k => <option key={k} value={k}>{k === 'tool' ? 'product / tool' : k}</option>)}
        </select></label></div>
      <label>Source URLs (one per line)<textarea aria-label="Project source URLs" rows={3} value={sourceText} onChange={event => setSourceText(event.target.value)} placeholder="https://company.example/product&#10;https://docs.example/overview"/></label>
      <label>Brand site (optional)<input aria-label="Brand site URL" type="url" maxLength={2048} placeholder="https://company.example — colors and fonts for every output" value={brandUrl} onChange={event => setBrandUrl(event.target.value)}/></label>
      <label>Align for<select aria-label="Audience alignment" value={distribution} onChange={event => setDistribution(event.target.value as '' | 'internal' | 'external')}>
        <option value="">Automatic: from the cited sources</option>
        <option value="internal">Internal: may use internal sources, marked Internal</option>
        <option value="external">External: public or customer-shared sources only</option>
      </select></label>
      <div className="form-row"><label>Voice<select aria-label="Project voice" value={voiceProfile} onChange={event => {setVoiceEdited(true);setVoiceProfile(event.target.value);}}>
        {!profiles.length && <option value="">No voice profiles loaded</option>}
        {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name ?? profile.title ?? profile.id}</option>)}
      </select></label><label>Speech speed<input aria-label="Speech speed" type="number" min={0.5} max={2} step={0.05} value={speed} onChange={event => setSpeed(Number(event.target.value))}/></label></div>
      <div className="form-row"><label>Run time limit<select aria-label="Run time limit" value={timeout} onChange={event => setRunTimeout(event.target.value as NonNullable<GenerationRequest['timeout']>)}>
        {[['5m', '5 minutes'], ['10m', '10 minutes'], ['15m', '15 minutes'], ['30m', '30 minutes'], ['1h', '1 hour (full run)']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label><label>Review precision<select aria-label="Review precision" value={precisionPreset} onChange={event => setPrecisionPreset(event.target.value as NonNullable<GenerationRequest['precisionPreset']>)}>
        {[['draft', 'Draft: 2 rounds'], ['standard', 'Standard: 4 rounds'], ['high', 'High: 6 rounds'], ['maximum', 'Maximum: 8 rounds']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label></div>
      <label><input type="checkbox" aria-label="Quick pass" checked={quickPass} onChange={event => setQuickPass(event.target.checked)}/> Quick pass: full pipeline and gates, lighter 15 fps video, same audio</label>
      <fieldset><legend>Generate outputs</legend><div className="output-options">{formats.map(format => <label key={format.id}><input type="checkbox" checked={outputs.includes(format.id)} onChange={event => setOutputs(current => event.target.checked ? [...current, format.id] : current.filter(value => value !== format.id))}/>{format.name}</label>)}</div></fieldset>
    </section><section>
      <h3>Attach library context <span className="count">{paths.length}</span></h3><p>Choose skills, agents, product documents, or reusable assets. The agent retrieves selected material as needed.</p>
      <input aria-label="Find project library context" placeholder="Find a skill, product or diagram" value={query} onChange={event => setQuery(event.target.value)}/>
      {paths.length > 0 && <div className="selected-context">{paths.map(path => <button type="button" key={path} onClick={() => setPaths(current => current.filter(p => p !== path))} title={`Remove ${path}`}>{path.split('/').slice(-2).join('/')} <X size={12}/></button>)}</div>}
      <div className="context-picker">{candidates.slice(0, 50).map(item => <label key={item.path}><input type="checkbox" checked={paths.includes(item.path!)} onChange={event => setPaths(current => event.target.checked ? [...current, item.path!] : current.filter(p => p !== item.path))}/><span><strong>{item.title ?? item.name ?? item.id}</strong><small>{item.path}</small></span></label>)}</div>
      {candidates.length > 50 && <p>Narrow the search to find additional entries.</p>}
      <fieldset><legend>Generation mode</legend>
        <label><input type="radio" name="generation-mode" checked={mode === 'guided'} onChange={() => setMode('guided')}/> Guided: review tool requests</label>
        <label><input type="radio" name="generation-mode" checked={mode === 'auto'} onChange={() => setMode('auto')}/> Auto: generate and verify autonomously</label>
      </fieldset>
      <p className="mode-explanation">{mode === 'auto'
        ? 'Auto authorizes the agent to research, edit this checkout, run tools, render the selected formats and repair failed checks without per-tool prompts, subject to managed policy. Model usage and local rendering consume resources. Stop remains available.'
        : 'The agent builds the project with you. Permission prompts appear in the console and widget; production quality checks still run.'}</p>
    </section></div>
    {error && <p className="error-banner" role="alert">{error}</p>}
    {busyAgent && <p role="status">Stop or finish the current agent turn before starting another project.</p>}
    <footer><span>{starting ? 'Creating project and connecting the agent...' : mode === 'auto' ? 'Generate authorizes autonomous tool use and local rendering. Stop is always available.' : 'Tool requests will ask for your approval.'}</span>
      {starting && <button type="button" className="secondary-button" onClick={() => void bridgeRequest('agent.abort', {projectId: id}).catch(reportError)}>Stop launch</button>}
      <button type="submit" className="primary-button" disabled={starting || busyAgent || !isNative || !brief.trim()}><Sparkles size={16}/>{starting ? 'Starting...' : 'Generate'}</button></footer>
  </form></div>;
}
