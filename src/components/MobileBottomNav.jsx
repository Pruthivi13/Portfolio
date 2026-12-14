import { useEffect, useState } from 'react';
import './MobileBottomNav.css';

const DOCK_ICONS = {
  home: (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1V9.5z" />
    </svg>
  ),
  projects: (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  skills: (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  ),
  experience: (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  ),
  contact: (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  ),
};

const FALLBACK_ICON = (
  <svg
    aria-hidden="true"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

function resolveIconForLink(link) {
  const idKey = typeof link?.href === 'string' ? link.href.replace(/^#/, '').toLowerCase() : '';
  const nameKey = typeof link?.name === 'string' ? link.name.trim().toLowerCase() : '';
  return DOCK_ICONS[idKey] || DOCK_ICONS[nameKey] || FALLBACK_ICON;
}

function isEditableElement(target) {
  if (!target || typeof target.matches !== 'function') return false;
  return target.matches('input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]');
}

const MobileBottomNav = ({
  links = [],
  activeHref = '#home',
  onNavigate,
  isMobileViewport = false,
  isOverlayOpen = false,
}) => {
  const [isInputFocused, setIsInputFocused] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined' || !isMobileViewport) {
      return;
    }

    const syncFocusedState = () => {
      const active = document.activeElement;
      const editableActive = isEditableElement(active);
      if (!editableActive) {
        setIsInputFocused(false);
        return;
      }
      if (window.visualViewport) {
        const isShrunk = window.visualViewport.height < window.innerHeight * 0.82;
        setIsInputFocused(editableActive && isShrunk);
      } else {
        setIsInputFocused(true);
      }
    };

    const handleFocusIn = (event) => {
      if (isEditableElement(event.target)) {
        setIsInputFocused(true);
      }
    };

    const handleFocusOut = () => {
      requestAnimationFrame(() => {
        if (!isEditableElement(document.activeElement)) {
          setIsInputFocused(false);
        }
      });
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', syncFocusedState);

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', syncFocusedState);
    };
  }, [isMobileViewport]);

  const items = Array.isArray(links) ? links : [];
  if (!items.length) return null;

  const rawIndex = items.findIndex((item) => item.href === activeHref);
  const activeIndex = rawIndex >= 0 ? rawIndex : 0;
  const isSuppressed = isOverlayOpen || (isMobileViewport && isInputFocused);
  const isHiddenFromTree = !isMobileViewport || isSuppressed;

  return (
    <nav
      className={`mobile-dock ${isSuppressed ? 'mobile-dock--suppressed' : ''}`}
      aria-label="Mobile section navigation"
      inert={isHiddenFromTree || undefined}
      aria-hidden={isHiddenFromTree || undefined}
    >
      <div className="mobile-dock__surface">
        <div
          className="mobile-dock__track"
          style={{
            '--dock-count': String(items.length),
            '--active-index': String(activeIndex),
          }}
        >
          <span className="mobile-dock__indicator" aria-hidden="true" />
          <ul className="mobile-dock__list">
            {items.map((link) => {
              const isActive = link.href === activeHref;
              return (
                <li key={link.name} className="mobile-dock__item">
                  <a
                    href={link.href}
                    className={`mobile-dock__link ${isActive ? 'mobile-dock__link--active' : ''}`}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={(event) => onNavigate?.(event, link.href)}
                  >
                    <span className="mobile-dock__icon" aria-hidden="true">
                      {resolveIconForLink(link)}
                    </span>
                    <span className="mobile-dock__label">{link.name}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default MobileBottomNav;
