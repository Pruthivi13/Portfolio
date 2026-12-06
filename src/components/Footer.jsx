import footerData from '../data/footer.json';
import { sanitizeSafeHref } from '../utils/media';
import './Footer.css';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const {
    email = '',
    phone = '',
    copyright = '',
    tagline = '',
    social = [],
  } = footerData || {};

  const emailComposeUrl = email
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`
    : undefined;
  const telHref = phone ? `tel:${String(phone).replace(/\s+/g, '')}` : undefined;
  const socialLinks = Array.isArray(social) ? social : [];

  return (
    <footer id="contact" className="footer">
      <div className="footer__container container">
        {/* Section Header */}
        <div className="section-header">
          <h2 className="section-title">GET IN TOUCH</h2>
          <p className="section-subtitle">
            Let’s collaborate or build something great together
          </p>
        </div>

        {/* Contact Cards Grid */}
        <div className="footer__cards-grid">
          {/* Email Card */}
          <div className="footer__card card">
            <div className="footer__card-header">
              <span className="footer__card-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
              </span>
              <h3 className="footer__card-title">EMAIL</h3>
            </div>
            <a
              href={emailComposeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="footer__card-value-link"
            >
              {email}
            </a>
            <a
              href={emailComposeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn footer__card-btn"
            >
              SEND EMAIL
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="7" y1="17" x2="17" y2="7"/>
                <polyline points="7,7 17,7 17,17"/>
              </svg>
            </a>
          </div>

          {/* Phone Card */}
          <div className="footer__card card">
            <div className="footer__card-header">
              <span className="footer__card-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
              </span>
              <h3 className="footer__card-title">PHONE</h3>
            </div>
            <a href={telHref} className="footer__card-value-link">
              {phone}
            </a>
            <a
              href={telHref}
              className="btn footer__card-btn"
            >
              CALL
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="7" y1="17" x2="17" y2="7"/>
                <polyline points="7,7 17,7 17,17"/>
              </svg>
            </a>
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div className="footer__bottom">
          <p className="footer__copyright">
            © {currentYear} {String(copyright).toUpperCase()} • {tagline}
          </p>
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
        </div>
      </div>
    </footer>
  );
};

export default Footer;
