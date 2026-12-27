export const theme = {"name":"ignite-agentcard","background":"#071B25","foreground":"#F3F8FB","accent":"#5EEAD4","fontFamily":"'Segoe UI', Arial, sans-serif","source":{"kind":"manual","reference":"Ignite_copilot AgentCard shell","basis":"Authored dark teal theme informed by inspected source slides; original layout, no source footage or likeness reuse."}};
// Resolved brand tokens from core brandTokens(); every scene, caption and visual reads these instead of re-deriving colors.
export const brand: {
  name: string; mode: 'light' | 'dark'; branded: boolean;
  canvas: string; text: string; accent: string; muted: string; primary: string; onPrimary: string;
  header: string; onHeader: string; headerMuted: string; deep: string; onDeep: string; highlight: string; onHighlight: string;
  paper: string; line: string; soft: string; danger: string; callout: string; calloutLine: string;
  printInk: string; printAccent: string; printHeader: string;
  bodyFont: string; headingFont: string; headingWeight: number; radius: number;
} = {"name":"ignite-agentcard","mode":"dark","branded":false,"canvas":"#071B25","text":"#F3F8FB","accent":"#5EEAD4","muted":"#B1BABF","primary":"#5EEAD4","onPrimary":"#111111","header":"#182A34","onHeader":"#FFFFFF","headerMuted":"#BEC3C6","deep":"#051218","onDeep":"#FFFFFF","highlight":"#5EEAD4","onHighlight":"#051218","paper":"#182A34","line":"#2D3E47","soft":"#11343A","danger":"#F97066","callout":"#13383E","calloutLine":"#5EEAD4","printInk":"#111827","printAccent":"#327D71","printHeader":"#182A34","bodyFont":"'Segoe UI', Arial, sans-serif","headingFont":"'Segoe UI', Arial, sans-serif","headingWeight":800,"radius":16};

export function hexToRgb(hex: string): [number, number, number] {
  const digits = hex.replace('#', '');
  const value = digits.length === 3 ? digits.split('').map((c) => c + c).join('') : digits;
  return [parseInt(value.slice(0, 2), 16) || 0, parseInt(value.slice(2, 4), 16) || 0, parseInt(value.slice(4, 6), 16) || 0];
}

export function mixHex(foreground: string, background: string, weight: number): string {
  const a = hexToRgb(foreground);
  const b = hexToRgb(background);
  return '#' + [0, 1, 2].map((i) => Math.round(a[i] * weight + b[i] * (1 - weight)).toString(16).padStart(2, '0')).join('');
}

export const alpha = (hex: string, opacity: number) => { const [r, g, b] = hexToRgb(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + opacity + ')'; };
export const dark = brand.mode === 'dark';
// Dark themes keep translucent surfaces over the animated backdrop; light brand themes use opaque paper tiles like the card system.
export const surface = dark ? alpha(brand.text, 0.07) : brand.paper;
export const line = dark ? alpha(brand.text, 0.16) : brand.line;
export const muted = dark ? alpha(brand.text, 0.72) : brand.muted;
export const panelFill = dark ? brand.canvas : brand.paper;
export const captionBackground = dark ? alpha(brand.canvas, 0.78) : alpha(brand.deep, 0.92);
export const captionInk = dark ? brand.text : brand.onDeep;
export const accentAlpha = (opacity: number) => alpha(brand.accent, opacity);
export const primaryAlpha = (opacity: number) => alpha(brand.primary, opacity);
export const primaryFont = brand.bodyFont;
export const headingFont = brand.headingFont;
export const radius = Math.round(brand.radius * 1.5);
