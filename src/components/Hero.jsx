import { useSyncExternalStore } from 'react';
import Avatar420 from '../assets/profile/avatar-420.webp';
import Avatar760 from '../assets/profile/avatar-760.webp';
import heroData from '../data/hero.json';
import { resolveManagedImageRef, resolveResumeHref, sanitizeSafeHref } from '../utils/media';
import './Hero.css';

const profileImages = import.meta.glob('../assets/profile/*.{svg,png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}', {
  eager: true,
});

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(callback) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mql = window.matchMedia(REDUCED_MOTION_QUERY);
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', callback);
    return () => mql.removeEventListener('change', callback);
  }
  return () => {};
}

function getReducedMotionSnapshot() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return Boolean(window.matchMedia(REDUCED_MOTION_QUERY)?.matches);
  } catch {
    return false;
  }
}

function splitDelimitedTokens(value) {
  if (!value || typeof value !== 'string') return [];
  return value
    .split(/\s*[•|]\s*/g)
    .map((part) => part.trim())
    .filter(Boolean);
}

const emptySubscribe = () => () => {};

const Hero = ({ isBgPaused = false, onToggleBgMotion }) => {
  const isHydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const buttons = Array.isArray(heroData?.buttons) ? heroData.buttons : [];
  const activeResumeHref = resolveResumeHref(heroData);
  const avatarRef = resolveManagedImageRef(heroData?.avatarImage, { allowDefaultSvg: true });
  const isDefaultAvatar = !avatarRef || avatarRef.isDefaultAvatar;
  const customAvatarSrc =
    avatarRef?.kind === 'public'
      ? avatarRef.src
      : avatarRef?.kind === 'bundled' && !avatarRef.isDefaultAvatar
        ? profileImages[`../assets/profile/${avatarRef.fileName}`]?.default || null
        : null;

  const roleTokens = splitDelimitedTokens(heroData?.subtitle);
  const stackTokens = splitDelimitedTokens(heroData?.stack);

  return (
    <section id="home" className="hero">
      <div className="hero__waves-scrim" aria-hidden="true" />
      {isHydrated && !prefersReducedMotion && typeof onToggleBgMotion === 'function' && (
        <button
          type="button"
          className="hero__motion-toggle"
          onClick={onToggleBgMotion}
          aria-pressed={isBgPaused}
          aria-label={isBgPaused ? 'Resume background wave animation' : 'Pause background wave animation'}
        >
          {isBgPaused ? (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="7 5 19 12 7 19 7 5" />
            </svg>
          ) : (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          )}
          <span>{isBgPaused ? 'Play BG' : 'Pause BG'}</span>
        </button>
      )}
      <div className="hero__container">
        <div className="hero__content">
          <div className="hero__text">
            <h1 className="hero__title">
              {heroData.title}
              <br />
              I’m <span className="hero__name">{heroData.name}.</span>
            </h1>

            {roleTokens.length > 0 && (
              <p className="hero__subtitle">
                {roleTokens.map((token, idx) => (
                  <span key={`${token}-${idx}`} className="hero__meta-token">
                    {token}
                  </span>
                ))}
              </p>
            )}

            {stackTokens.length > 0 && (
              <ul className="hero__stack" aria-label="Primary engineering stack">
                {stackTokens.map((tech, idx) => (
                  <li key={`${tech}-${idx}`} className="hero__stack-item">
                    {tech}
                  </li>
                ))}
              </ul>
            )}

            <p className="hero__description">{heroData.description}</p>

            <div className="hero__buttons">
              {buttons.map((button, index) => {
                const isResumeButton =
                  /resume/i.test(String(button.text || '')) ||
                  (heroData?.resumeLink && button.href === heroData.resumeLink);
                const resolvedHref = isResumeButton
                  ? activeResumeHref || sanitizeSafeHref(button.href) || '#'
                  : sanitizeSafeHref(button.href) || '#';
                const opensExternally =
                  Boolean(button.isExternal) ||
                  /^https?:\/\//i.test(resolvedHref) ||
                  /\.pdf(?:\?.*)?$/i.test(resolvedHref);

                return (
                  <a
                    key={button.href || button.text || index}
                    href={resolvedHref}
                    className={`btn ${button.isPrimary ? 'btn-filled' : ''}`}
                    target={opensExternally ? '_blank' : undefined}
                    rel={opensExternally ? 'noopener noreferrer' : undefined}
                    download={button.download ? 'Pruthiviraj_Sahu_Resume.pdf' : undefined}
                  >
                    {button.text}
                    {opensExternally && (
                      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    )}
                  </a>
                );
              })}
            </div>
          </div>

          <div className="hero__image">
            <div className="hero__image-wrapper">
              <div className="hero__avatar">
                {!isDefaultAvatar && customAvatarSrc ? (
                  <img
                    src={customAvatarSrc}
                    alt="Pruthiviraj Sahu profile portrait"
                    width="380"
                    height="380"
                    decoding="async"
                    fetchPriority="high"
                    data-custom-avatar="true"
                    className="hero__avatar-img"
                  />
                ) : (
                  <picture>
                    <source
                      type="image/webp"
                      srcSet={`${Avatar420} 420w, ${Avatar760} 760w`}
                      sizes="(max-width: 480px) 168px, (max-width: 900px) 200px, 380px"
                    />
                    <img
                      src={Avatar420}
                      alt="Pruthiviraj Sahu profile portrait"
                      width="380"
                      height="380"
                      decoding="async"
                      fetchPriority="high"
                      className="hero__avatar-img"
                    />
                  </picture>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
