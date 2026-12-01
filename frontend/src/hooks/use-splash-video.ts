'use client';

import * as React from 'react';

export type SplashPhase = 'visible' | 'leaving' | 'gone';

export function useSplashVideo(maxHoldMs = 4500, exitMs = 420) {
  const [phase, setPhase] = React.useState<SplashPhase>('visible');
  const dismissedRef = React.useRef(false);

  const dismiss = React.useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setPhase('leaving');
    window.setTimeout(() => setPhase('gone'), exitMs);
  }, [exitMs]);

  React.useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const timer = window.setTimeout(
      () => dismiss(),
      reduced ? 250 : maxHoldMs,
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dismiss, maxHoldMs]);

  return { phase, dismiss };
}
