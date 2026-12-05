import { Navigate, Route, Routes } from 'react-router-dom';
import { PublicLayout } from './components/PublicLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { AboutPage } from './pages/public/AboutPage';
import { BlogPage } from './pages/public/BlogPage';
import { ContactPage } from './pages/public/ContactPage';
import { InquiryConfirmationPage } from './pages/public/InquiryConfirmationPage';
import { CustomerLoginPage } from './pages/public/CustomerLoginPage';
import { HomePage } from './pages/public/HomePage';
import { MyRequestsPage } from './pages/public/MyRequestsPage';
import { ProfileSettingsPage } from './pages/public/ProfileSettingsPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ServiceRequestPage } from './pages/public/ServiceRequestPage';
import { FaqPage, HowItWorksPage, PrivacyPage, TermsPage } from './pages/public/LegalAndInfoPages';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:serviceSlug" element={<ServiceRequestPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/inquiry" element={<ContactPage />} />
        <Route path="/inquiry/confirmation" element={<InquiryConfirmationPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/request" element={<ServiceRequestPage />} />
        <Route path="/requests" element={<MyRequestsPage />} />
        <Route path="/settings" element={<ProfileSettingsPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
      </Route>

      <Route path="/login" element={<CustomerLoginPage />} />
      <Route path="/admin/*" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
