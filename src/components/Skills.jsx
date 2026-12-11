import { useState, useSyncExternalStore } from 'react';
import skillsData from '../data/skills.json';
import { normalizeCollectionItems } from '../utils/media';
import './Skills.css';

const MOBILE_QUERY = '(max-width: 640px)';

const subscribeMobile = (callback) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
};

const getMobileSnapshot = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.(MOBILE_QUERY)?.matches);

const getServerSnapshot = () => false;

const Skills = () => {
  const categories = normalizeCollectionItems(skillsData);
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, getServerSnapshot);
  const [openCategories, setOpenCategories] = useState(() =>
    categories.length > 0 ? { [categories[0].title]: true } : {}
  );

  const allOpen =
    categories.length > 0 && categories.every((cat) => Boolean(openCategories[cat.title]));

  const toggleCategory = (title) => {
    setOpenCategories((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  const toggleAll = () => {
    if (allOpen) {
      setOpenCategories({});
    } else {
      const next = {};
      categories.forEach((cat) => {
        next[cat.title] = true;
      });
      setOpenCategories(next);
    }
  };

  return (
    <section id="skills" className="skills section">
      <div className="skills__container container">
        <div className="skills__top-bar">
          <div className="section-header">
            <h2 className="section-title">SKILLS AND TECHNOLOGIES</h2>
            <p className="section-subtitle">
              Tech Stack, AI Architecture &amp; Engineering Competencies
            </p>
          </div>
          {isMobile && categories.length > 1 && (
            <button
              type="button"
              className="skills__expand-all btn"
              onClick={toggleAll}
              aria-expanded={allOpen}
            >
              {allOpen ? 'Collapse All' : `Expand All (${categories.length})`}
            </button>
          )}
        </div>

        <div className="skills__grid">
          {categories.map((category, index) => {
            const items = Array.isArray(category.skills) ? category.skills : [];
            const isExpanded = !isMobile || Boolean(openCategories[category.title]);
            const panelId = `skills-panel-${index}`;
            const countLabel = String(items.length).padStart(2, '0');
            const indexLabel = String(index + 1).padStart(2, '0');

            return (
              <div
                key={category.title}
                className={`skills__category card ${isExpanded ? 'skills__category--open' : 'skills__category--collapsed'}`}
              >
                {isMobile ? (
                  <h3 className="skills__category-heading">
                    <button
                      type="button"
                      className="skills__accordion-trigger"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      onClick={() => toggleCategory(category.title)}
                    >
                      <span className="skills__accordion-label">
                        <span className="skills__accordion-index">{indexLabel}</span>
                        <span>{category.title}</span>
                      </span>
                      <span className="skills__accordion-meta">
                        <span className="skills__accordion-count">{countLabel}</span>
                        <span className="skills__accordion-icon" aria-hidden="true">
                          {isExpanded ? '−' : '+'}
                        </span>
                      </span>
                    </button>
                  </h3>
                ) : (
                  <h3 className="skills__category-title">{category.title}</h3>
                )}

                {isExpanded && (
                  <ul id={panelId} className="skills__list">
                    {items.map((skill) => (
                      <li key={skill} className="skills__item">
                        <span className="skills__bullet" aria-hidden="true">
                          →
                        </span>
                        <span>{skill}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Skills;
