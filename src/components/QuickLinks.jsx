import heroData from '../data/hero.json';
import quicklinksData from '../data/quicklinks.json';
import {
  normalizeCollectionItems,
  resolveResumeHref,
  sanitizeSafeHref,
} from '../utils/media';
import './QuickLinks.css';

// Icon mapping for quick links
const QUICK_LINK_ICONS = {
  GitHub: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>
    </svg>
  ),
  LinkedIn: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/>
      <rect x="2" y="9" width="4" height="12"/>
      <circle cx="4" cy="4" r="2"/>
    </svg>
  ),
  Resume: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14,2 14,8 20,8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10,9 9,9 8,9"/>
    </svg>
  ),
  Email: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
      <polyline points="22,6 12,13 2,6"/>
    </svg>
  ),
  YouTube: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/>
      <polygon points="9.75,15.02 15.5,11.75 9.75,8.48"/>
    </svg>
  ),
};

const getIcon = (name) => QUICK_LINK_ICONS[name] || null;

const QuickLinks = () => {
  const links = normalizeCollectionItems(quicklinksData);
  const uploadedResumePdf =
    typeof heroData?.resumePdf === 'string' && heroData.resumePdf.trim()
      ? resolveResumeHref(heroData)
      : null;

  return (
    <section className="quick-links">
      <div className="quick-links__container">
        <h2 className="quick-links__title">Quick links</h2>
        <div className="quick-links__grid">
          {links.map((link) => {
            const rawUrl = link.name === 'Resume' && uploadedResumePdf ? uploadedResumePdf : link.url;
            const safeUrl = sanitizeSafeHref(rawUrl) || '#';
            const isExternal = /^https?:\/\//i.test(safeUrl) || /\.pdf(?:\?.*)?$/i.test(safeUrl);
            return (
              <a
                key={link.name}
                href={safeUrl}
                className="quick-links__item"
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                <span className="quick-links__name">
                  {getIcon(link.name)}
                  {link.name}
                </span>
                <svg aria-hidden="true" className="quick-links__arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="7" y1="17" x2="17" y2="7"/>
                  <polyline points="7,7 17,7 17,17"/>
                </svg>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default QuickLinks;
