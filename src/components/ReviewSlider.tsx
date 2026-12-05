import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, Quote, Star } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { useLanguage } from '../context/LanguageContext';
import { SERVICE_BY_ID } from '../data/services';
import { apiUrl } from '../lib/api';
import type { ServiceReview } from '../types/domain';
import { ScrollReveal } from './ScrollReveal';
import { StudioModal } from './StudioModal';

type PublicServiceReviewsPayload = { reviews?: ServiceReview[] };

function formatReviewDate(value: string, language: 'en' | 'tl'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return language === 'tl' ? 'Hindi available ang petsa' : 'Date unavailable';
  return date.toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getServiceName(serviceId: string): string {
  return SERVICE_BY_ID[serviceId]?.serviceName ?? serviceId;
}

export function ReviewSlider() {
  const { customerSession, openSignInPrompt } = useAppStore();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [reviews, setReviews] = useState<ServiceReview[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(apiUrl('/api/service-reviews?scope=all'), { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as PublicServiceReviewsPayload & { error?: string };
        if (!response.ok) throw new Error(payload.error || 'Reviews are temporarily unavailable.');
        setReviews(Array.isArray(payload.reviews) ? payload.reviews : []);
        setActiveIndex(0);
        setSelectedReviewId(null);
      })
      .catch((fetchError: unknown) => {
        if (fetchError instanceof DOMException && fetchError.name === 'AbortError') return;
        setError(fetchError instanceof Error ? fetchError.message : 'Reviews are temporarily unavailable.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const total = reviews.length;
  const selectedReview = reviews.find((review) => review.id === selectedReviewId) ?? null;

  function handlePrev() {
    if (!total) return;
    setSelectedReviewId(null);
    setHoveredId(null);
    setActiveIndex((previous) => (previous - 1 + total) % total);
  }

  function handleNext() {
    if (!total) return;
    setSelectedReviewId(null);
    setHoveredId(null);
    setActiveIndex((previous) => (previous + 1) % total);
  }

  function handleAddReview() {
    if (!customerSession) {
      openSignInPrompt();
      return;
    }
    if (cleanQuote.length < 8) {
      setFormError('Please write a short review message.');
      return;
    }

    const roleLabel = 'Verified Customer';
    let created: CustomerReview = {
      id: `rev-${Date.now()}`,
      author: cleanAuthor,
      initials: computeInitials(cleanAuthor),
      role: roleLabel,
      quote: cleanQuote,
      rating,
      avatarUrl: customerSession?.avatarDataUrl,
      createdAt: new Date().toISOString(),
    };

    if (!(typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom'))) {
      setSubmitting(true);
      try {
        const res = await fetch(apiUrl('/api/reviews'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            author: cleanAuthor,
            role: roleLabel,
            quote: cleanQuote,
            rating,
            avatarUrl: customerSession?.avatarDataUrl,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { review?: CustomerReview };
          if (data.review) created = data.review;
        }
      } catch {
        // Fallback to local state when offline
      } finally {
        setSubmitting(false);
      }
    }

    const nextReviews = [created, ...reviews];
    setReviews(nextReviews);
    try {
      window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(nextReviews));
    } catch {
      // Ignore storage quota errors in restricted contexts
    }

    setActiveIndex(0);
    setSelectedId(created.id);
    setAuthor(customerSession?.fullName ?? '');
    setQuote('');
    setRating(5);
    setFormError(null);
    setIsAdding(false);
  }

  const defaultLeadId = reviews[activeIndex]?.id ?? '';
  const highlightedId = hoveredId ?? selectedId ?? defaultLeadId;
  const selectedIndex = selectedId ? reviews.findIndex((item) => item.id === selectedId) : -1;
  const currentNumber = total > 0 ? Math.max(1, (selectedIndex >= 0 ? selectedIndex : activeIndex) + 1) : 0;
  const progressWidth = total > 0 ? `${(currentNumber / total) * 100}%` : '0%';

  return (
    <section className="bg-[var(--paper)] py-14 sm:py-16 lg:py-[4.375rem]">
      <ScrollReveal>
        <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row sm:items-end">
            <h2 className="heading-style-h2 max-w-lg text-center sm:text-left">
              {t('Customer reviews and success stories')}
            </h2>
            <button type="button" onClick={handleAddReview} className="btn-printula shrink-0">
              {t('Add a Review')}
            </button>
          </div>

          {loading ? (
            <div className="mt-10 grid gap-6 md:grid-cols-3" role="status">
              {[0, 1, 2].map((item) => <div key={item} className="min-h-[230px] animate-pulse rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)]" />)}
              <span className="sr-only">{t('Loading service reviews…')}</span>
            </div>
          ) : error ? (
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#F2C5B9] bg-[#FFF0EA] px-5 py-4 text-sm text-[#A63A27]" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="min-h-10 rounded-lg border border-[#E7B4A9] bg-white px-3 text-xs font-semibold">{t('Try again')}</button>
            </div>
          ) : total === 0 ? (
            <div className="mt-10 rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] px-6 py-12 text-center">
              <p className="text-base font-medium text-black">{t('No customer reviews yet.')}</p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">{t('Customers can leave a review after a completed order.')}</p>
            </div>
          ) : (
            <>
              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {reviews.slice(0, Math.min(3, total)).map((_, offset) => {
                  const itemIndex = (activeIndex + offset) % total;
                  const review = reviews[itemIndex];
                  if (!review) return null;
                  const isHighlighted = review.id === highlightedId;
                  const serviceName = getServiceName(review.serviceId);

                  return (
                    <button
                      key={review.id}
                      type="button"
                      data-active={isHighlighted ? 'true' : 'false'}
                      aria-haspopup="dialog"
                      aria-label={`${review.authorName}, ${review.rating} ${t('out of 5 stars')}, ${t(serviceName)}. ${review.reviewText}`}
                      onFocus={() => setHoveredId(review.id)}
                      onBlur={() => setHoveredId(null)}
                      onMouseEnter={() => setHoveredId(review.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => {
                        setActiveIndex(itemIndex);
                        setSelectedReviewId(review.id);
                      }}
                      className="printula-review-card group flex min-h-[270px] w-full flex-col justify-between p-5 text-left transition-shadow hover:shadow-[0_8px_24px_rgba(21,80,96,0.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0] sm:p-7"
                    >
                      <span className="block w-full">
                        <span className="mb-3 block truncate text-xs font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">{t(serviceName)}</span>
                        <span className="flex items-center gap-1" aria-label={`${review.rating} ${t('out of 5 stars')}`}>
                          {Array.from({ length: 5 }).map((__, starIndex) => <Star key={starIndex} className={`h-4 w-4 ${starIndex < review.rating ? 'printula-review-star' : 'fill-[#EFEFEF] text-[#EFEFEF]'}`} aria-hidden="true" />)}
                        </span>
                        <span className="mt-4 line-clamp-4 block text-sm leading-6 text-[var(--ink-muted)]">{review.reviewText}</span>
                        {review.photoUrls[0] && <span className="mt-4 block h-24 overflow-hidden rounded-xl bg-[var(--surface-soft)] sm:h-28"><img src={review.photoUrls[0]} alt="" loading="lazy" className="h-full w-full object-cover" /></span>}
                      </span>

                      <span className="mt-8 flex w-full items-end justify-between gap-3">
                        <span className="flex items-center gap-3">
                          {(() => {
                            const displayAvatar =
                              review.avatarUrl ||
                              (customerSession?.avatarDataUrl &&
                                review.author.trim().toLowerCase() ===
                                customerSession.fullName.trim().toLowerCase()
                                ? customerSession.avatarDataUrl
                                : undefined);
                            return displayAvatar ? (
                              <img
                                src={displayAvatar}
                                alt={review.author}
                                className="h-11 w-11 shrink-0 rounded-full border border-[var(--line)] object-cover"
                              />
                            ) : (
                              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface-soft)] text-xs font-semibold text-black">
                                {review.initials}
                              </span>
                            );
                          })()}
                          <span className="block">
                            <span className="heading-style-h6 block">{review.author}</span>
                            <span className="block text-[11px] text-[var(--ink-subtle)]">
                              {review.role === 'Google Signed-In Client'
                                ? 'Verified Customer'
                                : review.role}
                            </span>
                          </span>
                        </span>
                        <Quote className="printula-review-quote h-7 w-7 shrink-0" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {total > 1 && (
                <div className="mt-8 flex items-center justify-center gap-4">
                  <button type="button" onClick={handlePrev} aria-label={t('Previous review')} className="inline-flex h-11 w-16 items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] transition-colors duration-200 hover:border-[#BAE6FD] hover:bg-[#38BDF8] hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#159ac0]">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div className="flex items-center gap-2.5" aria-live="polite">
                    <span className="font-sans text-sm font-medium text-black tabular-nums">{String(currentNumber).padStart(2, '0')}</span>
                    <div className="h-[2px] w-16 overflow-hidden bg-[var(--line)]"><div className="h-full bg-[#CBA3FF] transition-all duration-300" style={{ width: progressWidth }} /></div>
                    <span className="font-sans text-sm font-medium text-[var(--ink-subtle)] tabular-nums">{String(total).padStart(2, '0')}</span>
                  </div>
                  <button type="button" onClick={handleNext} aria-label={t('Next review')} className="inline-flex h-11 w-16 items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] transition-colors duration-200 hover:border-[#BAE6FD] hover:bg-[#38BDF8] hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#159ac0]">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </ScrollReveal>

      <StudioModal open={Boolean(selectedReview)} onClose={() => setSelectedReviewId(null)} title={t('Review details')} variant="drawer" widthClass="max-w-[42rem]">
        {selectedReview && (
          <article className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">{t(getServiceName(selectedReview.serviceId))}</p>
                <h3 className="mt-1 text-xl font-semibold text-black">{selectedReview.authorName}</h3>
                {selectedReview.verifiedPurchase && <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#1683a2]"><BadgeCheck size={15} aria-hidden="true" />{t('Verified Customer')}</p>}
              </div>
              <div className="text-right">
                <span className="flex items-center justify-end gap-0.5" aria-label={`${selectedReview.rating} ${t('out of 5 stars')}`}>
                  {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} className={star <= selectedReview.rating ? 'fill-[#FFB731] text-[#FFB731]' : 'fill-[#EFEFEF] text-[#EFEFEF]'} aria-hidden="true" />)}
                </span>
                <time dateTime={selectedReview.createdAt} className="mt-1 block text-xs text-[var(--ink-subtle)]">{formatReviewDate(selectedReview.createdAt, language)}</time>
              </div>
            </div>
            <p className="whitespace-pre-wrap break-words rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-4 text-sm leading-6 text-[var(--ink-muted)]">{selectedReview.reviewText}</p>
            {selectedReview.photoUrls.length > 0 && (
              <div>
                <h4 className="mb-3 text-sm font-semibold text-black">{t('Customer photos')}</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selectedReview.photoUrls.map((photoUrl, index) => <a key={`${selectedReview.id}-photo-${index}`} href={photoUrl} target="_blank" rel="noreferrer" aria-label={`${t('Open customer review photo')} ${index + 1}`} className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0]"><img src={photoUrl} alt={`${t('Review photo')} ${index + 1}`} className="aspect-square h-full w-full object-cover" loading="lazy" /></a>)}
                </div>
              </div>
            )}
          </article>
        )}
      </StudioModal>
    </section>
  );
}
