import type { SceneIR, PerformanceIR } from './bob-narrative.ts';
import type { RenderTheme } from './contracts.ts';

/**
 * Storyline staging for the procedural cast: blocking (entrances, taking the floor, walking to the set piece),
 * listener reactions, breathing, eased gesture transitions, a slow camera push and an animated domain set piece.
 * Everything is a pure function of (scene, performance, frame) so scene renders stay deterministic and cacheable.
 */
export const AVATAR_STAGING_VERSION = 'a2swe-avatar-staging-1.0.0';

export type StagePose = 'neutral' | 'present' | 'think' | 'point' | 'listen';
export type Point = [number, number];
export interface ArmGeometry { c: Point; e: Point }
export type DomainSet = 'agents' | 'code' | 'infrastructure' | 'data' | 'security' | 'cloud' | 'workflow';
export type StageTone = 'problem' | 'neutral' | 'resolved';

/** Gesture-arm control and hand points in the 360x640 rig canvas (shoulder 250,235). */
export const GESTURE_ARM: Record<StagePose, ArmGeometry> = {
  neutral: { c: [286, 298], e: [268, 355] },
  listen: { c: [286, 298], e: [268, 355] },
  present: { c: [295, 274], e: [328, 232] },
  point: { c: [296, 217], e: [335, 174] },
  think: { c: [290, 220], e: [222, 165] }
};
/** Supporting arm (shoulder 112,236): open palm while presenting, folded across the torso while thinking. */
export const SUPPORT_ARM: Record<StagePose, ArmGeometry> = {
  neutral: { c: [79, 293], e: [96, 357] },
  listen: { c: [79, 293], e: [96, 357] },
  point: { c: [79, 293], e: [96, 357] },
  present: { c: [66, 282], e: [52, 262] },
  think: { c: [120, 330], e: [205, 300] }
};

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPoint = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const r1 = (x: number) => Math.round(x * 10) / 10;

export function blendArm(from: ArmGeometry, to: ArmGeometry, t: number): ArmGeometry {
  const k = ease(t);
  return { c: lerpPoint(from.c, to.c, k), e: lerpPoint(from.e, to.e, k) };
}

const DOMAIN_TERMS: [Exclude<DomainSet, 'workflow'>, RegExp][] = [
  ['security', /\b(secur\w*|govern\w*|gates?|risks?|complian\w*|access|identity|entra|purview|defender|polic(?:y|ies)|audit\w*|controls?|trust\w*|safety|guardrails?)\b/gi],
  ['data', /\b(data|analytics|metrics?|dashboards?|reports?|telemetry|usage|costs?|bills?|licen[cs]\w*|budgets?|inventory|counts?|numbers?|roi|spend)\b/gi],
  ['infrastructure', /\b(servers?|runners?|clusters?|engines?|gpus?|compute|infrastructure|hosts?|nodes?|deploy\w*|runtimes?|hardware|latency|inference)\b/gi],
  ['code', /\b(code|coding|repos?|repositor(?:y|ies)|github|commits?|pull requests?|sdks?|apis?|developers?|typescript|python|forks?|branch\w*|builds?|alm|pipelines?)\b/gi],
  ['agents', /\b(agents?|agentic|copilots?|mcp|assistants?|orchestrat\w*|llms?|models?|autopilot|plugins?|skills?|connectors?)\b/gi],
  ['cloud', /\b(cloud|azure|saas|tenants?|environments?|platforms?|portfolio|services?)\b/gi]
];
/** Picks the set piece from the scene label (weighted) and spoken text; ties keep the listed order. */
export function domainSetFor(label: string, text: string): DomainSet {
  let best: DomainSet = 'workflow', score = 0;
  for (const [set, pattern] of DOMAIN_TERMS) {
    const s = (label.match(pattern)?.length ?? 0) * 3 + (text.match(pattern)?.length ?? 0);
    if (s > score) { best = set; score = s; }
  }
  return best;
}

export function stageTone(scene: Pick<SceneIR, 'characterStates'>): StageTone {
  if (scene.characterStates.some((s) => s.pose === 'think' || s.expression === 'concerned')) return 'problem';
  if (scene.characterStates.length && scene.characterStates.every((s) => s.expression === 'pleased')) return 'resolved';
  return 'neutral';
}

export interface StageGesture { pose: StagePose; gestureArm: ArmGeometry; supportArm: ArmGeometry; nod: number; pointing: boolean }
/** Eases from the previous cue pose to the current one (about 0.3 s) and adds small emphasis beats while speaking. */
export function stageGesture(
  cues: PerformanceIR['gestureCues'],
  restingPose: StagePose,
  relative: number,
  fps: number,
  talking: boolean
): StageGesture {
  const poseFor = (gesture: PerformanceIR['gestureCues'][number]['gesture'] | undefined): StagePose =>
    !gesture ? restingPose : gesture === 'rest' ? 'neutral' : gesture === 'nod' ? restingPose : gesture;
  const ordered = talking ? [...cues].sort((a, b) => a.frame - b.frame).filter((c) => c.frame <= relative) : [];
  const current = ordered.at(-1), previous = ordered.at(-2);
  const pose = poseFor(current?.gesture), from = current ? (previous ? poseFor(previous.gesture) : 'neutral') : pose;
  const t = current ? (relative - current.frame) / Math.max(1, Math.round(fps * 0.3)) : 1;
  const gestureArm = blendArm(GESTURE_ARM[from], GESTURE_ARM[pose], t),
    supportArm = blendArm(SUPPORT_ARM[from], SUPPORT_ARM[pose], t);
  if (talking && (pose === 'present' || pose === 'point')) {
    const s = relative / fps;
    gestureArm.e = [gestureArm.e[0] + Math.sin(s * 5.3) * 6, gestureArm.e[1] + Math.cos(s * 4.1) * 5];
    gestureArm.c = [gestureArm.c[0] + Math.sin(s * 5.3) * 3, gestureArm.c[1]];
  }
  const nodAge = current?.gesture === 'nod' ? (relative - current.frame) / fps : Infinity;
  return {
    pose,
    gestureArm: { c: [r1(gestureArm.c[0]), r1(gestureArm.c[1])], e: [r1(gestureArm.e[0]), r1(gestureArm.e[1])] },
    supportArm: { c: [r1(supportArm.c[0]), r1(supportArm.c[1])], e: [r1(supportArm.e[0]), r1(supportArm.e[1])] },
    nod: nodAge < 0.8 ? Math.sin((nodAge / 0.8) * Math.PI * 2) * 5 : 0,
    pointing: pose === 'point' && t >= 0.6
  };
}

export interface Blocking { x: number; y: number; rotate: number; breathe: number; stride: number }
export interface BlockingInput {
  index: number;
  baseX: number;
  baseY: number;
  frame: number;
  fps: number;
  durationFrames: number;
  talking: boolean;
  /** Index of the speaking character in this scene, or -1 for off-screen narration. */
  speakerIndex: number;
  /** +1 when centre stage is to the character's right, -1 when to the left. */
  towardCentre: number;
  entrance: boolean;
  walkToSetPiece: boolean;
  regroup: boolean;
  /** Restrained blocking for small hybrid framing. */
  compact: boolean;
}
/** Where a character stands this frame: entrance walk, step in to speak, regroup at the outcome, idle sway. */
export function characterBlocking(input: BlockingInput): Blocking {
  const { index, fps, frame } = input, s = frame / fps;
  let x = input.baseX, stride = 0;
  const walkPhase = (seconds: number) => Math.sin(seconds * Math.PI * 2 * 1.7);
  if (input.entrance && !input.compact) {
    const k = clamp(s / 1.2), offstage = input.towardCentre > 0 ? -560 : 2120;
    x = lerp(offstage, x, ease(k));
    if (k < 1) stride += walkPhase(s) * (1 - k * 0.6);
  }
  const step = input.compact ? 22 : input.walkToSetPiece ? 150 : 64;
  if (input.talking) {
    const start = input.entrance && !input.compact ? 1.2 : 0.15, k = clamp((s - start) / 0.75);
    x += input.towardCentre * step * ease(k);
    if (k > 0 && k < 1) stride += walkPhase(s - start) * 0.8;
  }
  if (input.regroup && !input.compact) {
    const start = input.durationFrames / fps * 0.55, k = clamp((s - start) / 0.9);
    x += input.towardCentre * 48 * ease(k);
    if (k > 0 && k < 1) stride += walkPhase(s - start) * 0.6;
  }
  x += Math.sin(s * Math.PI * 2 / 4.6 + index * 1.7) * (input.compact ? 1.5 : 3);
  const listening = !input.talking && input.speakerIndex >= 0 && input.speakerIndex !== index;
  const turn = listening ? (input.speakerIndex > index ? 1 : -1) * (input.compact ? 1.4 : 2.4) * ease((s - 0.2) / 0.5) : 0;
  const listenerNod = listening ? Math.max(0, Math.sin(s * Math.PI * 2 / 2.7 + index)) ** 6 * 4 : 0;
  return {
    x: r1(x),
    y: r1(input.baseY + listenerNod),
    rotate: r1(turn),
    breathe: Number((1 + Math.sin(s * Math.PI * 2 / 3.3 + index * 0.9) * 0.011).toFixed(4)),
    stride: Number(clamp(stride, -1, 1).toFixed(3))
  };
}

/** Character group transform around the rig's feet anchor (181,590), so turns and breathing stay grounded. */
export function blockingTransform(blocking: Blocking, scale: number): string {
  return `translate(${blocking.x} ${blocking.y}) scale(${scale}) translate(181 590) rotate(${blocking.rotate}) scale(1 ${blocking.breathe}) translate(-181 -590)`;
}

/** Slow push-in biased toward the speaker; returns an SVG transform for the stage group. */
export function cameraTransform(frame: number, durationFrames: number, focusX: number, tone: StageTone): string {
  const p = clamp(frame / Math.max(1, durationFrames - 1)), zoom = 1 + (tone === 'problem' ? 0.055 : 0.04) * ease(p);
  const ox = r1(lerp(960, focusX, 0.35)), oy = 560;
  return `translate(${ox} ${oy}) scale(${zoom.toFixed(4)}) translate(${-ox} ${-oy})`;
}

export interface SetPieceBox { x: number; y: number; width: number; height: number }
/**
 * Animated, label-free set piece for the scene's domain. The tone drives its arc: a visible fault while the
 * cast works through friction, flowing activity for neutral beats and a completed state for outcomes.
 */
export function domainSetPieceSvg(
  set: DomainSet,
  box: SetPieceBox,
  theme: RenderTheme,
  frame: number,
  fps: number,
  durationFrames: number,
  tone: StageTone,
  highlighted: boolean
): string {
  const t = frame / fps, p = clamp(frame / Math.max(1, durationFrames - 1));
  const ink = theme.foreground, accent = theme.accent, paper = theme.palette?.paper ?? '#FFFFFF', line = theme.palette?.line ?? '#CBDCE9';
  const good = '#1F8A4C', warn = '#C2410C';
  const resolveAt = tone === 'resolved' ? 0.35 : 0.62;
  const solved = tone !== 'problem' && p >= resolveAt, fault = tone === 'problem';
  const settle = solved ? ease((p - resolveAt) / 0.12) : 0;
  const { x, y, width: w, height: h } = box, cx = x + w / 2, cy = y + h / 2;
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.4);
  let art = '';
  if (set === 'code') {
    const sx = x + 40, sy = y + 30, sw = w - 80, sh = h - 120;
    art += `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="18" fill="#0E2238"/><rect x="${cx - 18}" y="${sy + sh}" width="36" height="48" fill="${line}"/><rect x="${cx - 110}" y="${sy + sh + 44}" width="220" height="16" rx="8" fill="${line}"/>`;
    const widths = [0.62, 0.48, 0.74, 0.36, 0.66, 0.52, 0.7, 0.44];
    widths.forEach((width, i) => {
      const reveal = clamp(t * 2.4 - i * 0.55), ly = sy + 34 + i * ((sh - 60) / widths.length), indent = [0, 1, 1, 2, 2, 1, 1, 0][i] * 28;
      const color = fault && i === 4 ? warn : i % 3 === 0 ? accent : '#9FC3E0';
      if (reveal > 0) art += `<rect x="${sx + 30 + indent}" y="${r1(ly)}" width="${r1((sw - 90 - indent) * width * reveal)}" height="12" rx="6" fill="${color}" opacity="${fault && i === 4 ? 0.7 + 0.3 * pulse : 0.95}"/>`;
    });
    const typed = Math.min(widths.length - 1, Math.floor(t * 2.4));
    if (Math.floor(t * 2) % 2 === 0) art += `<rect x="${r1(sx + 34 + (sw - 90) * widths[typed] * clamp(t * 2.4 - typed))}" y="${r1(sy + 30 + typed * ((sh - 60) / widths.length))}" width="10" height="20" fill="#FFFFFF"/>`;
  } else if (set === 'infrastructure') {
    const rx = cx - w * 0.22, rw = w * 0.44;
    art += `<rect x="${r1(rx)}" y="${y + 20}" width="${r1(rw)}" height="${h - 40}" rx="16" fill="#12263B"/>`;
    for (let i = 0; i < 5; i++) {
      const uy = y + 44 + i * ((h - 90) / 5), uh = (h - 90) / 5 - 14;
      art += `<rect x="${r1(rx + 18)}" y="${r1(uy)}" width="${r1(rw - 36)}" height="${r1(uh)}" rx="8" fill="#1D3A57"/>`;
      for (let led = 0; led < 3; led++) {
        const on = Math.sin(t * (3 + led + i) + i * 1.3 + led) > -0.2, faultLed = fault && i === 2 && led === 0;
        art += `<circle cx="${r1(rx + rw - 46 - led * 26)}" cy="${r1(uy + uh / 2)}" r="7" fill="${faultLed ? warn : solved || on ? '#3CCB7F' : '#2C4E6E'}" opacity="${faultLed ? 0.4 + 0.6 * pulse : 1}"/>`;
      }
      art += `<rect x="${r1(rx + 34)}" y="${r1(uy + uh / 2 - 4)}" width="${r1((rw - 150) * (0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.7 + i))))}" height="8" rx="4" fill="${accent}" opacity=".75"/>`;
    }
  } else if (set === 'data') {
    const bx = x + 60, by = y + h - 50, bw = w - 120, values = [0.32, 0.46, 0.4, 0.58, 0.66, 0.8];
    art += `<path d="M${bx} ${y + 40}V${by}H${bx + bw}" fill="none" stroke="${line}" stroke-width="5"/>`;
    const points: string[] = [];
    values.forEach((v, i) => {
      const grow = ease(t / 1.2 - i * 0.08), last = i === values.length - 1;
      const value = (last && fault ? 0.22 : v) * (h - 110) * grow * (1 + 0.03 * Math.sin(t * 2 + i)), barW = bw / values.length - 26, bxI = bx + 18 + i * (bw / values.length);
      art += `<rect x="${r1(bxI)}" y="${r1(by - value)}" width="${r1(barW)}" height="${r1(value)}" rx="8" fill="${last && fault ? warn : last && solved ? good : accent}" opacity="${0.55 + i * 0.07}"/>`;
      points.push(`${r1(bxI + barW / 2)} ${r1(by - value - 22)}`);
    });
    art += `<polyline points="${points.join(' ')}" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round" opacity="${clamp(t / 1.5)}"/>`;
  } else if (set === 'security') {
    const s = Math.min(w, h) * 0.78, top = cy - s / 2, sx = cx - s * 0.4;
    const shield = `M${r1(cx)} ${r1(top)} L${r1(sx + s * 0.8)} ${r1(top + s * 0.18)} V${r1(top + s * 0.5)} Q${r1(sx + s * 0.8)} ${r1(top + s * 0.86)} ${r1(cx)} ${r1(top + s)} Q${r1(sx)} ${r1(top + s * 0.86)} ${r1(sx)} ${r1(top + s * 0.5)} V${r1(top + s * 0.18)}Z`;
    art += `<path d="${shield}" fill="${fault ? '#FFF1E8' : '#E8F3FB'}" stroke="${fault ? warn : solved ? good : accent}" stroke-width="10" ${fault ? 'stroke-dasharray="46 18"' : ''}/>`;
    art += `<clipPath id="shield-scan"><path d="${shield}"/></clipPath><rect clip-path="url(#shield-scan)" x="${r1(sx)}" y="${r1(top + s * (0.5 + 0.5 * Math.sin(t * 1.6)))}" width="${r1(s * 0.8)}" height="14" fill="${accent}" opacity=".35"/>`;
    if (!solved) art += `<rect x="${r1(cx - 34)}" y="${r1(cy - 6)}" width="68" height="58" rx="10" fill="${fault ? warn : ink}"/><path d="M${r1(cx - 22)} ${r1(cy - 6)}v-18a22 22 0 0 1 44 0v${fault ? -6 + 10 * pulse : 18}" fill="none" stroke="${fault ? warn : ink}" stroke-width="9"/>`;
  } else if (set === 'agents' || set === 'cloud') {
    const radius = Math.min(w, h) * 0.36, nodes: Point[] = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + Math.sin(t * 0.4) * 0.05; nodes.push([cx + Math.cos(a) * radius * 1.25, cy + Math.sin(a) * radius]); }
    if (set === 'cloud') art += `<path d="M${r1(cx - 120)} ${r1(cy + 40)}a70 70 0 0 1 20-118a90 90 0 0 1 170 10a60 60 0 0 1 50 108Z" fill="#E8F3FB" stroke="${line}" stroke-width="5"/>`;
    nodes.forEach(([nx, ny], i) => {
      const broken = fault && i === 1;
      art += `<path d="M${r1(cx)} ${r1(cy)}L${r1(nx)} ${r1(ny)}" stroke="${broken ? warn : line}" stroke-width="6" ${broken ? 'stroke-dasharray="14 12"' : ''}/>`;
      if (!broken) { const k = (t * 0.7 + i / 6) % 1; art += `<circle cx="${r1(lerp(cx, nx, k))}" cy="${r1(lerp(cy, ny, k))}" r="7" fill="${accent}"/>`; }
      art += `<circle cx="${r1(nx)}" cy="${r1(ny)}" r="${r1(26 + (broken ? 4 * pulse : 0))}" fill="${paper}" stroke="${broken ? warn : solved ? good : accent}" stroke-width="7"/>`;
    });
    art += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(44 + 3 * Math.sin(t * 2.2))}" fill="${solved ? good : accent}" opacity=".92"/>`;
  } else {
    const stages = 3, gap = 70, sw = (w - 80 - gap * (stages - 1)) / stages, sy = cy - 70;
    for (let i = 0; i < stages; i++) {
      const sx = x + 40 + i * (sw + gap);
      art += `<rect x="${r1(sx)}" y="${r1(sy)}" width="${r1(sw)}" height="140" rx="22" fill="${paper}" stroke="${fault && i === 1 ? warn : line}" stroke-width="6"/>`;
      if (i < stages - 1) art += `<path d="M${r1(sx + sw + 10)} ${r1(cy)}h${gap - 20}m-14-14 14 14-14 14" fill="none" stroke="${line}" stroke-width="6"/>`;
    }
    const travel = fault ? Math.min(1.35, t * 0.6) : solved ? 2 : (t * 0.45) % 2;
    const token = x + 40 + sw / 2 + travel * (sw + gap);
    art += `<circle cx="${r1(token)}" cy="${r1(cy)}" r="${r1(22 + (fault && travel >= 1.35 ? 4 * pulse : 0))}" fill="${fault && travel >= 1.35 ? warn : solved ? good : accent}"/>`;
  }
  if (settle > 0) art += `<g opacity="${r1(settle)}"><circle cx="${r1(x + w - 60)}" cy="${r1(y + 60)}" r="${r1(34 * (0.7 + 0.3 * settle))}" fill="${good}"/><path d="M${r1(x + w - 76)} ${r1(y + 60)}l12 13 22-26" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  if (fault) art += `<g opacity="${r1(0.55 + 0.45 * pulse)}"><circle cx="${r1(x + w - 60)}" cy="${r1(y + 60)}" r="30" fill="${warn}"/><path d="M${r1(x + w - 60)} ${r1(y + 44)}v20m0 10v2" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/></g>`;
  const glow = highlighted ? `<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="34" fill="none" stroke="${accent}" stroke-width="6" opacity="${r1(0.35 + 0.35 * pulse)}"/>` : '';
  const enter = ease(t / 0.6);
  return `<g opacity="${r1(enter)}" transform="translate(0 ${r1((1 - enter) * 24)})">${glow}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="28" fill="${paper}" stroke="${line}" stroke-width="3"/>${art}</g>`;
}
