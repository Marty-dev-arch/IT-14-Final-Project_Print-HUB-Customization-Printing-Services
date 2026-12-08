import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ClipboardList, Clock3, Eye, FileText, RotateCcw, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/StatusBadge';
import { VerifiedServiceReviewForm } from '../../components/VerifiedServiceReviewForm';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { apiUrl, fetchWithTimeout } from '../../lib/api';
import type { Inquiry, ServiceReview } from '../../types/domain';

type ReviewOrderEligibility = {
  inquiryId: string;
  serviceId: string;
  referenceCode: string;
  reviewSubmitted: boolean;
  reviewSubmittedAt: string | null;
  review?: ServiceReview;
};

type RequestStatusFilter = 'All' | 'Pending' | 'Processing' | 'Complete' | 'Cancelled';

const REQUEST_STATUS_FILTERS: RequestStatusFilter[] = ['All', 'Pending', 'Processing', 'Complete', 'Cancelled'];

function belongsToEmail(inquiry: Inquiry, email: string) {
  return inquiry.customerContactSnapshot
    .split('·')
    .some((part) => part.trim().toLowerCase() === email);
}

function formatDate(value: string, language: 'en' | 'tl') {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function MyRequestsPage() {
  const { t } = useLanguage();
  const { inquiries, services, customerSession, customerRequestSyncStatus, openSignInPrompt } = useAppStore();
  const [reviewEligibility, setReviewEligibility] = useState<Record<string, ReviewOrderEligibility>>({});
  const [reviewEligibilityError, setReviewEligibilityError] = useState('');
  const [reviewEligibilityReload, setReviewEligibilityReload] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState<RequestStatusFilter>('All');
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const mobileStatusMenuRef = useRef<HTMLDivElement>(null);
  const mobileStatusTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileStatusOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const email = customerSession?.email.trim().toLowerCase() ?? '';
  const completedOrderIds = useMemo(() => inquiries
    .filter((inquiry) => inquiry.status === 'Completed')
    .map((inquiry) => inquiry.id)
    .sort()
    .join('|'), [inquiries]);

  useEffect(() => {
    if (!customerSession) {
      setReviewEligibility({});
      setReviewEligibilityError('');
      return;
    }
    const controller = new AbortController();
    setReviewEligibility({});
    setReviewEligibilityError('');
    fetchWithTimeout(apiUrl('/api/service-reviews/mine'), { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as { eligibleOrders?: ReviewOrderEligibility[]; error?: string };
        if (!response.ok) throw new Error(payload.error || 'Review options could not be loaded.');
        const eligibleOrders = Array.isArray(payload.eligibleOrders) ? payload.eligibleOrders : [];
        setReviewEligibility(Object.fromEntries(eligibleOrders.map((order) => [order.inquiryId, order])));
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setReviewEligibilityError(error instanceof Error ? error.message : 'Review options could not be loaded.');
      });
    return () => controller.abort();
  }, [customerSession?.email, completedOrderIds, reviewEligibilityReload]);
  const myRequests = useMemo(() => {
    if (!email) return [];
    return inquiries
      .filter((inquiry) =>
        inquiry.serviceId !== 'General Inquiry' &&
        !inquiry.isSample &&
        !inquiry.isCustomerArchived &&
        belongsToEmail(inquiry, email),
      )
      .sort((first, second) => new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime());
  }, [email, inquiries]);

  const requestCounts: Record<RequestStatusFilter, number> = {
    All: myRequests.length,
    Pending: myRequests.filter((inquiry) => inquiry.status === 'Pending').length,
    Processing: myRequests.filter((inquiry) => inquiry.status === 'Answered').length,
    Complete: myRequests.filter((inquiry) => inquiry.status === 'Completed').length,
    Cancelled: myRequests.filter((inquiry) => inquiry.status === 'Cancelled').length,
  };
  const visibleRequests = selectedStatus === 'All'
    ? myRequests
    : myRequests.filter((inquiry) => {
      if (selectedStatus === 'Processing') return inquiry.status === 'Answered';
      if (selectedStatus === 'Complete') return inquiry.status === 'Completed';
      return inquiry.status === selectedStatus;
    });
  const selectedStatusIndex = REQUEST_STATUS_FILTERS.indexOf(selectedStatus);

  useEffect(() => {
    if (!isStatusMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !mobileStatusMenuRef.current?.contains(event.target)) {
        setIsStatusMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsStatusMenuOpen(false);
        mobileStatusTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isStatusMenuOpen]);

  return (
    <main className="mx-auto w-full max-w-[75rem] flex-1 px-4 py-12 sm:px-6 sm:py-16">
      <header className="mb-9 max-w-2xl">
        <h1 className="text-4xl font-bold tracking-[-0.045em] text-[#17242b] sm:text-5xl">{t('Your requests')}</h1>
        <p className="mt-4 text-base leading-7 text-[#687b84]">
          {t('Check the status of your print and customization requests.')}
        </p>
      </header>

      {!customerSession ? (
        <section className="rounded-3xl border border-[#dce7eb] bg-white/85 p-7 shadow-[0_18px_48px_rgba(24,55,69,0.08)] sm:p-10">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e7f7fc] text-[#1387a8]">
            <ClipboardList size={23} aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-2xl font-bold tracking-tight text-[#17242b]">{t('Sign in to see your requests')}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#687b84]">
            {t('Your request history is private to your account. Sign in with the same account you used to submit your order request.')}
          </p>
          <button
            type="button"
            onClick={openSignInPrompt}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#151a1d] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#303b40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0]"
          >
            {t('Sign in to continue')} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </section>
      ) : (
        <>
          <p
            role="status"
            aria-live="polite"
            className={`mb-5 rounded-xl border px-4 py-3 text-sm ${customerRequestSyncStatus === 'offline' ? 'border-[#F2C5B9] bg-[#FFF0EA] text-[#A63A27]' : customerRequestSyncStatus === 'loading' ? 'border-[#DCE7EB] bg-white/80 text-[#687b84]' : 'border-[#c8e7d1] bg-[#f2fbf5] text-[#34734d]'}`}
          >
            {customerRequestSyncStatus === 'loading'
              ? t('Loading your saved requests…')
              : customerRequestSyncStatus === 'offline'
                ? t('Connection lost. Showing saved requests while we reconnect.')
                : t('Request updates are syncing automatically.')}
          </p>
          {reviewEligibilityError && <p role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2c5b9] bg-[#fff0ea] px-4 py-3 text-sm text-[#a63a27]">
            <span>{reviewEligibilityError}</span>
            <button type="button" onClick={() => setReviewEligibilityReload((value) => value + 1)} className="min-h-9 rounded-lg border border-[#e7b4a9] bg-white px-3 text-xs font-semibold">Try again</button>
          </p>}
          <section aria-label={t('Filter requests by status')}>
            <div className="relative z-20 sm:hidden" ref={mobileStatusMenuRef}>
              <span id="request-status-filter-label" className="sr-only">{t('Filter requests by status')}</span>
              <button
                ref={mobileStatusTriggerRef}
                type="button"
                aria-labelledby="request-status-filter-label request-status-filter-value"
                aria-haspopup="listbox"
                aria-expanded={isStatusMenuOpen}
                aria-controls="request-status-filter-options"
                onClick={() => setIsStatusMenuOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setIsStatusMenuOpen(true);
                    requestAnimationFrame(() => mobileStatusOptionRefs.current[selectedStatusIndex]?.focus());
                  }
                }}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-[#dce7eb] bg-white/90 px-4 text-left text-sm font-semibold text-[#263942] shadow-sm outline-none transition hover:border-[#b9d7e0] focus-visible:border-[#8dd9eb] focus-visible:ring-2 focus-visible:ring-[#bdeaf5]"
              >
                <span id="request-status-filter-value">{t(selectedStatus)}</span>
                <span className="flex items-center gap-3">
                  <span className="min-w-7 rounded-full bg-[#f0f6f8] px-2 py-0.5 text-center text-xs tabular-nums text-[#71838b]">{requestCounts[selectedStatus]}</span>
                  <ChevronDown size={17} aria-hidden="true" className={`text-[#617781] transition-transform ${isStatusMenuOpen ? 'rotate-180' : ''}`} />
                </span>
              </button>
              {isStatusMenuOpen && <div
                id="request-status-filter-options"
                role="listbox"
                aria-labelledby="request-status-filter-label"
                className="absolute left-0 right-0 top-[calc(100%+8px)] max-h-64 w-full overflow-y-auto rounded-xl border border-[#dce7eb] bg-white p-1.5 shadow-[0_14px_36px_rgba(24,55,69,0.16)]"
              >
                {REQUEST_STATUS_FILTERS.map((status, index) => {
                  const isSelected = selectedStatus === status;
                  return <button
                    key={status}
                    ref={(element) => { mobileStatusOptionRefs.current[index] = element; }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedStatus(status);
                      setIsStatusMenuOpen(false);
                      mobileStatusTriggerRef.current?.focus();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        const direction = event.key === 'ArrowDown' ? 1 : -1;
                        const nextIndex = (index + direction + REQUEST_STATUS_FILTERS.length) % REQUEST_STATUS_FILTERS.length;
                        mobileStatusOptionRefs.current[nextIndex]?.focus();
                      } else if (event.key === 'Home' || event.key === 'End') {
                        event.preventDefault();
                        const targetIndex = event.key === 'Home' ? 0 : REQUEST_STATUS_FILTERS.length - 1;
                        mobileStatusOptionRefs.current[targetIndex]?.focus();
                      }
                    }}
                    className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#159ac0] ${isSelected ? 'bg-[#e7f7fc] text-[#116d86]' : 'text-[#536b75] hover:bg-[#f4f9fa]'}`}
                  >
                    <span>{t(status)}</span>
                    <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs tabular-nums ${isSelected ? 'bg-white/80 text-[#167d99]' : 'bg-[#f0f6f8] text-[#71838b]'}`}>{requestCounts[status]}</span>
                  </button>;
                })}
              </div>}
            </div>
            <div className="hidden grid-cols-2 gap-2 sm:grid sm:grid-cols-3 lg:grid-cols-5">
              {REQUEST_STATUS_FILTERS.map((status) => {
                const isSelected = selectedStatus === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedStatus(status)}
                    className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0] ${isSelected ? 'border-[#8dd9eb] bg-[#e7f7fc] text-[#116d86]' : 'border-[#dce7eb] bg-white/85 text-[#536b75] hover:border-[#b9d7e0] hover:bg-white'}`}
                  >
                    <span>{t(status)}</span>
                    <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs tabular-nums ${isSelected ? 'bg-white/80 text-[#167d99]' : 'bg-[#f0f6f8] text-[#71838b]'}`}>{requestCounts[status]}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-7" aria-labelledby="filtered-requests-title" aria-live="polite">
            <div className="mb-4 flex items-center gap-2">
              <Clock3 size={18} className="text-[#1683a2]" aria-hidden="true" />
              <h2 id="filtered-requests-title" className="text-xl font-bold text-[#17242b]">{t(selectedStatus === 'All' ? 'All requests' : selectedStatus)}</h2>
              <span className="rounded-full bg-[#e7f7fc] px-2.5 py-1 text-xs font-semibold text-[#167d99]">{visibleRequests.length}</span>
            </div>
            {visibleRequests.length ? (
              <div className="grid gap-4">
                {visibleRequests.map((inquiry) => (
                  <RequestCard
                    key={inquiry.id}
                    inquiry={inquiry}
                    serviceName={services.find((service) => service.id === inquiry.serviceId)?.serviceName}
                    reviewEligibility={reviewEligibility[inquiry.id]}
                    onReviewSubmitted={(review) => setReviewEligibility((current) => {
                      const eligible = current[inquiry.id];
                      if (!eligible) return current;
                      return { ...current, [inquiry.id]: { ...eligible, reviewSubmitted: true, reviewSubmittedAt: review.createdAt, review } };
                    })}
                  />
                ))}
              </div>
            ) : customerRequestSyncStatus === 'loading' && myRequests.length === 0 ? (
              <p role="status" className="rounded-2xl border border-dashed border-[#cddce2] bg-white/70 px-6 py-9 text-center text-sm text-[#71838b]">{t('Loading your requests…')}</p>
            ) : customerRequestSyncStatus === 'offline' && myRequests.length === 0 ? (
              <p role="status" className="rounded-2xl border border-dashed border-[#cddce2] bg-white/70 px-6 py-9 text-center text-sm text-[#71838b]">{t('Your requests are temporarily unavailable. We’ll retry automatically.')}</p>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#cddce2] bg-white/70 px-6 py-9 text-center">
                <p className="font-semibold text-[#263942]">{t(selectedStatus === 'All' ? 'No requests yet' : 'No requests match this status.')}</p>
                <p className="mt-1 text-sm text-[#71838b]">{t('New order requests you submit will appear here.')}</p>
                <Link to="/services" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#137e9c] hover:text-[#095c73]">
                  {t('Browse services')} <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function RequestCard({
  inquiry,
  serviceName,
  reviewEligibility,
  onReviewSubmitted,
}: {
  inquiry: Inquiry;
  serviceName?: string;
  reviewEligibility?: ReviewOrderEligibility;
  onReviewSubmitted?: (review: ServiceReview) => void;
}) {
  const { language, t } = useLanguage();
  const [showReviewForm, setShowReviewForm] = useState(false);
  const latestAdminUpdate = [...inquiry.responses].reverse().find((response) => response.senderRole === 'admin');
  const wasUpdated = new Date(inquiry.updatedAt).getTime() > new Date(inquiry.submittedAt).getTime();
  return (
    <article className="rounded-2xl border border-[#dce7eb] bg-white/90 p-5 shadow-[0_10px_28px_rgba(24,55,69,0.06)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f0f8fa] text-[#27829a]">
            <FileText size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold text-[#17242b]">{t(serviceName ?? inquiry.serviceId)}</h3>
            <p className="mt-1 text-sm text-[#6c7d85]">{inquiry.orderItem || inquiry.message}</p>
          </div>
        </div>
        <StatusBadge status={inquiry.status} />
      </div>
      {latestAdminUpdate && (
        <div aria-live="polite" aria-atomic="true" className="mt-4 rounded-xl border border-[#dcecf1] bg-[#f5fafc] px-4 py-3">
          <p className="text-xs font-semibold text-[#167d99]">
            {t('Latest update from the shop')} · {new Date(latestAdminUpdate.respondedAt).toLocaleString(language === 'tl' ? 'fil-PH' : 'en-PH', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#3e535d]">
            {latestAdminUpdate.responseText || (latestAdminUpdate.imageDataUrl ? t('The shop shared an image update.') : '')}
          </p>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#edf1f3] pt-4 text-xs text-[#70818a]">
        <span>{t('Request')} <strong className="font-semibold text-[#3e535d]">{inquiry.referenceCode}</strong></span>
        <span>{t('Submitted')} <strong className="font-semibold text-[#3e535d]">{formatDate(inquiry.submittedAt, language)}</strong></span>
        {wasUpdated && <span>{t('Updated')} <strong className="font-semibold text-[#3e535d]">{formatDate(inquiry.updatedAt, language)}</strong></span>}
        {inquiry.quantity !== undefined && <span>{t('Quantity')} <strong className="font-semibold text-[#3e535d]">{inquiry.quantity}</strong></span>}
      </div>
      {(reviewEligibility || inquiry.status === 'Completed') && <div className="mt-4 border-t border-[#edf1f3] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {reviewEligibility ? (
            reviewEligibility.reviewSubmitted ? (
              <div className="flex flex-wrap items-center gap-2">
                <p role="status" className="inline-flex items-center gap-2 rounded-xl bg-[#f2fbf5] px-3 py-2 text-xs font-semibold text-[#34734d]">
                  <Star size={15} className="fill-[#f5b82e] text-[#e5a91e]" aria-hidden="true" /> {t('Review submitted')}{reviewEligibility.reviewSubmittedAt ? ` · ${formatDate(reviewEligibility.reviewSubmittedAt, language)}` : ''}
                </p>
                <button type="button" onClick={() => setShowReviewForm((open) => !open)} disabled={!reviewEligibility.review} aria-expanded={showReviewForm} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#c9e4ec] bg-[#f0fbfd] px-4 text-xs font-semibold text-[#137e9c] transition-colors hover:bg-[#e4f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0] disabled:cursor-not-allowed disabled:opacity-50">
                  <Eye size={15} aria-hidden="true" /> {t(showReviewForm ? 'Close review' : 'View Review')}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setShowReviewForm((open) => !open)} aria-expanded={showReviewForm} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#c9e4ec] bg-[#f0fbfd] px-4 text-xs font-semibold text-[#137e9c] transition-colors hover:bg-[#e4f8fc]">
                <Star size={15} aria-hidden="true" /> {t(showReviewForm ? 'Close review' : 'Leave a review')}
              </button>
            )
          ) : <span />}
          {inquiry.status === 'Completed' && <Link
            to="/request"
            state={{
              serviceId: inquiry.serviceId,
              draft: {
                text: '',
                quantity: inquiry.quantity ?? 1,
                serviceNames: [serviceName ?? inquiry.serviceId],
              },
            }}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#c9e4ec] bg-[#f0fbfd] px-4 text-xs font-semibold text-[#137e9c] transition-colors hover:bg-[#e4f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0]"
          >
            <RotateCcw size={15} aria-hidden="true" /> {t('Request Again')}
          </Link>}
        </div>
        {reviewEligibility && showReviewForm && <VerifiedServiceReviewForm
          inquiryId={inquiry.id}
          serviceName={t(serviceName ?? inquiry.serviceId)}
          existingReview={reviewEligibility.reviewSubmitted ? reviewEligibility.review : undefined}
          onCancel={() => setShowReviewForm(false)}
          onSubmitted={(review) => {
            onReviewSubmitted?.(review);
            setShowReviewForm(false);
          }}
        />}
      </div>}
    </article>
  );
}
