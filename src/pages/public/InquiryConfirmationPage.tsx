import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ClipboardList, Printer, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import type { Inquiry } from '../../types/domain';

interface ConfirmationLocationState {
  inquiry?: Inquiry;
}

interface InquiryConfirmationDialogProps {
  inquiry: Inquiry;
  onClose: () => void;
}

export function InquiryConfirmationDialog({ inquiry, onClose }: InquiryConfirmationDialogProps) {
  const { t } = useLanguage();
  const { services } = useAppStore();
  const serviceName = services.find((service) => service.id === inquiry.serviceId)?.serviceName ?? inquiry.serviceId;

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-submitted-title"
        className="relative max-h-[min(90dvh,42rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE8ED] bg-white p-6 text-center shadow-2xl sm:p-9"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('Close')}
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-[#667982] transition-colors hover:bg-[#F5FAFC] hover:text-[#151515] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] sm:right-4 sm:top-4"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#18845B]" aria-hidden="true" />
        <h2 id="request-submitted-title" className="mt-4 text-2xl font-bold tracking-tight text-[#151515]">
          {t('Request submitted')}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#667982]">
          {t('Your request has been sent to the shop. We’ll review the details and contact you to confirm the price and fulfillment.')}
        </p>

        <dl className="mx-auto mt-6 grid max-w-lg gap-3 rounded-xl border border-[#DCE8ED] bg-[#F5FAFC] p-4 text-left sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#667982]">{t('Reference')}</dt>
            <dd className="mt-1 break-all font-semibold text-[#151515]">{inquiry.referenceCode}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#667982]">{t('Service')}</dt>
            <dd className="mt-1 break-words font-semibold text-[#151515]">{t(serviceName)}</dd>
          </div>
        </dl>

        <p className="mx-auto mt-5 max-w-lg text-xs leading-5 text-[#667982]">
          {t('Submitting a request does not charge you. The shop will confirm the final price and pickup or delivery details.')}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/requests" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0799bf] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#087fa1]">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            {t('View my requests')}
          </Link>
          <Link to="/services" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#DCE8ED] px-4 text-sm font-semibold text-[#315563] transition-colors hover:bg-[#F5FAFC]">
            <Printer className="h-4 w-4" aria-hidden="true" />
            {t('Browse services')}
          </Link>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export function InquiryConfirmationPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as ConfirmationLocationState | null;
  const inquiry = state?.inquiry;

  if (inquiry) {
    return <InquiryConfirmationDialog inquiry={inquiry} onClose={() => navigate('/services', { replace: true })} />;
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12 sm:px-6">
      <section className="w-full rounded-2xl border border-[#DCE8ED] bg-white p-6 text-center shadow-[0_12px_36px_rgba(21,33,39,0.08)] sm:p-9">
        <h1 className="text-2xl font-bold tracking-tight text-[#151515]">{t('Request confirmation')}</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#667982]">
          {t('This page is shown after a request is submitted. Open your requests to check an existing submission.')}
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
