import experienceData from '../data/experience.json';
import './Experience.css';

const Experience = () => {
  const {
    experience = [],
    education = [],
    certifications = [],
  } = experienceData || {};

  return (
    <section id="experience" className="experience section">
      <div className="experience__container container">
        <div className="section-header">
          <h2 className="section-title">EXPERIENCE &amp; EDUCATION</h2>
          <p className="section-subtitle">
            A schematic overview of professional engagements, academic foundation, and certifications.
          </p>
        </div>

        <div className="experience__grid">
          {/* Work Experience Column */}
          <div className="experience__column">
            <div className="experience__column-header">
              <span className="experience__column-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                </svg>
              </span>
              <h3 className="experience__column-title">WORK EXPERIENCE</h3>
            </div>

            <div className="experience__timeline">
              <div className="experience__timeline-wire" aria-hidden="true"></div>
              {experience.map((exp, index) => (
                <div
                  key={`${exp.title}-${exp.organization}-${exp.period}-${index}`}
                  className="experience__item card"
                >
                  <div className="experience__timeline-node" aria-hidden="true"></div>
                  <div className="experience__item-header">
                    <div>
                      <h4 className="experience__title">{exp.title}</h4>
                      <p className="experience__org">
                        {exp.organization}
                        {exp.location && (
                          <span className="experience__location"> • {exp.location}</span>
                        )}
                      </p>
                    </div>
                    <span className="experience__period">{exp.period}</span>
                  </div>
                  <p className="experience__desc">{exp.description}</p>
                  {Array.isArray(exp.skills) && exp.skills.length > 0 && (
                    <div className="experience__skills">
                      {exp.skills.map((skill) => (
                        <span key={skill} className="tag">{skill}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Education Column */}
          <div className="experience__column">
            <div className="experience__column-header">
              <span className="experience__column-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                  <path d="M6 12v5c3 3 9 3 12 0v-5"/>
                </svg>
              </span>
              <h3 className="experience__column-title">EDUCATION HISTORY</h3>
            </div>

            <div className="experience__timeline">
              <div className="experience__timeline-wire" aria-hidden="true"></div>
              {education.map((edu, index) => (
                <div
                  key={`${edu.degree}-${edu.institution}-${edu.period}-${index}`}
                  className="experience__item card"
                >
                  <div className="experience__timeline-node" aria-hidden="true"></div>
                  <div className="experience__item-header">
                    <div>
                      <h4 className="experience__title">{edu.degree}</h4>
                      <p className="experience__org">{edu.institution}</p>
                    </div>
                    <span className="experience__period">{edu.period}</span>
                  </div>
                  {edu.grade && (
                    <div className="experience__grade-wrapper">
                      {String(edu.grade).includes('CGPA') ? (
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="experience__grade-icon">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                        </svg>
                      ) : (
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="experience__grade-icon">
                          <line x1="19" y1="5" x2="5" y2="19"/>
                          <circle cx="6.5" cy="6.5" r="2.5"/>
                          <circle cx="17.5" cy="17.5" r="2.5"/>
                        </svg>
                      )}
                      <span className="experience__grade">{edu.grade}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Certifications & Workshops */}
        {Array.isArray(certifications) && certifications.length > 0 && (
          <div className="experience__certs">
            <div className="experience__column-header">
              <span className="experience__column-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="8" r="6"/>
                  <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>
                </svg>
              </span>
              <h3 className="experience__column-title">CERTIFICATIONS &amp; WORKSHOPS</h3>
            </div>
            <div className="experience__certs-grid">
              {certifications.map((cert) => {
                const metaParts = [cert.issuer, cert.date].filter(Boolean);
                return (
                  <div key={cert.title} className="experience__cert-item card">
                    <div className="experience__cert-body">
                      <span className="experience__cert-title">{cert.title}</span>
                      {metaParts.length > 0 && (
                        <span className="experience__cert-detail">
                          {metaParts.join(' • ')}
                        </span>
                      )}
                      {cert.credentialId && (
                        <span className="experience__cert-id">
                          ID: {cert.credentialId}
                        </span>
                      )}
                    </div>
                    {cert.url && (
                      <a
                        href={cert.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="experience__cert-link"
                        aria-label={`Verify ${cert.title} credential`}
                      >
                        Credential
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="7" y1="17" x2="17" y2="7"/>
                          <polyline points="7,7 17,7 17,17"/>
                        </svg>
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Experience;
