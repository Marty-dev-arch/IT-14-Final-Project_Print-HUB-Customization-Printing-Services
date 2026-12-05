import { useEffect, useState } from 'react';
import { BadgeCheck, Star } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiUrl } from '../lib/api';
import type { ServiceReview } from '../types/domain';

type ServiceReviewResponse = {
  averageRating: number | null;
  reviewCount: number;
  reviews: ServiceReview[];
};

function formatReviewDate(value: string, language: 'en' | 'tl'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return language === 'tl' ? 'Hindi available ang petsa' : 'Date unavailable';
  return date.toLocaleDateString(language === 'tl' ? 'fil-PH' : 'en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ServiceReviewsSection({ serviceId }: { serviceId: string }) {
  const { language, t } = useLanguage();
  const [result, setResult] = useState<ServiceReviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(apiUrl(`/api/service-reviews?serviceId=${encodeURIComponent(serviceId)}`), { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as Partial<ServiceReviewResponse> & { error?: string };
        if (!response.ok) throw new Error(payload.error || 'Reviews are temporarily unavailable.');
        setResult({
          averageRating: typeof payload.averageRating === 'number' ? payload.averageRating : null,
          reviewCount: Number(payload.reviewCount ?? 0),
          reviews: Array.isArray(payload.reviews) ? payload.reviews : [],
        });
      })
      .catch((fetchError) => {
        if (fetchError instanceof DOMException && fetchError.name === 'AbortError') return;
        setError(fetchError instanceof Error ? fetchError.message : 'Reviews are temporarily unavailable.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [serviceId, reloadKey]);

  return (
    <section aria-labelledby={`service-reviews-title-${serviceId}`} className="mt-8 border-t border-[#eeeeee] pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#788991]">{t('Customer feedback')}</p>
          <h2 id={`service-reviews-title-${serviceId}`} className="mt-1 text-xl font-semibold text-[#222222]">{t('Service reviews')}</h2>
        </div>
        {!loading && !error && result && <div className="flex items-center gap-2" aria-label={`${result.averageRating?.toFixed(1) ?? t('No')} ${t('out of 5 stars')}, ${result.reviewCount} ${t(result.reviewCount === 1 ? 'review' : 'reviews')}`}>
          {result.averageRating !== null ? <>
            <span className="text-2xl font-bold text-[#222222]">{result.averageRating.toFixed(1)}</span>
            <span className="flex items-center gap-0.5 text-[#e5a91e]" aria-hidden="true">{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={15} className={star <= Math.round(result.averageRating!) ? 'fill-[#f5b82e] text-[#e5a91e]' : 'text-[#d5dde1]'} />)}</span>
            <span className="text-xs text-[#687b84]">{result.reviewCount} {t(result.reviewCount === 1 ? 'review' : 'reviews')}</span>
          </> : <span className="text-xs text-[#687b84]">{t('No reviews yet')}</span>}
        </div>}
      </div>

      {loading ? (
        <p role="status" className="mt-4 rounded-xl bg-[#f5fafc] px-4 py-4 text-sm text-[#687b84]">{t('Loading service reviews…')}</p>
      ) : error ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2c5b9] bg-[#fff0ea] px-4 py-3 text-sm text-[#a63a27]" role="alert">
          <span>{error}</span><button type="button" onClick={() => setReloadKey((value) => value + 1)} className="min-h-9 rounded-lg border border-[#e7b4a9] bg-white px-3 text-xs font-semibold">{t('Try again')}</button>
        </div>
      ) : result?.reviews.length ? (
        <ul className="mt-4 grid gap-3">
          {result.reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-[#e6e6e6] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {review.authorAvatarUrl ? (
                    <img
                      src={review.authorAvatarUrl}
                      alt={review.authorName}
                      className="h-10 w-10 shrink-0 rounded-full border border-[#e6e6e6] object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e6e6e6] bg-[#f5fafc] text-xs font-semibold text-[#222222]">
                      {review.authorName.trim().slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <p className="font-semibold text-[#222222]">{review.authorName}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#1683a2]"><BadgeCheck size={14} aria-hidden="true" />{t('Verified customer')}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="flex items-center justify-end gap-0.5 text-[#e5a91e]" aria-label={`${review.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={15} className={star <= review.rating ? 'fill-[#f5b82e] text-[#e5a91e]' : 'text-[#d5dde1]'} aria-hidden="true" />)}</span>
                  <time dateTime={review.createdAt} className="mt-1 block text-[11px] text-[#819098]">{formatReviewDate(review.createdAt, language)}</time>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#425761]">{review.reviewText}</p>
              {review.photoUrls.length > 0 && <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {review.photoUrls.map((photoUrl, index) => <li key={`${review.id}-photo-${index}`}>
                  <a href={photoUrl} target="_blank" rel="noreferrer" aria-label={`${t('Open customer review photo')} ${index + 1}`} className="block overflow-hidden rounded-xl border border-[#dce7eb] bg-[#f5fafc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159ac0]">
                    <img src={photoUrl} alt={`${t('Photo shared by')} ${review.authorName}`} loading="lazy" className="aspect-square w-full object-cover transition-transform hover:scale-[1.03]" />
                  </a>
                </li>)}
              </ul>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-[#cddce2] bg-[#f8fbfc] px-4 py-5 text-sm text-[#687b84]">{t('No verified reviews yet. Customers can review this service after their order is completed.')}</p>
      )}
    </section>
  );
}
