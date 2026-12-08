import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './App';
import { AppStoreProvider } from './context/AppStoreContext';
import { LanguageProvider } from './context/LanguageContext';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './styles/index.css';

const CHUNK_RELOAD_KEY = 'rjhub_lazy_chunk_reload_at_v1';

window.addEventListener('vite:preloadError', (event) => {
  try {
    const lastAttemptAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
    if (Number.isFinite(lastAttemptAt) && Date.now() - lastAttemptAt < 15_000) return;
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  } catch {
    // The route error boundary below will show a recovery action if storage is unavailable.
  }
});

function startApp() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <AppErrorBoundary fullScreen>
          <LanguageProvider>
            <AppStoreProvider>
              <AppRoutes />
            </AppStoreProvider>
          </LanguageProvider>
        </AppErrorBoundary>
      </BrowserRouter>
    </StrictMode>,
  );
}

startApp();
