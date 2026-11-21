import React, {useEffect, useId, useRef, useState} from 'react';
import {useColorMode} from '@docusaurus/theme-common';
import styles from './styles.module.css';

declare const __A2SWE_BROWSER__: boolean;
let engine: Promise<typeof import('mermaid')['default']> | undefined;

function loadEngine() {
  if (__A2SWE_BROWSER__) {
    engine ??= Promise.all([import('mermaid'), import('@mermaid-js/layout-elk')]).then(([mermaid, elk]) => {
      mermaid.default.registerLayoutLoaders(elk.default);
      return mermaid.default;
    }).catch((error: unknown) => {
      engine = undefined;
      throw error;
    });
    return engine;
  }
  return Promise.reject(new Error('Mermaid requires a browser document.'));
}

export default function Mermaid({value}: {value: string}) {
  const {colorMode} = useColorMode();
  const id = 'mermaid-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const target = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    const container = target.current;
    setError(undefined);
    container?.replaceChildren();
    void loadEngine().then(async (mermaid) => {
      if (cancelled) return;
      mermaid.initialize({startOnLoad: false, securityLevel: 'strict',
        theme: colorMode === 'dark' ? 'dark' : 'default', suppressErrorRendering: true});
      const result = await mermaid.render(id, value);
      if (!cancelled && container) {
        container.innerHTML = result.svg;
        result.bindFunctions?.(container);
      }
    }).catch((failure: unknown) => {
      if (!cancelled) setError(failure instanceof Error ? failure.message : String(failure));
    });
    return () => { cancelled = true; container?.replaceChildren(); };
  }, [value, colorMode, id]);

  return <>
    {error && <pre role="alert">Diagram could not be rendered: {error}</pre>}
    <div ref={target} className={styles.diagram} />
  </>;
}
