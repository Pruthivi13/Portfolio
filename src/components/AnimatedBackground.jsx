import { useState, useEffect } from 'react';
import { getInitialTheme, subscribeToThemeChange } from '../utils/theme';
import LineWaves from './LineWaves';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function getInitialReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return Boolean(window.matchMedia(REDUCED_MOTION_QUERY)?.matches);
  } catch {
    return false;
  }
}

export default function AnimatedBackground() {
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    getInitialReducedMotion()
  );

  useEffect(() => {
    return subscribeToThemeChange((nextTheme) => {
      setTheme(nextTheme);
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const updatePreference = (event) => {
      setPrefersReducedMotion(Boolean(event.matches));
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', updatePreference);
      return () => mediaQuery.removeEventListener('change', updatePreference);
    }
  }, []);

  const isDark = theme === 'dark';

  const config = isDark
    ? {
        color1: '#ffffff',
        color2: '#c0c0c0',
        color3: '#777777',
        brightness: 0.24,
        warpIntensity: 0.8,
      }
    : {
        color1: '#d8d8d8',
        color2: '#b0b0b0',
        color3: '#6e6e6e',
        brightness: 0.24,
        warpIntensity: 0.8,
      };

  const effectivelyPaused = isPaused || prefersReducedMotion;

  return (
    <>
      <div className="hero__waves-layer" aria-hidden="true">
        <div className="hero__waves-canvas">
          <LineWaves
            color1={config.color1}
            color2={config.color2}
            color3={config.color3}
            brightness={config.brightness}
            warpIntensity={config.warpIntensity}
            speed={0.3}
            innerLineCount={20}
            outerLineCount={24}
            rotation={-45}
            edgeFadeWidth={0.2}
            colorCycleSpeed={1.0}
            enableMouseInteraction={!effectivelyPaused}
            mouseInfluence={2.0}
            invert={!isDark}
            isPaused={effectivelyPaused}
          />
        </div>
        <div className="hero__waves-scrim" />
      </div>
      {!prefersReducedMotion && (
        <button
          type="button"
          className="hero__motion-toggle"
          onClick={() => setIsPaused((prev) => !prev)}
          aria-pressed={isPaused}
          aria-label={isPaused ? 'Resume background wave animation' : 'Pause background wave animation'}
        >
          {isPaused ? (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="7 5 19 12 7 19 7 5" />
            </svg>
          ) : (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          )}
          <span>{isPaused ? 'Play BG' : 'Pause BG'}</span>
        </button>
      )}
    </>
  );
}
