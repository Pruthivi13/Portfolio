import { Suspense, lazy } from 'react';
import AvatarSvg from '../assets/profile/avatar.svg';
import Avatar420 from '../assets/profile/avatar-420.webp';
import Avatar760 from '../assets/profile/avatar-760.webp';
import heroData from '../data/hero.json';
import './Hero.css';

const AnimatedBackground = lazy(() => import('./AnimatedBackground'));

const Hero = () => {
  const buttons = Array.isArray(heroData?.buttons) ? heroData.buttons : [];

  return (
    <section id="home" className="hero">
      <Suspense fallback={null}>
        <AnimatedBackground />
      </Suspense>
      <div className="hero__container">
        <div className="hero__content">
          <div className="hero__text">
            <h1 className="hero__title">
              {heroData.title}<br />
              I’m <span className="hero__name">{heroData.name}.</span>
            </h1>
            <p className="hero__subtitle">
              {heroData.subtitle}
            </p>
            {heroData.stack && (
              <p className="hero__stack">
                {heroData.stack}
              </p>
            )}
            <p className="hero__description">
              {heroData.description}
            </p>
            <div className="hero__buttons">
              {buttons.map((button, index) => (
                <a
                  key={button.href || button.text || index}
                  href={button.href}
                  className={`btn ${button.isPrimary ? 'btn-filled' : ''}`}
                  target={button.isExternal ? '_blank' : undefined}
                  rel={button.isExternal ? 'noopener noreferrer' : undefined}
                  download={button.download ? 'Pruthiviraj_Sahu_Resume.pdf' : undefined}
                >
                  {button.text}
                  {button.isExternal && (
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                      <polyline points="15 3 21 3 21 9"/>
                      <line x1="10" y1="14" x2="21" y2="3"/>
                    </svg>
                  )}
                </a>
              ))}
            </div>
          </div>
          <div className="hero__image">
            <div className="hero__image-wrapper">
              <div className="hero__avatar">
                <picture>
                  <source
                    type="image/webp"
                    srcSet={`${Avatar420} 420w, ${Avatar760} 760w`}
                    sizes="(max-width: 480px) 168px, (max-width: 900px) 200px, 380px"
                  />
                  <img
                    src={AvatarSvg}
                    alt="Pruthiviraj Sahu profile portrait"
                    width="380"
                    height="380"
                    decoding="async"
                    fetchPriority="high"
                    className="hero__avatar-img"
                  />
                </picture>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
