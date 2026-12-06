import { useState } from 'react';
import projectsData from '../data/projects.json';
import {
  normalizeCollectionItems,
  resolveManagedImageRef,
  sanitizeSafeHref,
} from '../utils/media';
import {
  DEFAULT_PROJECT_CATEGORY,
  filterProjects,
  getProjectCategories,
} from '../utils/projects';
import './Projects.css';

// Import all project images (bundled PNG/JPG/WebP + responsive WebP variants)
const projectImages = import.meta.glob('../assets/projects/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}', {
  eager: true,
});
const projectOptimized = import.meta.glob('../assets/projects/optimized/*.webp', { eager: true });

// Helper function to resolve either bundled assets or `/uploads/...` CMS paths safely
const getImageUrl = (imageValue) => {
  const ref = resolveManagedImageRef(imageValue, { allowDefaultSvg: false });
  if (!ref) return null;
  if (ref.kind === 'public') return ref.src;
  const imagePath = `../assets/projects/${ref.fileName}`;
  return projectImages[imagePath]?.default || null;
};

// Helper function to get responsive WebP srcSet URLs when optimized variants exist
const getWebpSources = (imageValue) => {
  const ref = resolveManagedImageRef(imageValue, { allowDefaultSvg: false });
  if (!ref || ref.kind !== 'bundled') return null;
  const baseName = ref.fileName.replace(/\.(?:png|jpe?g|webp)$/i, '');
  const w640 = projectOptimized[`../assets/projects/optimized/${baseName}-640.webp`]?.default || null;
  const w960 = projectOptimized[`../assets/projects/optimized/${baseName}-960.webp`]?.default || null;
  if (!w640 || !w960) return null;
  return `${w640} 640w, ${w960} 960w`;
};

const Projects = () => {
  const projects = normalizeCollectionItems(projectsData);
  const categories = getProjectCategories(projects);
  const [activeCategory, setActiveCategory] = useState(DEFAULT_PROJECT_CATEGORY);
  const visibleProjects = filterProjects(projects, activeCategory);

  return (
    <section id="projects" className="projects section">
      <div className="projects__container container">
        <div className="section-header">
          <h2 className="section-title">PROJECTS</h2>
          <p className="section-subtitle">
            Featured Systems, Microservices &amp; Frontend Engineering
          </p>
        </div>

        {categories.length > 1 && (
          <div
            className="projects__filters"
            role="group"
            aria-label="Filter projects by category"
          >
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className="projects__filter-btn"
                aria-pressed={activeCategory === category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        )}

        <div className="projects__grid">
          {visibleProjects.map((project, projectIndex) => {
            const imageUrl = getImageUrl(project.image);
            const webpSrcSet = getWebpSources(project.image);
            const techStack = Array.isArray(project.tech)
              ? [...new Set(project.tech)]
              : [];
            const highlights = Array.isArray(project.features)
              ? project.features.slice(0, 3)
              : [];
            const projectHref = sanitizeSafeHref(project.link) || '#projects';
            const githubHref = sanitizeSafeHref(project.github);
            const isExternal = /^https?:\/\//i.test(projectHref);
            const ctaLabel = project.linkLabel || 'View project';

            return (
              <article key={project.id ?? project.title ?? projectIndex} className="project-card card">
                <a
                  href={projectHref}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className="project-card__image-link"
                  aria-label={`${project.title} — ${ctaLabel}`}
                >
                  <div className="project-card__image">
                    <div className="project-card__image-header">
                      <div className="project-card__header-left">
                        <span className="project-card__dots" aria-hidden="true">
                          <span></span>
                          <span></span>
                        </span>
                        <span className="project-card__filename">{project.title}</span>
                      </div>
                      {project.category && (
                        <span className="project-card__category">{project.category}</span>
                      )}
                    </div>
                    <div className="project-card__preview">
                      {imageUrl ? (
                        <picture>
                          {webpSrcSet && (
                            <source
                              type="image/webp"
                              srcSet={webpSrcSet}
                              sizes="(max-width: 480px) calc(100vw - 32px), (max-width: 820px) calc(100vw - 48px), 560px"
                            />
                          )}
                          <img
                            src={imageUrl}
                            alt={`${project.title} preview`}
                            width="960"
                            height="480"
                            loading="lazy"
                            decoding="async"
                            className="project-card__screenshot"
                          />
                        </picture>
                      ) : (
                        <svg aria-hidden="true" viewBox="0 0 200 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="10" y="10" width="180" height="100" stroke="currentColor" strokeWidth="2" fill="none"/>
                          <line x1="10" y1="30" x2="190" y2="30" stroke="currentColor" strokeWidth="1"/>
                          <rect x="20" y="40" width="60" height="60" stroke="currentColor" strokeWidth="1" fill="none"/>
                          <line x1="90" y1="45" x2="180" y2="45" stroke="currentColor" strokeWidth="1"/>
                          <line x1="90" y1="55" x2="160" y2="55" stroke="currentColor" strokeWidth="1"/>
                          <line x1="90" y1="65" x2="170" y2="65" stroke="currentColor" strokeWidth="1"/>
                          <rect x="90" y="80" width="50" height="15" stroke="currentColor" strokeWidth="1" fill="none"/>
                        </svg>
                      )}
                    </div>
                  </div>
                </a>
                <div className="project-card__content">
                  <h3 className="project-card__title">{project.title}</h3>
                  <p className="project-card__description">{project.description}</p>
                  {highlights.length > 0 && (
                    <ul className="project-card__features">
                      {highlights.map((feature) => (
                        <li key={feature} className="project-card__feature-item">
                          <span className="project-card__feature-bullet" aria-hidden="true">→</span>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="project-card__tech">
                    {techStack.map((tech) => (
                      <span key={tech} className="tag">{tech}</span>
                    ))}
                  </div>
                  <div className="project-card__actions">
                    <a
                      href={projectHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className="project-card__link btn"
                    >
                      {ctaLabel}
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="7" y1="17" x2="17" y2="7"/>
                        <polyline points="7,7 17,7 17,17"/>
                      </svg>
                    </a>
                    {githubHref && githubHref !== projectHref && (
                      <a
                        href={githubHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="project-card__link btn"
                      >
                        GitHub
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="7" y1="17" x2="17" y2="7"/>
                          <polyline points="7,7 17,7 17,17"/>
                        </svg>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Projects;
