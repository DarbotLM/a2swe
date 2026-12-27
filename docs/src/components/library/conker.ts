import data from '../../../catalog/agentconker.json';
import type {Project, Video} from './shared';

const id = 'swe-swarm-agentconker';
const evidence = Array.from(new Set([data.rightsSource, ...data.videos.flatMap((item) => item.evidence.slice(0, 1))]));
export const conkerProject: Project = {
  id, title: data.project, state: 'External source', blockers: [], evidence,
  description: 'Two showcase films and twelve simulated gameplay replays from the public SWE Swarm Film Room.',
  note: 'These are simulated gameplay recordings, not live product runs. Open the publisher’s source; no video or artwork is copied to A2SWE.',
  revisions: data.videos.map((item): Video => ({
    id: item.id, projectId: id, title: item.title, revision: item.title, revisionTitle: item.title,
    voice: null, digest: item.sha256, bytes: item.bytes, duration: item.duration, fps: item.fps,
    width: item.width, height: item.height, codec: item.codec,
    source: item.source, movie: null, poster: '', captions: null, qc: null, latest: false,
    state: item.kind === 'simulation-showcase' ? 'Simulation showcase' : 'Simulation replay',
    visualLabel: 'Original', visualGroupId: item.id, originalSource: item.source, visualRegeneration: null,
    externalEvidence: item.evidence,
  })),
};
