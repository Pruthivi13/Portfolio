import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';

const rootEl = document.getElementById('root');
const tree = (
  <StrictMode>
    <App />
  </StrictMode>
);

if (rootEl && rootEl.hasChildNodes()) {
  hydrateRoot(rootEl, tree);
} else if (rootEl) {
  createRoot(rootEl).render(tree);
}
