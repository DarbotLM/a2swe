export interface VideoRights {
  basis: "user-provided" | "licensed" | "public-reference";
  usage: "analysis-only" | "reference-only" | "reusable-owned";
  note?: string;
}
export interface VideoAnalysisOptions {
  enabled?: boolean;
  captionsPath?: string;
  sampleEverySeconds?: number;
  maxFrames?: number;
}
export interface VideoContextFrame {
  path: string;
  timestampSeconds: number;
  sourceFrameIndex?: number;
  sha256: string;
  width: number;
  height: number;
  previewUrl?: string;
  palette: Array<{ hex: string; fraction: number }>;
  pixelDifferenceFromPrevious?: number;
  yumlog: { verified: boolean; sha256?: string; issue?: string };
  ocr: { provider: string; available: boolean; text: string; issue?: string };
}
export interface VideoContextManifest {
  evaluation?: VideoEvaluationView;
  evaluationIssue?: string;
  review?: VideoDesignReview;
  schemaVersion: "1.0.0";
  contextId: string;
  projectId: string;
  title: string;
  createdAt: string;
  source: {
    kind: "local-video" | "public-video" | "youtube-reference";
    path?: string;
    url?: string;
    embedUrl?: string;
    publisher?: string;
    metadataUrl?: string;
    metadataDigest?: string;
    thumbnailUrl?: string;
    sha256?: string;
    durationSeconds?: number;
    fps?: number;
    width?: number;
    height?: number;
    previewUrl?: string;
  };
  rights: VideoRights;
  coverage: {
    status: "analyzed" | "partial" | "reference-only";
    frameCount: number;
    ocrFrameCount: number;
    captionCueCount: number;
    notes: string[];
  };
  provenance: Array<{
    engine: string;
    role: string;
    sha256?: string;
    version?: string;
    status: string;
  }>;
  frames: VideoContextFrame[];
  thumbnail?: Omit<
    VideoContextFrame,
    "timestampSeconds" | "sourceFrameIndex" | "pixelDifferenceFromPrevious"
  > & { origin: "provider-thumbnail" };
  captions: Array<{ startSeconds: number; endSeconds: number; text: string }>;
  observedRoleMentions: Array<{
    role: string;
    origin: "visible-text" | "authored-caption";
    timestampSeconds: number;
    excerpt: string;
  }>;
  interpretation: {
    brand: "review-required";
    tone: "review-required";
    actors: "review-required";
    motion: "sampled-pixel-differences-only" | "not-observed";
    identityAndVoiceInference: false;
    guidance: string;
  };
  artifacts: {
    manifest: string;
    card: string;
    contactSheet?: string;
    captions?: string;
  };
  cardUrl?: string;
  manifestUrl?: string;
}
export interface VideoEvaluationView {
  manifestSha256:string; transcriptSha256:string; sourceSha256:string; contextId:string; projectId:string;
  transcriptPath:string; reviewStatus:string;
  metrics:{sourceSegmentCount:number;selectedCount:number;reductionFraction:number;tagCoverage:number|null;maxSelectionGapSeconds:number;uncertainSegmentCount:number};
  gates:Array<{id:string;status:string}>;
  segments:Array<{id:string;startSeconds:number;endSeconds:number;text:string;tags:string[];selected:boolean;reviewRequired:boolean;nearestFrameSha256?:string;frameDistanceSeconds?:number;visualEvidence?:Array<{frameSha256:string;timestampSeconds:number;text:string}>}>;
}
export interface VideoDesignReview {
  projectId:string; contextId:string; manifestSha256:string; frameSha256:string|null;
  reviewer:string; appearance:string; tone:string; roles:string; reviewedAt:string;
  segmentId?:string|null; evaluationSha256?:string|null;
}
export interface ProjectVideoContexts {
  projectId: string;
  contexts: VideoContextManifest[];
}
