import { useState, useEffect, useRef } from 'react';
import DarkModeToggle from './DarkModeToggle';
import MobileBottomNav from './MobileBottomNav';
import BrandAvatar from '../assets/profile/brand-avatar.png';
import navLinks from '../data/navigation.json';
import { useActiveSectionNavigation } from '../utils/sectionNavigation';
import './Navbar.css';

const MOBILE_BREAKPOINT_QUERY = '(max-width: 768px)';

const Navbar = ({ showMobileDock = true, isOverlayOpen = false }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const toggleRef = useRef(null);
  const menuRef = useRef(null);

  const links = Array.isArray(navLinks) ? navLinks : [];
  const { activeHref, scrollToHref } = useActiveSectionNavigation(links);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT_QUERY);
    const updateViewport = () => {
      setIsMobileViewport(mediaQuery.matches);
      if (!mediaQuery.matches) {
        setIsMobileMenuOpen(false);
      }
    };
    updateViewport();
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', updateViewport);
      return () => mediaQuery.removeEventListener('change', updateViewport);
    }
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const mainEl = document.getElementById('main-content');
    const footerEl = document.getElementById('contact');
    if (mainEl) mainEl.inert = true;
    if (footerEl) footerEl.inert = true;

    const firstLink = menuRef.current?.querySelector('a, button');
    firstLink?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        toggleRef.current?.focus();
        return;
      }

      if (event.key === 'Tab') {
        const focusables = [
          toggleRef.current,
          ...(menuRef.current?.querySelectorAll('a, button') || []),
        ].filter(Boolean);
        if (focusables.length < 2) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      if (mainEl) mainEl.inert = false;
      if (footerEl) footerEl.inert = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  const scrollToSection = (e, href) => {
    if (typeof href === 'string' && href.startsWith('#')) {
      e.preventDefault();
      scrollToHref(href);
    }
    setIsMobileMenuOpen(false);
  };

  const isMenuHidden = isMobileViewport && !isMobileMenuOpen;

  return (
    <>
      <nav className={`navbar ${isScrolled ? 'navbar--scrolled' : ''}`} aria-label="Primary navigation">
        <div className="navbar__container">
          <a
            href="#home"
            className="navbar__logo"
            aria-label="Pruthiviraj Sahu — Back to top"
            onClick={(e) => scrollToSection(e, '#home')}
          >
            <img src={BrandAvatar} alt="Pruthiviraj avatar logo" width="36" height="36" className="navbar__logo-img" />
          </a>

          <div
            ref={menuRef}
            id="navbar-menu"
            className={`navbar__menu ${isMobileMenuOpen ? 'navbar__menu--open' : ''}`}
            inert={isMenuHidden || undefined}
            aria-hidden={isMenuHidden || undefined}
          >
            <ul className="navbar__links">
              {links.map((link) => {
                const isActive = activeHref === link.href;
                return (
                  <li key={link.name}>
                    <a
                      href={link.href}
                      aria-current={isActive ? 'location' : undefined}
                      className={`navbar__link ${isActive ? 'navbar__link--active' : ''}`}
                      onClick={(e) => scrollToSection(e, link.href)}
                    >
                      {link.name}
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="navbar__dark-toggle-desktop">
              <DarkModeToggle />
            </div>
          </div>

          <div className="navbar__mobile-actions">
            <DarkModeToggle />
            <button
              ref={toggleRef}
              type="button"
              className={`navbar__mobile-toggle ${isMobileMenuOpen ? 'active' : ''}`}
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="navbar-menu"
            >
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </div>
      </nav>
      {showMobileDock && (
        <MobileBottomNav
          links={links}
          activeHref={activeHref}
          onNavigate={scrollToSection}
          isMobileViewport={isMobileViewport}
          isOverlayOpen={isOverlayOpen || isMobileMenuOpen}
        />
      )}
    </>
  );
};

export default Navbar;
