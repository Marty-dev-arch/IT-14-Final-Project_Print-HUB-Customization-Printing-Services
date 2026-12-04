import { CheckCircle2, ClipboardList, Printer } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import type { Inquiry } from '../../types/domain';

interface ConfirmationLocationState {
  inquiry?: Inquiry;
}

export function InquiryConfirmationPage() {
  const { t } = useLanguage();
  const { services } = useAppStore();
  const location = useLocation();
  const state = location.state as ConfirmationLocationState | null;
  const inquiry = state?.inquiry;
  const serviceName = inquiry
    ? services.find((service) => service.id === inquiry.serviceId)?.serviceName ?? inquiry.serviceId
    : null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12 sm:px-6">
      <section className="w-full rounded-2xl border border-[#DCE8ED] bg-white p-6 text-center shadow-[0_12px_36px_rgba(21,33,39,0.08)] sm:p-9">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#18845B]" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#151515]">
          {inquiry ? t('Request submitted') : t('Request confirmation')}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#667982]">
          {inquiry
            ? t('Your request has been sent to the shop. We’ll review the details and contact you to confirm the price and fulfillment.')
            : t('This page is shown after a request is submitted. Open your requests to check an existing submission.')}
        </p>

        {inquiry && (
          <dl className="mx-auto mt-6 grid max-w-lg gap-3 rounded-xl border border-[#DCE8ED] bg-[#F5FAFC] p-4 text-left sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#667982]">{t('Reference')}</dt>
              <dd className="mt-1 font-semibold text-[#151515]">{inquiry.referenceCode}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#667982]">{t('Service')}</dt>
              <dd className="mt-1 font-semibold text-[#151515]">{t(serviceName ?? '')}</dd>
            </div>
          </dl>
        )}

        <p className="mt-5 text-xs leading-5 text-[#667982]">
          {t('Submitting a request does not charge you. The shop will confirm the final price and pickup or delivery details.')}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/requests" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0799bf] px-4 text-sm font-semibold text-white hover:bg-[#087fa1]">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            {t('View my requests')}
          </Link>
          <Link to="/services" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DCE8ED] px-4 text-sm font-semibold text-[#315563] hover:bg-[#F5FAFC]">
            <Printer className="h-4 w-4" aria-hidden="true" />
            {t('Browse services')}
          </Link>
        </div>
      </section>
    </main>
  );
}
