import { useEffect, useState } from 'react';
import BrandAvatar from '../assets/profile/brand-avatar.png';
import './LoadingScreen.css';

const MIN_DURATION_MS = 1100;
const REDUCED_DURATION_MS = 160;
const HOLD_AT_COMPLETE_MS = 180;
const EXIT_DURATION_MS = 520;
const REDUCED_EXIT_DURATION_MS = 160;
const MAX_WAIT_MS = 2400;

function getStageLabel(progress) {
  if (progress >= 100) return 'Ready';
  if (progress >= 60) return 'Loading assets';
  return 'Loading portfolio';
}

const LoadingScreen = () => {
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );
    const minDuration = prefersReducedMotion ? REDUCED_DURATION_MS : MIN_DURATION_MS;
    const exitDuration = prefersReducedMotion ? REDUCED_EXIT_DURATION_MS : EXIT_DURATION_MS;
    const holdDuration = prefersReducedMotion ? 40 : HOLD_AT_COMPLETE_MS;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let rafId = null;
    let holdTimer = null;
    let exitTimer = null;
    let maxWaitTimer = null;
    let cancelled = false;
    let finished = false;
    let assetsReady = document.readyState === 'complete';

    const startTime = performance.now();

    const finishLoading = () => {
      if (cancelled || finished) return;
      finished = true;
      setProgress(100);
      holdTimer = window.setTimeout(() => {
        if (cancelled) return;
        setIsExiting(true);
        document.body.style.overflow = prevOverflow;
        exitTimer = window.setTimeout(() => {
          if (!cancelled) {
            setIsDone(true);
          }
        }, exitDuration);
      }, holdDuration);
    };

    const markAssetsReady = () => {
      assetsReady = true;
    };

    const handleWindowLoad = () => {
      markAssetsReady();
    };

    if (!assetsReady) {
      window.addEventListener('load', handleWindowLoad, { once: true });
    }

    if (document.fonts?.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(markAssetsReady).catch(markAssetsReady);
    }

    maxWaitTimer = window.setTimeout(markAssetsReady, MAX_WAIT_MS);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        finishLoading();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const tick = (now) => {
      if (cancelled) return;
      const elapsed = Math.max(0, now - startTime);
      const rawRatio = Math.min(elapsed / minDuration, 1);
      const easedRatio = 1 - Math.pow(1 - rawRatio, 3);
      const cap = assetsReady ? 100 : 92;
      const nextProgress = Math.max(0, Math.min(Math.round(easedRatio * cap), cap));

      setProgress(nextProgress);

      if (rawRatio >= 1 && assetsReady) {
        finishLoading();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      document.body.style.overflow = prevOverflow;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (holdTimer !== null) window.clearTimeout(holdTimer);
      if (exitTimer !== null) window.clearTimeout(exitTimer);
      if (maxWaitTimer !== null) window.clearTimeout(maxWaitTimer);
      window.removeEventListener('load', handleWindowLoad);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (isDone) return null;

  const clipInsetTop = Math.max(0, 100 - progress);

  return (
    <div
      className={`page-loader ${isExiting ? 'page-loader--exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-busy={!isExiting}
      aria-label={`Loading portfolio, ${progress} percent`}
    >
      <div className="page-loader__frame">
        <div
          className="page-loader__avatar-box"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Portfolio loading progress"
        >
          <img
            src={BrandAvatar}
            alt=""
            aria-hidden="true"
            width="168"
            height="168"
            className="page-loader__avatar-base"
          />
          <div
            className="page-loader__avatar-fill"
            style={{ clipPath: `inset(${clipInsetTop}% 0 0 0)` }}
          >
            <img
              src={BrandAvatar}
              alt="Pruthiviraj Sahu avatar"
              width="168"
              height="168"
              className="page-loader__avatar-img"
            />
          </div>
        </div>

        <div className="page-loader__meta" aria-hidden="true">
          <span className="page-loader__percent">
            {String(progress).padStart(2, '0')}%
          </span>
          <span className="page-loader__caption">{getStageLabel(progress)}</span>
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
