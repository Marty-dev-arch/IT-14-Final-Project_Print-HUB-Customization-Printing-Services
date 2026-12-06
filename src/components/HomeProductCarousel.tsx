import { lazy, Suspense, useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../context/AppStoreContext';
import type { ChatDraftPayload } from '../types/domain';
import './home-product-carousel.css';

const SLIDES = ['Quaff Mug - Customize', 'A4 Sintra board', 'Custom photo keychain', 'Clear acrylic keychain', 'Personalized acrylic magnet', 'Flexible magnetic sheet', 'Custom bamboo hairbrush', 'More Services'] as const;
const SLIDE_KEYS = ['mug', 'board', 'keychain', 'clear-keychain', 'magnet', 'flexible-sheet', 'bamboo-hairbrush', 'more-services'] as const;

const previewLoaders: Array<() => Promise<unknown>> = [
  () => import('./InteractiveMug').then((module) => module.preloadInteractiveMugAssets()),
  () => import('./InteractiveSintraBoard'),
  () => import('./InteractivePhotoKeychain'),
  () => import('./InteractiveClearAcrylicKeychain'),
  () => import('./InteractiveAcrylicMagnet'),
  () => import('./InteractiveFlexibleMagneticSheet'),
  () => import('./InteractiveBambooHairbrush'),
];
const preloadedPreviewSlides = new Set<number>();
const previewPreloadPromises = new Map<number, Promise<void>>();

function preloadPreviewSlide(index: number): Promise<void> {
  if (preloadedPreviewSlides.has(index)) return Promise.resolve();
  const pending = previewPreloadPromises.get(index);
  if (pending) return pending;

  const loader = previewLoaders[index];
  if (!loader) return Promise.resolve();
  const preload = loader();
  const promise = preload.then(() => {
    preloadedPreviewSlides.add(index);
  }).catch((error: unknown) => {
    previewPreloadPromises.delete(index);
    throw error;
  });
  previewPreloadPromises.set(index, promise);
  return promise;
}

function scheduleIdleWork(work: () => void): () => void {
  const idleWindow = window as Window & {
    requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
    cancelIdleCallback?: (handle: number) => void;
  };

  if (idleWindow.requestIdleCallback) {
    const handle = idleWindow.requestIdleCallback(work, { timeout: 2000 });
    return () => idleWindow.cancelIdleCallback?.(handle);
  }

  const handle = window.setTimeout(work, 350);
  return () => window.clearTimeout(handle);
}

function getSlidePosition(index: number, activeSlide: number) {
  const offset = index - activeSlide;
  return {
    'data-distance': Math.abs(offset),
    'data-side': offset < 0 ? 'left' : 'right',
  };
}
const PhotoKeychainProductCard = lazy(() =>
  import('./PhotoKeychainProductCard').then((module) => ({ default: module.PhotoKeychainProductCard })),
);
const ClearAcrylicKeychainProductCard = lazy(() =>
  import('./ClearAcrylicKeychainProductCard').then((module) => ({ default: module.ClearAcrylicKeychainProductCard })),
);
const AcrylicMagnetProductCard = lazy(() =>
  import('./AcrylicMagnetProductCard').then((module) => ({ default: module.AcrylicMagnetProductCard })),
);
const FlexibleMagneticSheetProductCard = lazy(() =>
  import('./FlexibleMagneticSheetProductCard').then((module) => ({ default: module.FlexibleMagneticSheetProductCard })),
);
const BambooHairbrushProductCard = lazy(() =>
  import('./BambooHairbrushProductCard').then((module) => ({ default: module.BambooHairbrushProductCard })),
);
const SintraProductCard = lazy(() =>
  import('./SintraProductCard').then((module) => ({ default: module.SintraProductCard })),
);
const MugProductCard = lazy(() =>
  import('./MugProductCard').then((module) => ({ default: module.MugProductCard })),
);

export function HomeProductCarousel() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isDraggingProduct, setIsDraggingProduct] = useState(false);
  const [isAdjustingProduct, setIsAdjustingProduct] = useState(false);
  const [isCarouselVisible, setIsCarouselVisible] = useState(false);
  const [warmedPreviewSlides, setWarmedPreviewSlides] = useState(() => new Set(preloadedPreviewSlides));
  const carouselRef = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();
  const { customerSession } = useAppStore();

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsCarouselVisible(true);
      return;
    }

    const visibilityObserver = new IntersectionObserver((entries) => {
      setIsCarouselVisible(entries.some((entry) => entry.isIntersecting));
    }, { threshold: 0.01 });

    visibilityObserver.observe(carousel);
    return () => {
      visibilityObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isCarouselVisible) return;

    let cancelled = false;
    let cancelScheduledWork: (() => void) | undefined;
    setWarmedPreviewSlides((slides) => {
      const newlyWarmedSlides = [...preloadedPreviewSlides].filter((index) => !slides.has(index));
      if (newlyWarmedSlides.length === 0) return slides;
      return new Set([...slides, ...newlyWarmedSlides]);
    });
    const queue = previewLoaders
      .map((_, index) => index)
      .filter((index) => index !== activeSlide && !preloadedPreviewSlides.has(index))
      .sort((a, b) => Math.abs(a - activeSlide) - Math.abs(b - activeSlide));

    const preloadNext = () => {
      if (cancelled || queue.length === 0) return;
      cancelScheduledWork = scheduleIdleWork(() => {
        if (cancelled) return;
        const index = queue.shift();
        if (index === undefined) return;
        void preloadPreviewSlide(index)
          .catch(() => undefined)
          .then(() => {
            if (preloadedPreviewSlides.has(index)) {
              setWarmedPreviewSlides((slides) => {
                if (slides.has(index)) return slides;
                const nextSlides = new Set(slides);
                nextSlides.add(index);
                return nextSlides;
              });
            }
          })
          .finally(() => {
            if (!cancelled) preloadNext();
          });
      });
    };

    preloadNext();
    return () => {
      cancelled = true;
      cancelScheduledWork?.();
    };
  }, [activeSlide, isCarouselVisible]);

  const openRequestForm = useCallback((serviceId: string, draft: ChatDraftPayload) => {
    const requestState = { serviceId, draft };
    if (!customerSession) {
      navigate('/login?mode=signup', { state: { returnTo: '/request', returnState: requestState } });
      return;
    }
    navigate('/request', { state: requestState });
  }, [customerSession, navigate]);

  const handleMugRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('mug-customization', draft);
  }, [openRequestForm]);

  const handleSintraRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('sintra-board', draft);
  }, [openRequestForm]);

  const handleKeychainRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('custom-keychains', draft);
  }, [openRequestForm]);

  const handleClearAcrylicKeychainRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('custom-keychains', draft);
  }, [openRequestForm]);

  const handleAcrylicMagnetRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('refrigerator-magnets', draft);
  }, [openRequestForm]);

  const handleFlexibleMagneticSheetRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('refrigerator-magnets', draft);
  }, [openRequestForm]);

  const handleBambooHairbrushRequest = useCallback((draft: ChatDraftPayload) => {
    openRequestForm('laser-engraving', draft);
  }, [openRequestForm]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('.interactive-board, .interactive-mug, .interactive-keychain, .interactive-magnetic-sheet, .interactive-bamboo-brush, input, select, textarea, button, [contenteditable="true"]')) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') {
      if (activeSlide === 0) return;
      event.preventDefault();
      setActiveSlide((slide) => Math.max(0, slide - 1));
    } else if (event.key === 'ArrowRight') {
      if (activeSlide === SLIDES.length - 1) return;
      event.preventDefault();
      setActiveSlide((slide) => Math.min(SLIDES.length - 1, slide + 1));
    }
  };

  const selectAdjacentSlide = (index: number) => {
    if (isDraggingProduct || isAdjustingProduct || Math.abs(index - activeSlide) !== 1) return;
    setActiveSlide(index);
  };
  // Background imports are scheduled by distance from the active slide after the carousel is visible.
  const shouldPreloadPreview = (index: number) => warmedPreviewSlides.has(index);
  const shouldRenderPreview = (index: number) => isCarouselVisible && index === activeSlide;
  const requestButtonLabel = customerSession ? 'Request Now' : 'Sign Up';

  return (
    <section
      ref={carouselRef}
      className={`home-product-carousel is-${SLIDE_KEYS[activeSlide]}-active${isDraggingProduct ? ' is-dragging' : ''}${isAdjustingProduct ? ' is-adjusting' : ''}`}
      aria-label="Featured product carousel"
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
    >
        <article
          className="home-product-carousel__slide home-product-carousel__slide--mug"
          {...getSlidePosition(0, activeSlide)}
          onClick={() => selectAdjacentSlide(0)}
          role="group"
          aria-roledescription="slide"
          aria-label={`1 of ${SLIDES.length}: ${SLIDES[0]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 0}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <MugProductCard
              active={activeSlide === 0}
              renderPreview={shouldRenderPreview(0)}
              preloadPreview={shouldPreloadPreview(0)}
              onDraggingChange={setIsDraggingProduct}
              onRequest={handleMugRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--board"
          {...getSlidePosition(1, activeSlide)}
          onClick={() => selectAdjacentSlide(1)}
          role="group"
          aria-roledescription="slide"
          aria-label={`2 of ${SLIDES.length}: ${SLIDES[1]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 1}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <SintraProductCard
              active={activeSlide === 1}
              renderPreview={shouldRenderPreview(1)}
              preloadPreview={shouldPreloadPreview(1)}
              onDraggingChange={setIsDraggingProduct}
              onRequest={handleSintraRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--keychain"
          {...getSlidePosition(2, activeSlide)}
          onClick={() => selectAdjacentSlide(2)}
          role="group"
          aria-roledescription="slide"
          aria-label={`3 of ${SLIDES.length}: ${SLIDES[2]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 2}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <PhotoKeychainProductCard
              active={activeSlide === 2}
              renderPreview={shouldRenderPreview(2)}
              preloadPreview={shouldPreloadPreview(2)}
              onDraggingChange={setIsDraggingProduct}
              onRequest={handleKeychainRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--clear-keychain"
          {...getSlidePosition(3, activeSlide)}
          onClick={() => selectAdjacentSlide(3)}
          role="group"
          aria-roledescription="slide"
          aria-label={`4 of ${SLIDES.length}: ${SLIDES[3]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 3}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <ClearAcrylicKeychainProductCard
              active={activeSlide === 3}
              renderPreview={shouldRenderPreview(3)}
              preloadPreview={shouldPreloadPreview(3)}
              onDraggingChange={setIsDraggingProduct}
              onRequest={handleClearAcrylicKeychainRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--magnet"
          {...getSlidePosition(4, activeSlide)}
          onClick={() => selectAdjacentSlide(4)}
          role="group"
          aria-roledescription="slide"
          aria-label={`5 of ${SLIDES.length}: ${SLIDES[4]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 4}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <AcrylicMagnetProductCard
              active={activeSlide === 4}
              renderPreview={shouldRenderPreview(4)}
              preloadPreview={shouldPreloadPreview(4)}
              onDraggingChange={setIsDraggingProduct}
              onRequest={handleAcrylicMagnetRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--flexible-sheet"
          {...getSlidePosition(5, activeSlide)}
          onClick={() => selectAdjacentSlide(5)}
          role="group"
          aria-roledescription="slide"
          aria-label={`6 of ${SLIDES.length}: ${SLIDES[5]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 5}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <FlexibleMagneticSheetProductCard
              active={activeSlide === 5}
              renderPreview={shouldRenderPreview(5)}
              preloadPreview={shouldPreloadPreview(5)}
              onDraggingChange={setIsDraggingProduct}
              onRequest={handleFlexibleMagneticSheetRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--bamboo-hairbrush"
          {...getSlidePosition(6, activeSlide)}
          onClick={() => selectAdjacentSlide(6)}
          role="group"
          aria-roledescription="slide"
          aria-label={`7 of ${SLIDES.length}: ${SLIDES[6]}, interactive 3D preview`}
          aria-hidden={activeSlide !== 6}
        >
          <Suspense fallback={<div className="mug-product-card-loading" aria-hidden="true" />}>
            <BambooHairbrushProductCard
              active={activeSlide === 6}
              renderPreview={shouldRenderPreview(6)}
              preloadPreview={shouldPreloadPreview(6)}
              onDraggingChange={setIsDraggingProduct}
              onAdjustingChange={setIsAdjustingProduct}
              onRequest={handleBambooHairbrushRequest}
              requestButtonLabel={requestButtonLabel}
            />
          </Suspense>
        </article>
        <article
          className="home-product-carousel__slide home-product-carousel__slide--more-services"
          {...getSlidePosition(7, activeSlide)}
          onClick={() => selectAdjacentSlide(7)}
          role="group"
          aria-roledescription="slide"
          aria-label={`8 of ${SLIDES.length}: ${SLIDES[7]}`}
          aria-hidden={activeSlide !== 7}
        >
          <div className="home-product-carousel__more-services-card">
            <div className="home-product-carousel__more-services-brand" aria-hidden="true">
              <span><Layers size={21} strokeWidth={2.1} /></span>
              <strong>Print HUB</strong>
            </div>
            <div className="home-product-carousel__more-services-content">
              <h2>More services</h2>
              <p className="home-product-carousel__more-services-description">
                Explore print, keepsake, and finishing options for your next custom project.
              </p>
              <ul className="home-product-carousel__more-services-list">
                {[
                  'Lamination',
                  'Souvenir Making',
                  'Document Printing',
                  'Sintra Board Printing',
                  'Laser Engraving',
                  'Quaff Mug - Customize',
                ].map((service) => (
                  <li key={service}>
                    <Layers size={17} strokeWidth={2} aria-hidden="true" />
                    <span>{service}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/services"
                className="home-product-carousel__more-services-link"
                tabIndex={activeSlide === 7 ? 0 : -1}
                onClick={(event) => event.stopPropagation()}
              >
                Explore all services
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </article>
        <button
          type="button"
          className="home-product-carousel__arrow home-product-carousel__arrow--previous"
          onClick={() => setActiveSlide((slide) => Math.max(0, slide - 1))}
          disabled={isDraggingProduct || isAdjustingProduct || activeSlide === 0}
          aria-label={`Previous product: ${SLIDES[Math.max(0, activeSlide - 1)]}`}
        >
          <ArrowLeft size={21} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="home-product-carousel__arrow home-product-carousel__arrow--next"
          onClick={() => setActiveSlide((slide) => Math.min(SLIDES.length - 1, slide + 1))}
          disabled={isDraggingProduct || isAdjustingProduct || activeSlide === SLIDES.length - 1}
          aria-label={`Next product: ${SLIDES[Math.min(SLIDES.length - 1, activeSlide + 1)]}`}
        >
          <ArrowRight size={21} strokeWidth={1.8} aria-hidden="true" />
        </button>
      <div className="home-product-carousel__pagination" aria-label="Choose a product">
        {SLIDES.map((name, index) => (
          <button
            key={name}
            type="button"
            className={`home-product-carousel__dot ${activeSlide === index ? 'is-active' : ''}`}
            onClick={() => setActiveSlide(index)}
            disabled={isDraggingProduct || isAdjustingProduct}
            aria-label={`Show ${name}`}
            aria-current={activeSlide === index ? 'true' : undefined}
          />
        ))}
      </div>
    </section>
  );
}
