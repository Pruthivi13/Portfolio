import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Extract valid in-page section IDs (`#id` -> `id`) from navigation items.
 */
export function getSectionIdsFromNav(navItems) {
  if (!Array.isArray(navItems)) return [];
  return navItems
    .map((item) => (typeof item?.href === 'string' && item.href.startsWith('#') ? item.href.slice(1) : ''))
    .filter(Boolean);
}

/**
 * Resolve the active section ID from tracked intersection state and scroll boundaries.
 * Pure helper so boundary and overlap behavior can be unit tested deterministically.
 */
export function pickActiveSectionId({
  sectionIds,
  intersections,
  scrollY = 0,
  viewportHeight = 800,
  scrollHeight = 2000,
  currentId = null,
}) {
  if (!Array.isArray(sectionIds) || sectionIds.length === 0) return null;

  if (scrollY <= 36) {
    return sectionIds[0];
  }

  if (scrollHeight > viewportHeight && scrollY + viewportHeight >= scrollHeight - 24) {
    return sectionIds[sectionIds.length - 1];
  }

  const targetBandY = viewportHeight * 0.34;
  let bestId = null;
  let bestScore = -Infinity;

  for (const id of sectionIds) {
    const entry = intersections.get(id);
    if (!entry || !entry.isIntersecting) continue;

    const top = typeof entry.top === 'number' ? entry.top : 0;
    const bottom = typeof entry.bottom === 'number' ? entry.bottom : viewportHeight;
    const visibleTop = Math.max(0, top);
    const visibleBottom = Math.min(viewportHeight, bottom);
    const visiblePx = Math.max(0, visibleBottom - visibleTop);
    const bandContains = top <= targetBandY && bottom >= targetBandY;
    const distanceToBand = bandContains
      ? 0
      : Math.min(Math.abs(top - targetBandY), Math.abs(bottom - targetBandY));

    // Favor sections spanning the upper-middle reading band; add mild hysteresis to prevent flicker
    let score = (bandContains ? 1000 : 0) + visiblePx - distanceToBand * 0.6;
    if (id === currentId) {
      score += 48;
    }

    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  return bestId || currentId || sectionIds[0];
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

function getInitialHashHref(sectionIds) {
  if (typeof window === 'undefined') return `#${sectionIds[0] || 'home'}`;
  const rawHash = window.location.hash;
  if (rawHash && sectionIds.includes(rawHash.slice(1))) {
    return rawHash;
  }
  return `#${sectionIds[0] || 'home'}`;
}

/**
 * Shared scroll-navigation and active-section tracking hook for both desktop Navbar and MobileBottomNav.
 * Uses a single IntersectionObserver and lightweight scroll-boundary checks to prevent duplicate observers.
 */
export function useActiveSectionNavigation(navItems) {
  const sectionIds = getSectionIdsFromNav(navItems);
  const sectionIdsKey = sectionIds.join('|');
  const [activeHref, setActiveHref] = useState(() => getInitialHashHref(sectionIds));

  const activeHrefRef = useRef(activeHref);
  const intersectionsRef = useRef(new Map());
  const scrollLockRef = useRef({ targetHref: null, until: 0 });
  const rafBoundaryRef = useRef(null);

  useEffect(() => {
    activeHrefRef.current = activeHref;
  }, [activeHref]);

  const updateActiveFromState = useCallback(() => {
    const ids = sectionIdsKey ? sectionIdsKey.split('|') : [];
    if (!ids.length || typeof window === 'undefined') return;

    const lock = scrollLockRef.current;
    if (lock.targetHref && performance.now() < lock.until) {
      return;
    }
    if (lock.targetHref) {
      scrollLockRef.current = { targetHref: null, until: 0 };
    }

    const currentId = activeHrefRef.current?.startsWith('#') ? activeHrefRef.current.slice(1) : null;
    const nextId = pickActiveSectionId({
      sectionIds: ids,
      intersections: intersectionsRef.current,
      scrollY: window.scrollY || window.pageYOffset || 0,
      viewportHeight: window.innerHeight || 800,
      scrollHeight: document.documentElement?.scrollHeight || 0,
      currentId,
    });

    if (nextId) {
      const nextHref = `#${nextId}`;
      if (nextHref !== activeHrefRef.current) {
        setActiveHref(nextHref);
      }
    }
  }, [sectionIdsKey]);

  const scrollToHref = useCallback(
    (href, { updateHistory = true, instant = false } = {}) => {
      if (typeof window === 'undefined' || typeof href !== 'string' || !href.startsWith('#')) return;
      const targetId = href.slice(1);
      const element = targetId ? document.getElementById(targetId) : null;
      const behavior = instant || prefersReducedMotion() ? 'auto' : 'smooth';

      setActiveHref(href);
      scrollLockRef.current = {
        targetHref: href,
        until: behavior === 'smooth' ? performance.now() + 850 : performance.now() + 80,
      };

      // Immediately ensure target section reveal elements become visible on direct navigation
      if (element) {
        element.querySelectorAll('.reveal-pending').forEach((node) => {
          node.classList.remove('reveal-pending');
          node.classList.add('reveal-visible');
        });
      }

      if (updateHistory && window.location.hash !== href) {
        try {
          window.history.pushState(null, '', href);
        } catch {
          // Ignore history errors in restricted environments
        }
      }

      if (targetId === 'home' || !targetId) {
        window.scrollTo({ top: 0, behavior });
      } else if (element) {
        element.scrollIntoView({ behavior, block: 'start' });
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ids = sectionIdsKey ? sectionIdsKey.split('|') : [];
    if (!ids.length) return;

    const intersections = intersectionsRef.current;
    const targets = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!targets.length) return;

    // On initial mount/refresh with a hash, align scroll cleanly with sticky header offset
    const initialHash = window.location.hash;
    if (initialHash && ids.includes(initialHash.slice(1)) && initialHash !== `#${ids[0]}`) {
      const targetEl = document.getElementById(initialHash.slice(1));
      if (targetEl) {
        requestAnimationFrame(() => {
          scrollToHref(initialHash, { updateHistory: false, instant: true });
        });
      }
    }

    let observer = null;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const id = entry.target?.id;
            if (!id) continue;
            intersections.set(id, {
              isIntersecting: entry.isIntersecting,
              intersectionRatio: entry.intersectionRatio,
              top: entry.boundingClientRect?.top ?? 0,
              bottom: entry.boundingClientRect?.bottom ?? 0,
            });
          }
          updateActiveFromState();
        },
        { rootMargin: '-18% 0px -34% 0px', threshold: [0, 0.1, 0.25, 0.5, 0.75] }
      );
      targets.forEach((el) => observer.observe(el));
    }

    const handleBoundaryScroll = () => {
      if (rafBoundaryRef.current !== null) return;
      rafBoundaryRef.current = window.requestAnimationFrame(() => {
        rafBoundaryRef.current = null;
        updateActiveFromState();
      });
    };

    const handleScrollEnd = () => {
      if (scrollLockRef.current.targetHref) {
        scrollLockRef.current = { targetHref: null, until: 0 };
        updateActiveFromState();
      }
    };

    const handleHashChange = () => {
      const nextHash = window.location.hash;
      if (nextHash && ids.includes(nextHash.slice(1))) {
        scrollToHref(nextHash, { updateHistory: false });
      } else if (!nextHash) {
        scrollToHref(`#${ids[0]}`, { updateHistory: false });
      }
    };

    window.addEventListener('scroll', handleBoundaryScroll, { passive: true });
    window.addEventListener('scrollend', handleScrollEnd, { passive: true });
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      observer?.disconnect();
      intersections.clear();
      if (rafBoundaryRef.current !== null) {
        window.cancelAnimationFrame(rafBoundaryRef.current);
        rafBoundaryRef.current = null;
      }
      window.removeEventListener('scroll', handleBoundaryScroll);
      window.removeEventListener('scrollend', handleScrollEnd);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [sectionIdsKey, scrollToHref, updateActiveFromState]);

  return { activeHref, scrollToHref };
}

/**
 * Subtle one-shot reveal observer for major section headers & primary content groups below the fold.
 * SSR-safe, never hides Hero or already-visible elements, and respects prefers-reduced-motion.
 */
export function useSectionReveals(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') return;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;

    const selectors = [
      '#projects .section-header',
      '#projects .projects__filters',
      '#projects .projects__carousel',
      '#skills .section-header',
      '#skills .skills__grid',
      '#experience .section-header',
      '#experience .experience__panel',
      '#contact .section-header',
      '#contact .footer__cards-grid',
    ];

    const targets = [];
    selectors.forEach((selector) => {
      const el = document.querySelector(selector);
      if (el) targets.push(el);
    });

    if (!targets.length) return;

    const viewportH = window.innerHeight || 800;
    const pendingTargets = [];

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      // Never hide elements already at or above the current fold
      if (rect.top < viewportH * 0.96) {
        el.classList.add('reveal-visible');
      } else {
        el.classList.add('reveal-pending');
        if (!el.classList.contains('section-header')) {
          el.dataset.revealDelay = '1';
        }
        pendingTargets.push(el);
      }
    });

    if (!pendingTargets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            entry.target.classList.remove('reveal-pending');
            entry.target.classList.add('reveal-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px -24px 0px' }
    );

    pendingTargets.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      pendingTargets.forEach((el) => {
        el.classList.remove('reveal-pending');
        delete el.dataset.revealDelay;
      });
    };
  }, [enabled]);
}
