import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { preloadFeatures } from 'motion/react';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Motion v15 fetches layout code on first use; fetch it up front so the first
// tab-indicator glide or list reorder isn't skipped.
void preloadFeatures();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary label="The app" allowReset>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
