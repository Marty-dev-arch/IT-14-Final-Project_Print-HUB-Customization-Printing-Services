import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Star, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { ServiceReview } from '../types/domain';
import { apiUrl, fetchWithTimeout } from '../lib/api';

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 450 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

type ReviewPhoto = { id: string; name: string; src: string; dataUrl?: string; existingUrl?: string };

function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error(`Could not read ${file.name}.`));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onabort = () => reject(new Error(`Reading ${file.name} was interrupted. Choose it again when you’re ready.`));
    reader.readAsDataURL(file);
  });
}

export function VerifiedServiceReviewForm({
  inquiryId,
  serviceName,
  existingReview,
  onCancel,
  onSubmitted,
}: {
  inquiryId: string;
  serviceName: string;
  existingReview?: ServiceReview;
  onCancel: () => void;
  onSubmitted: (review: ServiceReview) => void;
}) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rating, setRating] = useState(existingReview?.rating ?? 5);
  const [reviewText, setReviewText] = useState(existingReview?.reviewText ?? '');
  const [photos, setPhotos] = useState<ReviewPhoto[]>(() => (existingReview?.photoUrls ?? []).map((url, index) => ({
    id: `saved-${index}-${url}`,
    name: `Review photo ${index + 1}`,
    src: url,
    existingUrl: url,
  })));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handlePhotoSelect(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    setError('');
    if (photos.length + files.length > MAX_PHOTOS) {
      setError(t('Choose up to 3 photos.'));
      return;
    }
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setError(t('Photos must be JPG, PNG, or WebP files.'));
        return;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError(t('Each photo must be 450 KB or smaller. Choose a smaller image and try again.'));
        return;
      }
    }
    try {
      const nextPhotos = await Promise.all(files.map(async (file, index) => {
        const dataUrl = await readPhoto(file);
        return { id: `new-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`, name: file.name, src: dataUrl, dataUrl };
      }));
      setPhotos((current) => [...current, ...nextPhotos]);
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : t('A photo could not be read. Please try again.'));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const response = await fetchWithTimeout(apiUrl(existingReview ? `/api/service-reviews/${encodeURIComponent(existingReview.id)}` : '/api/service-reviews'), {
        method: existingReview ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryId,
          rating,
          reviewText,
          photoDataUrls: photos.flatMap((photo) => photo.dataUrl ? [photo.dataUrl] : []),
          ...(existingReview ? { photoUrls: photos.flatMap((photo) => photo.existingUrl ? [photo.existingUrl] : []) } : {}),
        }),
      });
      const payload = await response.json().catch(() => ({})) as { review?: ServiceReview; error?: string };
      if (!response.ok || !payload.review) {
        throw new Error(payload.error || t(existingReview ? 'Your review could not be saved. Please try again.' : 'Your review could not be submitted. Please try again.'));
      }
      onSubmitted(payload.review);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t(existingReview ? 'Your review could not be saved. Please try again.' : 'Your review could not be submitted. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 rounded-2xl border border-[#dce7eb] bg-[#f8fbfc] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-[#17242b]">{t(existingReview ? 'Edit your review' : 'Review order')} · {serviceName}</h4>
          <p className="mt-1 text-xs text-[#687b84]">{t('Your review is marked as a verified purchase.')}</p>
        </div>
        <button type="button" onClick={onCancel} disabled={submitting} aria-label="Close review form" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dce7eb] bg-white text-[#687b84] hover:bg-[#f0f8fa] disabled:opacity-50"><X size={17} aria-hidden="true" /></button>
      </div>

      <fieldset className="mt-4">
        <legend className="text-xs font-semibold text-[#3e535d]">{t('Your rating')}</legend>
        <div className="mt-1 flex items-center gap-1" role="group" aria-label="Choose a rating from 1 to 5 stars">
          {[1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" aria-label={`${value} ${t('out of 5 stars')}`} aria-pressed={rating === value} onClick={() => setRating(value)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#159ac0]">
              <Star size={23} className={value <= rating ? 'fill-[#f5b82e] text-[#e5a91e]' : 'text-[#a8b6bc]'} aria-hidden="true" />
            </button>
          ))}
          <span className="ml-2 text-xs font-semibold text-[#687b84]">{rating} / 5</span>
        </div>
      </fieldset>

      <label htmlFor={`service-review-text-${inquiryId}`} className="mt-3 block text-xs font-semibold text-[#3e535d]">{t('Written feedback')}</label>
      <textarea id={`service-review-text-${inquiryId}`} value={reviewText} onChange={(event) => setReviewText(event.target.value)} minLength={8} maxLength={1000} required rows={4} placeholder={t('What did you think of this service?')} className="mt-1.5 w-full resize-y rounded-xl border border-[#dce7eb] bg-white px-3.5 py-3 text-sm leading-6 text-[#17242b] outline-none placeholder:text-[#96a4aa] focus:border-[#159ac0] focus:ring-2 focus:ring-[#159ac0]/15" />
      <p className="mt-1 text-right text-[11px] text-[#819098]">{reviewText.length} / 1000</p>

      <div className="mt-3">
        <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => void handlePhotoSelect(event)} className="sr-only" aria-label="Choose review photos" />
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={photos.length >= MAX_PHOTOS || submitting} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#c9e4ec] bg-white px-3.5 text-xs font-semibold text-[#137e9c] transition-colors hover:bg-[#effafd] disabled:cursor-not-allowed disabled:opacity-50">
          <ImagePlus size={16} aria-hidden="true" /> {t('Add photos')} {photos.length > 0 && `(${photos.length}/${MAX_PHOTOS})`}
        </button>
        <p className="mt-1.5 text-[11px] text-[#819098]">{t('Optional · JPG, PNG, or WebP · up to 3 photos, 450 KB each')}</p>
        {photos.length > 0 && <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo) => <li key={photo.id} className="relative overflow-hidden rounded-xl border border-[#dce7eb] bg-white">
            <img src={photo.src} alt={photo.name} className="aspect-square w-full object-cover" />
            <span className="block truncate px-2 py-1.5 text-[10px] text-[#687b84]">{photo.name}</span>
            <button type="button" onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))} disabled={submitting} aria-label={`${t('Remove photo')} ${photo.name}`} className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black disabled:opacity-50"><X size={14} aria-hidden="true" /></button>
          </li>)}
        </ul>}
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl border border-[#f2c5b9] bg-[#fff0ea] px-3 py-2.5 text-xs text-[#a63a27]">{error}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={submitting} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#dce7eb] bg-white px-4 text-xs font-semibold text-[#526b78] hover:bg-[#f5fafc] disabled:opacity-50">{t('Cancel')}</button>
        <button type="submit" disabled={submitting || reviewText.trim().length < 8} className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#0799bf] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#087fa1] disabled:cursor-not-allowed disabled:opacity-55">{submitting ? t(existingReview ? 'Saving changes…' : 'Submitting…') : t(existingReview ? 'Save changes' : 'Submit review')}</button>
      </div>
    </form>
  );
}
