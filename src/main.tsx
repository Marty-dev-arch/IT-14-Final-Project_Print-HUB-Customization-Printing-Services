import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './App';
import { AppStoreProvider } from './context/AppStoreContext';
import { LanguageProvider } from './context/LanguageContext';
import { loadServiceOverrides } from './data/services';
import './styles/index.css';

async function startApp() {
  await loadServiceOverrides();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <LanguageProvider>
          <AppStoreProvider>
            <AppRoutes />
          </AppStoreProvider>
        </LanguageProvider>
      </BrowserRouter>
    </StrictMode>,
  );
}

void startApp();
