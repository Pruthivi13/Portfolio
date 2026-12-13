import './styles/globals.css';
import LoadingScreen from './components/LoadingScreen';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Projects from './components/Projects';
import Skills from './components/Skills';
import Experience from './components/Experience';
import Footer from './components/Footer';

function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const isKnownHome = pathname === '/' || pathname === '/index.html';

  if (!isKnownHome) {
    return (
      <div className="app">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <Navbar />
        <main id="main-content" className="section">
          <div className="container">
            <div className="section-header">
              <p className="hero__subtitle">HTTP 404 · Unmapped Route</p>
              <h1 className="section-title">Route not found.</h1>
              <p className="section-subtitle">
                The requested address does not match a portfolio view. Return to the home index to explore shipped systems and experience.
              </p>
            </div>
            <a href="/" className="btn btn-filled">
              Return to Portfolio
            </a>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <LoadingScreen />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content">
        <Hero />
        <Projects />
        <Skills />
        <Experience />
      </main>
      <Footer />
    </div>
  );
}

export default App;
