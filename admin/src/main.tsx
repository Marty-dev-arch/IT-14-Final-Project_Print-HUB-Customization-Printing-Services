import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { loadServiceNames } from './lib/api';
import { AppErrorBoundary } from '../../src/components/AppErrorBoundary';
import './index.css';

const CHUNK_RELOAD_KEY = 'rjhub_admin_lazy_chunk_reload_at_v1';

window.addEventListener('vite:preloadError', (event) => {
  try {
    const lastAttemptAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
    if (Number.isFinite(lastAttemptAt) && Date.now() - lastAttemptAt < 15_000) return;
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  } catch {
    // The route error boundary below shows a recovery action if storage is unavailable.
  }
});

function startAdmin() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <AppErrorBoundary fullScreen>
          <App />
        </AppErrorBoundary>
      </BrowserRouter>
    </StrictMode>,
  );
  void loadServiceNames();
}

startAdmin();
