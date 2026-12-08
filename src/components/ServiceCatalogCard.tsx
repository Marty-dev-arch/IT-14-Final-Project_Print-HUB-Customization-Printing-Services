import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type TouchEvent as ReactTouchEvent } from 'react';
import { ArrowRight, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../context/AppStoreContext';
import { useLanguage } from '../context/LanguageContext';
import { getServiceImageOptions, IMAGE_OPTION_FIELD_BY_SERVICE } from '../data/serviceImageOptions';
import { KEYCHAIN_SIZE_OPTIONS } from '../data/keychainSizeOptions';
import { getLaserEngravingItems } from '../data/laserEngravingItems';
import { MUG_PACKAGING_OPTIONS } from '../data/mugPackagingOptions';
import { getSintraBoardSizeImage, SINTRA_BOARD_SIZE_ITEMS } from '../data/sintraBoardSizeOptions';
import { MagnetStyleArtwork } from './MagnetStyleArtwork';
import type { ServiceItem } from '../types/domain';

interface ServiceCardVisual {
  key: string;
  alt: string;
  src?: string;
  magnetStyle?: string;
  magnetIndex?: number;
}

interface ServiceCardVisualSet {
  slides: ServiceCardVisual[];
  fallbackVisual: ServiceCardVisual | null;
}

const GALLERY_IMAGE_HOLD_MS = 1800;
const GALLERY_INTERACTION_PAUSE_MS = 2500;

function photoVisual(key: string, src: string | undefined, alt: string): ServiceCardVisual | null {
  return typeof src === 'string' && src.trim() ? { key, src, alt } : null;
}

function uniqueVisuals(visuals: Array<ServiceCardVisual | null>): ServiceCardVisual[] {
  const seenSources = new Set<string>();
  return visuals.filter((visual): visual is ServiceCardVisual => {
    if (!visual) return false;
    const identity = visual.src ? `image:${visual.src}` : `visual:${visual.key}`;
    if (seenSources.has(identity)) return false;
    seenSources.add(identity);
    return true;
  });
}

function getLegacyServiceCardVisuals(service: ServiceItem): ServiceCardVisual[] {
  let optionVisuals: Array<ServiceCardVisual | null> = [];

  if (service.id === 'mug-customization') {
    optionVisuals = MUG_PACKAGING_OPTIONS.map((option) => photoVisual(`mug:${option.value}`, option.image, `${option.title} mug option`));
  } else if (service.id === 'custom-keychains') {
    optionVisuals = KEYCHAIN_SIZE_OPTIONS.map((option, index) => photoVisual(`keychain:${index}`, option.image, `${option.value} keychain option`));
  } else if (service.id === 'sintra-board') {
    optionVisuals = SINTRA_BOARD_SIZE_ITEMS.map((item) => photoVisual(
      `sintra:${item.value}`,
      getSintraBoardSizeImage(item.value, service.sintraBoardSizeImages, service.imageSrc || '/services/sintra-board.jpg'),
      item.value,
    ));
  } else if (service.id === 'laser-engraving') {
    optionVisuals = getLaserEngravingItems(service.engravingItemImages)
      .map((item) => photoVisual(`engraving:${item.value}`, item.image, item.value));
  } else if (service.id === 'a4-calendar') {
    optionVisuals = (service.calendarTemplates ?? [])
      .filter((template) => template.isActive)
      .map((template) => photoVisual(`calendar:${template.id}`, template.imageSrc, template.name));
  } else if (service.id === 'refrigerator-magnets') {
    const options = getServiceImageOptions(service, 'magnetStyle');
    optionVisuals = options.map((option, magnetIndex) => option.imageSrc !== option.defaultImageSrc
      ? photoVisual(`magnet:${option.id}`, option.imageSrc, `${option.label} magnet option`)
      : {
          key: `magnet:${option.id}`,
          alt: `${option.label} magnet option`,
          magnetStyle: option.label,
          magnetIndex,
        });
  }

  const servicePhoto = photoVisual(`service:${service.id}:${service.imageSrc ?? ''}`, service.imageSrc, `${service.serviceName} service photo`);
  const availableOptionVisuals = uniqueVisuals(optionVisuals);
  return servicePhoto
    ? uniqueVisuals([servicePhoto, ...availableOptionVisuals])
    : availableOptionVisuals;
}

function getRequestOptionVisuals(service: ServiceItem): ServiceCardVisualSet {
  const fieldKey = IMAGE_OPTION_FIELD_BY_SERVICE[service.id];
  let optionVisuals: Array<ServiceCardVisual | null> = [];

  if (fieldKey === 'magnetStyle') {
    optionVisuals = getServiceImageOptions(service, fieldKey).map((option, index) => option.imageSrc !== option.defaultImageSrc
      ? photoVisual(`option:${option.id}`, option.imageSrc, `${option.label} option`)
      : {
          key: `option:${option.id}:${option.label}`,
          alt: `${option.label} option`,
          magnetStyle: option.label,
          magnetIndex: index,
        });
  } else if (fieldKey) {
    optionVisuals = getServiceImageOptions(service, fieldKey)
      .map((option) => photoVisual(`option:${option.id}`, option.imageSrc, `${option.label} option`));
  } else if (service.id === 'a4-calendar') {
    optionVisuals = (service.calendarTemplates ?? [])
      .filter((template) => template.isActive)
      .map((template) => photoVisual(`calendar:${template.id}`, template.imageSrc, template.name));
  }

  return {
    slides: uniqueVisuals(optionVisuals),
    fallbackVisual: photoVisual(`service:${service.id}:${service.imageSrc ?? ''}`, service.imageSrc, `${service.serviceName} service photo`),
  };
}

function getPriceParts(price: string | null | undefined) {
  const match = (price ?? '').trim().match(/^(?:₱\s*)?([\d,]+(?:\.\d{1,2})?)(?:\s*[-–—]\s*(?:₱\s*)?([\d,]+(?:\.\d{1,2})?))?(?:\s*(?:\/|per)\s*(.+))?$/i);
  if (match) {
    const amount = match[2] ? `₱${match[1]}–₱${match[2]}` : `₱${match[1]}`;
    return { amount, unit: match[3]?.trim() ?? '', quoteOnly: false, isRange: Boolean(match[2]) };
  }
  return { amount: 'On request', unit: '', quoteOnly: true, isRange: false };
}

export function ServiceCatalogCard({ service, imageSource = 'legacy' }: { service: ServiceItem; imageSource?: 'legacy' | 'request-options' }) {
  const { t } = useLanguage();
  const { favoriteServiceIds, toggleFavoriteService, openInquiryChat } = useAppStore();
  const isFavorite = favoriteServiceIds.includes(service.id);
  const isPhysicalService = service.category === 'physical-services';
  const price = getPriceParts(service.pricePhp);
  const cardVisualSet = useMemo<ServiceCardVisualSet>(() => imageSource === 'request-options'
    ? getRequestOptionVisuals(service)
    : { slides: getLegacyServiceCardVisuals(service), fallbackVisual: null }, [imageSource, service]);
  const visualSignature = [
    ...cardVisualSet.slides.map((visual) => `${visual.key}:${visual.src ?? visual.magnetIndex ?? ''}`),
    `fallback:${cardVisualSet.fallbackVisual?.key ?? ''}:${cardVisualSet.fallbackVisual?.src ?? ''}`,
  ].join('|');
  const [failedVisualKeys, setFailedVisualKeys] = useState<Set<string>>(() => new Set());
  const [isHovered, setIsHovered] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [hoverCyclingAvailable, setHoverCyclingAvailable] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isCardVisible, setIsCardVisible] = useState(false);
  const [isInteractionPaused, setIsInteractionPaused] = useState(false);
  const [isCardFocused, setIsCardFocused] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressTouchClickRef = useRef(false);
  const interactionResumeTimerRef = useRef<number | null>(null);
  const description = t(service.description);
  const availableOptionImages = useMemo(
    () => cardVisualSet.slides.filter((visual) => !visual.src || !failedVisualKeys.has(visual.key)),
    [cardVisualSet.slides, failedVisualKeys],
  );
  const fallbackImage = cardVisualSet.fallbackVisual && !failedVisualKeys.has(cardVisualSet.fallbackVisual.key)
    ? cardVisualSet.fallbackVisual
    : null;
  const images = availableOptionImages.length > 0
    ? availableOptionImages
    : fallbackImage ? [fallbackImage] : [];
  const showImageCounter = images.length > 0 && (imageSource === 'legacy' || availableOptionImages.length > 0);
  const currentImageIndex = images.length ? Math.min(activeImageIndex, images.length - 1) : 0;
  const shouldAutoCycle = isCardVisible && !isInteractionPaused && !isCardFocused && !prefersReducedMotion && (
    hoverCyclingAvailable
      ? isHovered
      : imageSource === 'request-options'
  );

  useEffect(() => {
    const hoverQuery = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const updateMediaPreferences = () => {
      setHoverCyclingAvailable(hoverQuery?.matches ?? false);
      setPrefersReducedMotion(reducedMotionQuery?.matches ?? false);
    };
    updateMediaPreferences();
    hoverQuery?.addEventListener('change', updateMediaPreferences);
    reducedMotionQuery?.addEventListener('change', updateMediaPreferences);
    return () => {
      hoverQuery?.removeEventListener('change', updateMediaPreferences);
      reducedMotionQuery?.removeEventListener('change', updateMediaPreferences);
    };
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsCardVisible(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsCardVisible(Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.25));
    }, { threshold: [0, 0.25] });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => {
    if (interactionResumeTimerRef.current !== null) {
      window.clearTimeout(interactionResumeTimerRef.current);
    }
  }, []);

  useEffect(() => {
    setFailedVisualKeys(new Set());
    setActiveImageIndex(0);
  }, [service.id, visualSignature]);

  useEffect(() => {
    if (!shouldAutoCycle || images.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveImageIndex((current) => (current + 1) % images.length);
    }, GALLERY_IMAGE_HOLD_MS);
    return () => window.clearInterval(interval);
  }, [images.length, shouldAutoCycle]);

  useEffect(() => {
    if (!shouldAutoCycle || images.length < 2) return;
    const nextVisual = images[(currentImageIndex + 1) % images.length];
    if (!nextVisual?.src) return;
    const preload = new Image();
    preload.src = nextVisual.src;
  }, [currentImageIndex, images, shouldAutoCycle]);

  function pauseForInteraction() {
    setIsInteractionPaused(true);
    if (interactionResumeTimerRef.current !== null) {
      window.clearTimeout(interactionResumeTimerRef.current);
    }
    interactionResumeTimerRef.current = window.setTimeout(() => {
      interactionResumeTimerRef.current = null;
      setIsInteractionPaused(false);
    }, GALLERY_INTERACTION_PAUSE_MS);
  }

  function advanceImage(direction: -1 | 1) {
    if (images.length < 2) return;
    setActiveImageIndex((currentImageIndex + direction + images.length) % images.length);
  }

  function handleTouchStart(event: ReactTouchEvent<HTMLElement>) {
    pauseForInteraction();
    if (images.length < 2 || event.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }

    const target = event.target;
    if (target instanceof Element && target.closest('button')) {
      touchStartRef.current = null;
      return;
    }

    const touch = event.touches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    const photoBounds = photoRef.current?.getBoundingClientRect();
    if (!photoBounds || touch.clientX < photoBounds.left || touch.clientX > photoBounds.right || touch.clientY < photoBounds.top || touch.clientY > photoBounds.bottom) {
      touchStartRef.current = null;
      return;
    }

    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: ReactTouchEvent<HTMLElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    pauseForInteraction();

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 36 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    advanceImage(deltaX < 0 ? 1 : -1);
    suppressTouchClickRef.current = true;
    window.setTimeout(() => {
      suppressTouchClickRef.current = false;
    }, 700);
  }

  function handleCardClickCapture(event: ReactMouseEvent<HTMLElement>) {
    if (!suppressTouchClickRef.current) return;
    suppressTouchClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function handleImageError(visualKey: string) {
    const failedIndex = images.findIndex((image) => image.key === visualKey);
    setFailedVisualKeys((current) => {
      if (current.has(visualKey)) return current;
      const next = new Set(current);
      next.add(visualKey);
      return next;
    });
    if (failedIndex >= 0) {
      setActiveImageIndex((current) => {
        if (failedIndex < current) return current - 1;
        if (failedIndex === current) return Math.min(current, Math.max(0, images.length - 2));
        return current;
      });
    }
  }

  function handleCounterKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      advanceImage(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      advanceImage(-1);
    }
  }

  return (
    <article
      ref={cardRef}
      className="service-catalog-card"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStartRef.current = null; }}
      onPointerDownCapture={pauseForInteraction}
      onPointerUpCapture={pauseForInteraction}
      onFocusCapture={() => {
        setIsCardFocused(true);
        pauseForInteraction();
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsCardFocused(false);
          pauseForInteraction();
        }
      }}
      onClickCapture={handleCardClickCapture}
      onMouseEnter={() => {
        setActiveImageIndex(0);
        setIsHovered(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        setActiveImageIndex(0);
      }}
    >
      <Link
        to={`/services/${service.slug}`}
        className="service-catalog-card__details-link"
        aria-label={`${t('View service details')}: ${t(service.serviceName)}`}
      />
      <div ref={photoRef} className="service-catalog-card__photo">
        <div className="service-catalog-card__photo-link" aria-hidden="true">
          {images.length > 0 && (
            <span
              className="service-catalog-card__image-track"
              style={{
                width: `${images.length * 100}%`,
                transform: `translateX(-${(currentImageIndex * 100) / images.length}%)`,
              }}
            >
              {images.map((visual, index) => (
                <span
                  key={visual.key}
                  className="service-catalog-card__image-slide"
                  style={{ flexBasis: `${100 / images.length}%` }}
                  aria-hidden={index !== currentImageIndex}
                >
                  {visual.magnetStyle ? (
                    <MagnetStyleArtwork styleName={visual.magnetStyle} variantIndex={visual.magnetIndex ?? 0} />
                  ) : (
                    <img
                      src={visual.src}
                      alt={visual.alt}
                      loading="lazy"
                      decoding="async"
                      className="service-catalog-card__image"
                      onError={() => handleImageError(visual.key)}
                    />
                  )}
                </span>
              ))}
            </span>
          )}
        </div>
        <button
          type="button"
          className={`service-catalog-card__favorite${isFavorite ? ' is-favorite' : ''}`}
          onClick={() => toggleFavoriteService(service.id)}
          aria-label={isFavorite ? `${t('Remove')} ${t(service.serviceName)} ${t('from favorites')}` : `${t('Add')} ${t(service.serviceName)} ${t('to favorites')}`}
          aria-pressed={isFavorite}
        >
          <Heart size={17} aria-hidden="true" />
        </button>
        {showImageCounter && (
          <button
            type="button"
            className="service-catalog-card__counter"
            aria-label={images.length > 1
              ? `Image ${currentImageIndex + 1} of ${images.length} for ${t(service.serviceName)}. Activate to show the next image, or use the arrow keys to change images.`
              : `Image 1 of 1 for ${t(service.serviceName)}.`}
            disabled={images.length < 2}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              advanceImage(1);
            }}
            onKeyDown={handleCounterKeyDown}
          >
            {currentImageIndex + 1} / {images.length}
          </button>
        )}
      </div>

      <div className="service-catalog-card__body">
        <div className="service-catalog-card__copy">
          <p className="service-catalog-card__category">{t(service.categoryLabel)}</p>
          <h2 className="service-catalog-card__name">{t(service.serviceName)}</h2>
          <p className="service-catalog-card__description">{description}</p>
        </div>

        <footer className="service-catalog-card__footer">
          <div className="service-catalog-card__price">
            {service.id === 'document-printing' ? (
              <>
                <span>{t('Per page')}</span>
                <strong>₱5 / ₱10</strong>
                <small>{t('Black & white / Full color')}</small>
              </>
            ) : (
              <>
                <span>{t(price.quoteOnly || price.isRange ? 'Price' : 'From')}</span>
                <strong>{t(price.amount)}</strong>
                <small>{price.unit ? `${t('per ')}${t(price.unit)}` : t('Confirm with the shop')}</small>
              </>
            )}
          </div>
          {isPhysicalService ? (
            <button
              type="button"
              className="service-catalog-card__inquire"
              aria-label={`${t('Inquire about')} ${t(service.serviceName)}`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                const imagePreview = images[currentImageIndex]?.src;
                openInquiryChat(service.id, {
                  text: `I'd like to ask about ${service.serviceName}. Could you tell me more?`,
                  ...(imagePreview ? { imageDataUrl: imagePreview } : {}),
                });
              }}
            >
              {t('Inquire')}
            </button>
          ) : (
            <span className="service-catalog-card__arrow" aria-hidden="true">
              <ArrowRight size={19} strokeWidth={2} />
            </span>
          )}
        </footer>
      </div>
    </article>
  );
}
