import { useState } from 'react';
import footerData from '../data/footer.json';
import { sanitizeSafeHref } from '../utils/media';
import './Footer.css';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const [copiedEmail, setCopiedEmail] = useState(false);

  const {
    email = '',
    phonePolicy = 'Privacy-protected · Shared upon email inquiry.',
    callSubject = 'Call Request — Pruthiviraj Sahu Portfolio',
    copyright = '',
    tagline = '',
    social = [],
  } = footerData || {};

  const mailtoHref = email ? `mailto:${email}` : undefined;
  const callRequestHref = email
    ? `mailto:${email}?subject=${encodeURIComponent(callSubject)}&body=${encodeURIComponent(
        "Hi Pruthiviraj,\n\nI'd like to schedule a brief call or request your phone number regarding:\n"
      )}`
    : undefined;
  const socialLinks = Array.isArray(social) ? social : [];
  const linkedinLink = socialLinks.find((item) => /linkedin/i.test(item?.name || ''));
  const safeLinkedinHref = linkedinLink ? sanitizeSafeHref(linkedinLink.url) : null;

  const handleCopyEmail = async () => {
    if (!email) return;
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(email);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const area = document.createElement('textarea');
        area.value = email;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        copied = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        copied = false;
      }
    }
    setCopiedEmail(copied);
    if (copied) {
      setTimeout(() => setCopiedEmail(false), 2400);
    }
  };

  const handleBackToTop = () => {
    if (typeof window === 'undefined') return;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer id="contact" className="footer">
      <div className="footer__container container">
        <div className="section-header">
          <h2 className="section-title">GET IN TOUCH</h2>
          <p className="section-subtitle">
            Let’s collaborate or build something great together
          </p>
        </div>

        <div className="footer__cards-grid">
          <div className="footer__card card">
            <div className="footer__card-header">
              <span className="footer__card-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </span>
              <h3 className="footer__card-title">EMAIL</h3>
            </div>
            <p className="footer__card-value">{email}</p>
            <p className="footer__card-note">
              Best for project inquiries, roles, or quick technical introductions.
            </p>
            <div className="footer__card-actions">
              <a href={mailtoHref} className="btn btn-filled footer__card-btn">
                SEND EMAIL
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </a>
              <button
                type="button"
                className="btn footer__copy-btn"
                onClick={handleCopyEmail}
                aria-label="Copy email address to clipboard"
              >
                {copiedEmail ? 'Copied' : 'Copy'}
              </button>
            </div>
            <span className="footer__live-status" aria-live="polite">
              {copiedEmail ? 'Email address copied to clipboard.' : ''}
            </span>
          </div>

          <div className="footer__card card">
            <div className="footer__card-header">
              <span className="footer__card-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </span>
              <h3 className="footer__card-title">DIRECT CALL</h3>
            </div>
            <p className="footer__card-value">{phonePolicy}</p>
            <p className="footer__card-note">
              Number is intentionally omitted from public markup to prevent automated scraping.
            </p>
            <div className="footer__card-actions">
              <a href={callRequestHref} className="btn btn-filled footer__card-btn">
                REQUEST CALL
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </a>
              {safeLinkedinHref && (
                <a
                  href={safeLinkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn footer__copy-btn"
                >
                  LinkedIn
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="footer__bottom">
          <p className="footer__copyright">
            © {currentYear} {String(copyright).toUpperCase()} • {tagline}
          </p>
          <div className="footer__bottom-right">
            <div className="footer__social-links">
              {socialLinks.map((link) => {
                const safeUrl = sanitizeSafeHref(link.url);
                if (!safeUrl) return null;
                return (
                  <a
                    key={link.name}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer__social-item"
                  >
                    {String(link.name).toUpperCase()}
                  </a>
                );
              })}
            </div>
            <button
              type="button"
              className="btn footer__top-btn"
              onClick={handleBackToTop}
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
