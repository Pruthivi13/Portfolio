const THEME_STORAGE_KEY = 'theme';
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

/**
 * Safely read a saved theme preference from localStorage.
 * Returns null if storage is unavailable or contains an invalid value.
 */
export function getSavedTheme(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null;
  try {
    const saved = storage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' || saved === 'light' ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Resolve the current theme from DOM attribute, saved storage, or system preference.
 */
export function getInitialTheme() {
  if (typeof document === 'undefined') return 'light';

  const current = document.documentElement.getAttribute('data-theme');
  if (current === 'dark' || current === 'light') {
    return current;
  }

  const saved = getSavedTheme();
  if (saved) return saved;

  try {
    return typeof window !== 'undefined' &&
      window.matchMedia?.(DARK_MEDIA_QUERY)?.matches
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

/**
 * Apply theme to the root element and persist it safely to localStorage.
 */
export function applyTheme(theme, persist = true) {
  const normalized = theme === 'dark' ? 'dark' : 'light';

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', normalized);
    const themeMeta = document.querySelector?.('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', normalized === 'dark' ? '#0f0f0f' : '#ffffff');
    }
  }

  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota or security errors in restricted browsing modes
    }
  }

  return normalized;
}

/**
 * Subscribe to theme changes from `data-theme` mutations and system color-scheme updates.
 */
export function subscribeToThemeChange(onChange) {
  if (typeof document === 'undefined') return () => {};

  let observer = null;
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.attributeName === 'data-theme') {
          const next = document.documentElement.getAttribute('data-theme');
          onChange(next === 'dark' ? 'dark' : 'light');
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  }

  let mediaQuery = null;
  const handleMediaChange = (event) => {
    if (!getSavedTheme()) {
      const next = event.matches ? 'dark' : 'light';
      applyTheme(next, false);
      onChange(next);
    }
  };

  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleMediaChange);
    }
  }

  return () => {
    observer?.disconnect();
    if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', handleMediaChange);
    }
  };
}
