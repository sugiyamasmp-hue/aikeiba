'use client';

import { useEffect, useState } from 'react';

const ZOOM_DURATION_MS = 1400;
const FADE_DURATION_MS = 500;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<'zoom' | 'fade-out' | 'done'>('zoom');

  useEffect(() => {
    const toFadeOut = setTimeout(() => setPhase('fade-out'), ZOOM_DURATION_MS);
    const toDone = setTimeout(() => setPhase('done'), ZOOM_DURATION_MS + FADE_DURATION_MS);
    return () => {
      clearTimeout(toFadeOut);
      clearTimeout(toDone);
    };
  }, []);

  return (
    <>
      {phase !== 'done' && (
        <div className={`splash${phase === 'fade-out' ? ' splash-fade-out' : ''}`}>
          <img src="/splash-logo.png" alt="Horse Racing AI Labo" className="splash-img" />
        </div>
      )}
      {children}
    </>
  );
}
