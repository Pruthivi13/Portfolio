import { useState, useEffect, useRef } from 'react';
import DarkModeToggle from './DarkModeToggle';
import LogoSvg from '../assets/profile/logo.svg';
import navLinks from '../data/navigation.json';
import './Navbar.css';

const MOBILE_BREAKPOINT_QUERY = '(max-width: 768px)';

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const toggleRef = useRef(null);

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

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  const scrollToSection = (e, href) => {
    if (typeof href === 'string' && href.startsWith('#')) {
      e.preventDefault();
      const targetId = href.slice(1);
      const element = targetId ? document.getElementById(targetId) : null;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const behavior = prefersReducedMotion ? 'auto' : 'smooth';
      if (element) {
        element.scrollIntoView({ behavior });
      } else if (!targetId) {
        window.scrollTo({ top: 0, behavior });
      }
    }
    setIsMobileMenuOpen(false);
  };

  const links = Array.isArray(navLinks) ? navLinks : [];
  const isMenuHidden = isMobileViewport && !isMobileMenuOpen;

  return (
    <nav className={`navbar ${isScrolled ? 'navbar--scrolled' : ''}`} aria-label="Primary navigation">
      <div className="navbar__container">
        <a href="#home" className="navbar__logo" onClick={(e) => scrollToSection(e, '#home')}>
          <img src={LogoSvg} alt="PS Logo" width="32" height="32" className="navbar__logo-img" />
        </a>

        <div
          id="navbar-menu"
          className={`navbar__menu ${isMobileMenuOpen ? 'navbar__menu--open' : ''}`}
          inert={isMenuHidden || undefined}
          aria-hidden={isMenuHidden || undefined}
        >
          <ul className="navbar__links">
            {links.map((link) => (
              <li key={link.name}>
                <a
                  href={link.href}
                  className="navbar__link"
                  onClick={(e) => scrollToSection(e, link.href)}
                >
                  {link.name}
                </a>
              </li>
            ))}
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
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="navbar-menu"
          >
            <span aria-hidden="true"></span>
            <span aria-hidden="true"></span>
            <span aria-hidden="true"></span>
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
