import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
  return <div className="min-h-24 px-6 py-10 text-center text-sm text-[var(--ink-muted)]" role="status">Loading page…</div>;
}

function loadRoute(element: ReactNode) {
  return (
    <AppErrorBoundary>
      <Suspense fallback={<RouteLoading />}>{element}</Suspense>
    </AppErrorBoundary>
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
