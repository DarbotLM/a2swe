export type Visual = { kind: 'mermaid' | 'excalidraw' | 'marp'; source: string; caption: string };

export function VisualPanel(_props: { visual: Visual; id: string; width: number; height: number; frame: number; settled?: boolean }) {
  return null;
}
