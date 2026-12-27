export const theme = {"name":"gen-audio-repository-theme-brand","background":"#F4F8FD","foreground":"#191C20","accent":"#0969DA","fontFamily":"'Mona Sans VF', 'Segoe UI', Arial, sans-serif","headingFont":"'Segoe UI', Arial, sans-serif","radius":10,"palette":{"primary":"#0969DA","header":"#1F2328","deep":"#14171A","highlight":"#EFF2F5","paper":"#FFFFFF","line":"#C5D5E8","muted":"#6C6D6F","soft":"#E6F0FB","danger":"#B42318"},"source":{"kind":"site","reference":"https://github.com/darbotlabs/gen-audio","retrievedAt":"2026-11-20T12:27:47.211Z","basis":"Derived from 11 documents on github.com (theme-color #1E2327): primary #0969DA, secondary #CF222E, accent #1A7F37, dark #1F2328, light #EFF2F5; fonts Mona Sans VF / Segoe UI. Inspired by the site; not an official brand asset."}};
// Resolved brand tokens from core brandTokens(); every scene, caption and visual reads these instead of re-deriving colors.
export const brand: {
  name: string; mode: 'light' | 'dark'; branded: boolean;
  canvas: string; text: string; accent: string; muted: string; primary: string; onPrimary: string;
  header: string; onHeader: string; headerMuted: string; deep: string; onDeep: string; highlight: string; onHighlight: string;
  paper: string; line: string; soft: string; danger: string; callout: string; calloutLine: string;
  printInk: string; printAccent: string; printHeader: string;
  bodyFont: string; headingFont: string; headingWeight: number; radius: number;
} = {"name":"gen-audio-repository-theme-brand","mode":"light","branded":true,"canvas":"#F4F8FD","text":"#191C20","accent":"#0969DA","muted":"#6C6D6F","primary":"#0969DA","onPrimary":"#FFFFFF","header":"#1F2328","onHeader":"#FFFFFF","headerMuted":"#C0C1C3","deep":"#14171A","onDeep":"#FFFFFF","highlight":"#EFF2F5","onHighlight":"#14171A","paper":"#FFFFFF","line":"#C5D5E8","soft":"#E6F0FB","danger":"#B42318","callout":"#FDFDFE","calloutLine":"#858789","printInk":"#191C20","printAccent":"#0969DA","printHeader":"#1F2328","bodyFont":"'Mona Sans VF', 'Segoe UI', Arial, sans-serif","headingFont":"'Segoe UI', Arial, sans-serif","headingWeight":800,"radius":10};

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
