import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from './components/PublicLayout';
import { AppErrorBoundary } from './components/AppErrorBoundary';

const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })));
const AboutPage = lazy(() => import('./pages/public/AboutPage').then((module) => ({ default: module.AboutPage })));
const BlogPage = lazy(() => import('./pages/public/BlogPage').then((module) => ({ default: module.BlogPage })));
const ContactPage = lazy(() => import('./pages/public/ContactPage').then((module) => ({ default: module.ContactPage })));
const InquiryConfirmationPage = lazy(() => import('./pages/public/InquiryConfirmationPage').then((module) => ({ default: module.InquiryConfirmationPage })));
const CustomerLoginPage = lazy(() => import('./pages/public/CustomerLoginPage').then((module) => ({ default: module.CustomerLoginPage })));
const HomePage = lazy(() => import('./pages/public/HomePage').then((module) => ({ default: module.HomePage })));
const MyRequestsPage = lazy(() => import('./pages/public/MyRequestsPage').then((module) => ({ default: module.MyRequestsPage })));
const ProfileSettingsPage = lazy(() => import('./pages/public/ProfileSettingsPage').then((module) => ({ default: module.ProfileSettingsPage })));
const ServicesPage = lazy(() => import('./pages/public/ServicesPage').then((module) => ({ default: module.ServicesPage })));
const ServiceRequestPage = lazy(() => import('./pages/public/ServiceRequestPage').then((module) => ({ default: module.ServiceRequestPage })));
const FaqPage = lazy(() => import('./pages/public/LegalAndInfoPages').then((module) => ({ default: module.FaqPage })));
const HowItWorksPage = lazy(() => import('./pages/public/LegalAndInfoPages').then((module) => ({ default: module.HowItWorksPage })));
const PrivacyPage = lazy(() => import('./pages/public/LegalAndInfoPages').then((module) => ({ default: module.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/public/LegalAndInfoPages').then((module) => ({ default: module.TermsPage })));

function RouteLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 15_000);
    return () => window.clearTimeout(timer);
  }, []);
  if (slow) {
    return (
      <div role="alert" className="mx-auto my-10 flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-[#F2C5B9] bg-white px-5 py-6 text-center text-sm text-[#536F79] shadow-sm">
        <p> This page is taking longer than expected to load. Check your connection and try again.</p>
        <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0787a8] px-4 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0787a8]">Retry page load</button>
      </div>
    );
  }
  return <div className="min-h-24 px-6 py-10 text-center text-sm text-[var(--ink-muted)]" role="status" aria-live="polite">Loading page…</div>;
}

function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  return <AppErrorBoundary key={location.pathname}>{children}</AppErrorBoundary>;
}

function loadRoute(element: ReactNode) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteLoading />}>{element}</Suspense>
    </RouteErrorBoundary>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={loadRoute(<HomePage />)} />
        <Route path="/about" element={loadRoute(<AboutPage />)} />
        <Route path="/services" element={loadRoute(<ServicesPage />)} />
        <Route path="/services/:serviceSlug" element={loadRoute(<ServiceRequestPage />)} />
        <Route path="/blog" element={loadRoute(<BlogPage />)} />
        <Route path="/inquiry" element={loadRoute(<ContactPage />)} />
        <Route path="/inquiry/confirmation" element={loadRoute(<InquiryConfirmationPage />)} />
        <Route path="/contact" element={loadRoute(<ContactPage />)} />
        <Route path="/request" element={loadRoute(<ServiceRequestPage />)} />
        <Route path="/requests" element={loadRoute(<MyRequestsPage />)} />
        <Route path="/settings" element={loadRoute(<ProfileSettingsPage />)} />
        <Route path="/terms" element={loadRoute(<TermsPage />)} />
        <Route path="/privacy" element={loadRoute(<PrivacyPage />)} />
        <Route path="/faq" element={loadRoute(<FaqPage />)} />
        <Route path="/how-it-works" element={loadRoute(<HowItWorksPage />)} />
      </Route>

      <Route path="/login" element={loadRoute(<CustomerLoginPage />)} />
      <Route path="/admin/*" element={<Navigate to="/" replace />} />
      <Route path="*" element={loadRoute(<NotFoundPage />)} />
    </Routes>
  );
}
