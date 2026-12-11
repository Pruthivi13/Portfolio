import { useState, useEffect, useRef, useCallback } from 'react';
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

const projectImages = import.meta.glob('../assets/projects/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}', {
  eager: true,
});
const projectOptimized = import.meta.glob('../assets/projects/optimized/*.webp', { eager: true });

const getImageUrl = (imageValue) => {
  const ref = resolveManagedImageRef(imageValue, { allowDefaultSvg: false });
  if (!ref) return null;
  if (ref.kind === 'public') return ref.src;
  const imagePath = `../assets/projects/${ref.fileName}`;
  return projectImages[imagePath]?.default || null;
};

const getWebpSources = (imageValue) => {
  const ref = resolveManagedImageRef(imageValue, { allowDefaultSvg: false });
  if (!ref || ref.kind !== 'bundled') return null;
  const baseName = ref.fileName.replace(/\.(?:png|jpe?g|webp)$/i, '');
  const w640 = projectOptimized[`../assets/projects/optimized/${baseName}-640.webp`]?.default || null;
  const w960 = projectOptimized[`../assets/projects/optimized/${baseName}-960.webp`]?.default || null;
  if (!w640 || !w960) return null;
  return `${w640} 640w, ${w960} 960w`;
};

const formatIndex = (num) => String(num).padStart(2, '0');

const Projects = () => {
  const projects = normalizeCollectionItems(projectsData);
  const categories = getProjectCategories(projects);
  const [activeCategory, setActiveCategory] = useState(DEFAULT_PROJECT_CATEGORY);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef(null);
  const dragStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const modalTriggerRef = useRef(null);
  const modalCloseRef = useRef(null);
  const modalRef = useRef(null);

  const visibleProjects = filterProjects(projects, activeCategory);
  const totalSlides = visibleProjects.length;

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const slides = [...track.querySelectorAll('.projects__slide')];
    if (!slides.length) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    const scrollLeft = track.scrollLeft;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    setCanScrollPrev(scrollLeft > 8);
    setCanScrollNext(scrollLeft < maxScroll - 8);

    // Determine slide closest to track left edge
    let closestIdx = 0;
    let smallestDelta = Infinity;
    slides.forEach((slide, idx) => {
      const delta = Math.abs(slide.offsetLeft - scrollLeft);
      if (delta < smallestDelta) {
        smallestDelta = delta;
        closestIdx = idx;
      }
    });
    setActiveSlideIndex(closestIdx);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollLeft = 0;
    const rafId = requestAnimationFrame(() => updateScrollState());
    const handleResize = () => updateScrollState();
    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [activeCategory, totalSlides, updateScrollState]);

  // Desktop mouse wheel: support Shift+Wheel horizontally without hijacking normal vertical page scroll
  const handleWheel = (event) => {
    const track = trackRef.current;
    if (!track) return;
    if (event.shiftKey && Math.abs(event.deltaY) > 0) {
      event.preventDefault();
      track.scrollLeft += event.deltaY;
    }
  };

  // Desktop mouse drag-to-scroll (does not capture touch swipe or interactive links/buttons)
  const handlePointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target.closest('a, button, input, select, textarea')) return;
    const track = trackRef.current;
    if (!track) return;
    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event) => {
    const state = dragStateRef.current;
    const track = trackRef.current;
    if (!state.active || !track) return;
    const dx = event.clientX - state.startX;
    if (Math.abs(dx) > 4) state.moved = true;
    track.scrollLeft = state.startScrollLeft - dx;
  };

  const handlePointerEnd = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  const scrollToSlide = (index) => {
    const track = trackRef.current;
    if (!track) return;
    const slides = [...track.querySelectorAll('.projects__slide')];
    const bounded = Math.max(0, Math.min(index, slides.length - 1));
    const targetSlide = slides[bounded];
    if (!targetSlide) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    track.scrollTo({
      left: targetSlide.offsetLeft,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
    setActiveSlideIndex(bounded);
  };

  const handleTrackKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      scrollToSlide(activeSlideIndex + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      scrollToSlide(activeSlideIndex - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      scrollToSlide(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      scrollToSlide(totalSlides - 1);
    }
  };

  // System Case-Study Modal Focus Management & Esc Close
  useEffect(() => {
    if (!selectedProject) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modalCloseRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedProject(null);
        modalTriggerRef.current?.focus();
        return;
      }
      if (event.key === 'Tab' && modalRef.current) {
        const focusables = [...modalRef.current.querySelectorAll('a, button, [tabindex="0"]')].filter(
          (el) => !el.hasAttribute('disabled')
        );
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
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedProject]);

  const openCaseStudy = (project, triggerEl) => {
    modalTriggerRef.current = triggerEl || null;
    setSelectedProject(project);
  };

  const closeCaseStudy = () => {
    setSelectedProject(null);
    modalTriggerRef.current?.focus();
  };

  const modalImageUrl = selectedProject ? getImageUrl(selectedProject.image) : null;
  const modalWebpSrcSet = selectedProject ? getWebpSources(selectedProject.image) : null;
  const modalProjectHref = selectedProject ? sanitizeSafeHref(selectedProject.link) || '#projects' : '#';
  const modalGithubHref = selectedProject ? sanitizeSafeHref(selectedProject.github) : null;
  const modalIsExternal = /^https?:\/\//i.test(modalProjectHref);

  return (
    <section id="projects" className="projects section">
      <div className="projects__container container">
        <div className="projects__top-bar">
          <div className="section-header">
            <h2 className="section-title">PROJECTS</h2>
            <p className="section-subtitle">
              Featured Systems, Microservices &amp; Frontend Engineering
            </p>
          </div>

          <div className="projects__controls-meta" aria-label="Carousel status and controls">
            <span className="projects__counter" aria-live="polite">
              {formatIndex(Math.min(activeSlideIndex + 1, Math.max(1, totalSlides)))} / {formatIndex(totalSlides)}
            </span>
            <div className="projects__nav-buttons">
              <button
                type="button"
                className="projects__carousel-btn"
                onClick={() => scrollToSlide(activeSlideIndex - 1)}
                disabled={!canScrollPrev}
                aria-label="Previous project slide"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                className="projects__carousel-btn"
                onClick={() => scrollToSlide(activeSlideIndex + 1)}
                disabled={!canScrollNext}
                aria-label="Next project slide"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>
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
                onClick={() => {
                  setActiveCategory(category);
                  setActiveSlideIndex(0);
                }}
              >
                {category}
              </button>
            ))}
          </div>
        )}

        <div
          className="projects__carousel"
          role="region"
          aria-roledescription="carousel"
          aria-label="Engineering projects carousel"
        >
          <div
            ref={trackRef}
            className={`projects__track ${isDragging ? 'projects__track--dragging' : ''}`}
            tabIndex={0}
            aria-label="Scrollable project list. Use Left and Right arrow keys or swipe."
            onScroll={updateScrollState}
            onWheel={handleWheel}
            onKeyDown={handleTrackKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onPointerLeave={handlePointerEnd}
          >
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
              const isDiagram = /civicdesk/i.test(String(project.title || ''));
              const isActive = projectIndex === activeSlideIndex;

              return (
                <article
                  key={project.id ?? project.title ?? projectIndex}
                  className="project-card card projects__slide"
                  aria-roledescription="slide"
                  aria-label={`${projectIndex + 1} of ${totalSlides}: ${project.title}`}
                  data-active={isActive ? 'true' : 'false'}
                >
                  <div className="project-card__image">
                    <div className="project-card__image-header">
                      <span className="project-card__index">
                        {formatIndex(projectIndex + 1)} · {project.subtitle || project.title}
                      </span>
                      {project.category && (
                        <span className="project-card__category">{project.category}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="project-card__preview-trigger"
                      onClick={(e) => openCaseStudy(project, e.currentTarget)}
                    >
                      <span className="project-card__preview">
                        {imageUrl ? (
                          <picture>
                            {webpSrcSet && (
                              <source
                                type="image/webp"
                                srcSet={webpSrcSet}
                                sizes="(max-width: 640px) 84vw, (max-width: 1024px) 62vw, 540px"
                              />
                            )}
                            <img
                              src={imageUrl}
                              alt={`${project.title} preview`}
                              width="960"
                              height="480"
                              loading="lazy"
                              decoding="async"
                              className={`project-card__screenshot${isDiagram ? ' project-card__screenshot--contain' : ''}`}
                            />
                          </picture>
                        ) : (
                          <svg aria-hidden="true" viewBox="0 0 200 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect x="10" y="10" width="180" height="100" stroke="currentColor" strokeWidth="2" fill="none" />
                            <line x1="10" y1="30" x2="190" y2="30" stroke="currentColor" strokeWidth="1" />
                            <rect x="20" y="40" width="60" height="60" stroke="currentColor" strokeWidth="1" fill="none" />
                          </svg>
                        )}
                      </span>
                      <span className="project-card__preview-hint">Inspect System Brief</span>
                    </button>
                  </div>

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
                        className="project-card__link btn btn-filled"
                      >
                        {ctaLabel}
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="7" y1="17" x2="17" y2="7" />
                          <polyline points="7,7 17,7 17,17" />
                        </svg>
                      </a>
                      <button
                        type="button"
                        className="project-card__link btn"
                        onClick={(e) => openCaseStudy(project, e.currentTarget)}
                      >
                        Case Study
                      </button>
                      {githubHref && githubHref !== projectHref && (
                        <a
                          href={githubHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="project-card__link btn"
                        >
                          GitHub
                          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="7" y1="17" x2="17" y2="7" />
                            <polyline points="7,7 17,7 17,17" />
                          </svg>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalSlides > 1 && (
            <div className="projects__indicators" role="tablist" aria-label="Choose a project slide">
              {visibleProjects.map((project, idx) => (
                <button
                  key={project.id ?? project.title ?? idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeSlideIndex}
                  aria-label={`Slide ${idx + 1}: ${project.title}`}
                  className={`projects__indicator ${idx === activeSlideIndex ? 'projects__indicator--active' : ''}`}
                  onClick={() => scrollToSlide(idx)}
                >
                  <span className="projects__indicator-bar" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* System Brief / Case-Study Modal Drawer */}
      {selectedProject && (
        <div
          className="project-modal__backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeCaseStudy();
          }}
        >
          <div
            ref={modalRef}
            className="project-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
          >
            <div className="project-modal__header">
              <div>
                <p className="project-modal__eyebrow">
                  {selectedProject.category} · {selectedProject.subtitle}
                </p>
                <h3 id="project-modal-title" className="project-modal__title">
                  {selectedProject.title}
                </h3>
              </div>
              <button
                ref={modalCloseRef}
                type="button"
                className="project-modal__close"
                aria-label="Close case study"
                onClick={closeCaseStudy}
              >
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {modalImageUrl && (
              <div className="project-modal__media">
                <picture>
                  {modalWebpSrcSet && (
                    <source type="image/webp" srcSet={modalWebpSrcSet} sizes="(max-width: 768px) 92vw, 720px" />
                  )}
                  <img
                    src={modalImageUrl}
                    alt={`${selectedProject.title} system capture`}
                    width="960"
                    height="480"
                    className={`project-modal__img ${/civicdesk/i.test(selectedProject.title) ? 'project-modal__img--contain' : ''}`}
                  />
                </picture>
              </div>
            )}

            <div className="project-modal__body">
              <h4 className="project-modal__section-label">System Overview</h4>
              <p className="project-modal__desc">{selectedProject.description}</p>

              {Array.isArray(selectedProject.features) && selectedProject.features.length > 0 && (
                <>
                  <h4 className="project-modal__section-label">Key Capabilities &amp; Architecture</h4>
                  <ul className="project-modal__list">
                    {selectedProject.features.map((item) => (
                      <li key={item}>
                        <span aria-hidden="true">→</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {Array.isArray(selectedProject.tech) && selectedProject.tech.length > 0 && (
                <>
                  <h4 className="project-modal__section-label">Technology Stack</h4>
                  <div className="project-modal__tags">
                    {[...new Set(selectedProject.tech)].map((tech) => (
                      <span key={tech} className="tag">{tech}</span>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="project-modal__footer">
              <a
                href={modalProjectHref}
                target={modalIsExternal ? '_blank' : undefined}
                rel={modalIsExternal ? 'noopener noreferrer' : undefined}
                className="btn btn-filled"
              >
                {selectedProject.linkLabel || 'View Project'}
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="7" y1="17" x2="17" y2="7" />
                  <polyline points="7,7 17,7 17,17" />
                </svg>
              </a>
              {modalGithubHref && modalGithubHref !== modalProjectHref && (
                <a
                  href={modalGithubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  GitHub Repository
                </a>
              )}
              <button type="button" className="btn" onClick={closeCaseStudy}>
                Close Brief
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Projects;
