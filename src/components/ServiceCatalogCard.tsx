import { useEffect, useState } from 'react';
import { ArrowRight, Heart, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../context/AppStoreContext';
import { useLanguage } from '../context/LanguageContext';
import type { ServiceItem } from '../types/domain';

const SERVICE_GALLERY_IMAGES: Record<string, string[]> = {
  'mug-customization': [
    '/products/mug-no-box.png',
    '/products/mug-with-box.jpg',
    '/blog/custom-mugs.jpg',
  ],
};

const GALLERY_CYCLE_MS = 8000;

function getPriceParts(price: string) {
  const match = price.match(/^(₱[\d,]+(?:\.\d{1,2})?)(?:\s*[–—-]\s*₱[\d,]+(?:\.\d{1,2})?)?\s*(?:\/|per)\s*(.+)$/i);
  if (match) return { amount: match[1] ?? 'On request', unit: match[2]?.trim() ?? '', quoteOnly: false };
  return { amount: 'On request', unit: '', quoteOnly: true };
}

export function ServiceCatalogCard({ service }: { service: ServiceItem }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { favoriteServiceIds, toggleFavoriteService, customerSession } = useAppStore();
  const isFavorite = favoriteServiceIds.includes(service.id);
  const price = getPriceParts(service.pricePhp);
  const images = SERVICE_GALLERY_IMAGES[service.id]
    ?? [service.imageSrc].filter((image): image is string => Boolean(image));
  const loopedImages = images.length > 1 ? [...images, ...images] : images;
  const [isHovered, setIsHovered] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const description = t(service.description);
  const canExpandDescription = description.length > 52;

  useEffect(() => {
    if (!isHovered || images.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveImageIndex((current) => (current + 1) % images.length);
    }, GALLERY_CYCLE_MS / images.length);
    return () => window.clearInterval(interval);
  }, [images.length, isHovered]);

  const openOrder = () => {
    const requestState = {
      serviceId: service.id,
      draft: {
        text: `${service.serviceName}\n${service.description}\n${service.inquiryGuidance}`,
        quantity: 1,
        serviceNames: [service.serviceName],
      },
    };
    if (!customerSession) {
      navigate('/login', { state: { returnTo: '/request', returnState: requestState } });
      return;
    }
    navigate('/request', { state: requestState });
  };

  return (
    <article
      className="service-catalog-card"
      onMouseEnter={() => {
        setActiveImageIndex(0);
        setIsHovered(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        setActiveImageIndex(0);
      }}
    >
      <div className="service-catalog-card__photo">
        <button
          type="button"
          className="service-catalog-card__photo-link"
          onClick={openOrder}
          aria-label={`${t('Open')} ${t(service.serviceName)} ${t('order page')}`}
        >
          <span
            className={`service-catalog-card__image-track${images.length > 1 ? ' is-gallery' : ''}`}
            style={{ width: `${loopedImages.length * 100}%` }}
          >
            {loopedImages.map((image, index) => {
              const isDuplicate = index >= images.length;
              return (
                <span
                  key={`${image}-${index}`}
                  className="service-catalog-card__image-slide"
                  style={{ flexBasis: `${100 / loopedImages.length}%` }}
                  aria-hidden={isDuplicate ? true : undefined}
                >
                  <img
                    src={image}
                    alt={isDuplicate ? '' : `${t(service.serviceName)} ${index + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="service-catalog-card__image"
                  />
                </span>
              );
            })}
          </span>
        </button>
        <span className="service-catalog-card__quality">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>{t('High Quality')}</span>
        </span>
        <button
          type="button"
          className={`service-catalog-card__favorite${isFavorite ? ' is-favorite' : ''}`}
          onClick={() => toggleFavoriteService(service.id)}
          aria-label={isFavorite ? `${t('Remove')} ${t(service.serviceName)} ${t('from favorites')}` : `${t('Add')} ${t(service.serviceName)} ${t('to favorites')}`}
          aria-pressed={isFavorite}
        >
          <Heart size={17} aria-hidden="true" />
        </button>
        {images.length > 1 && (
          <span className="service-catalog-card__counter" aria-label={`Image ${activeImageIndex + 1} of ${images.length}`}>
            {activeImageIndex + 1} / {images.length}
          </span>
        )}
      </div>

      <div className="service-catalog-card__body">
        <div className="service-catalog-card__copy">
          <p className="service-catalog-card__category">{t(service.categoryLabel)}</p>
          <h2 className="service-catalog-card__name">{t(service.serviceName)}</h2>
          <p className={`service-catalog-card__description${descriptionExpanded ? ' is-expanded' : ''}`}>
            {description}
          </p>
          {canExpandDescription && (
            <button
              type="button"
              className="service-catalog-card__read-more"
              onClick={() => setDescriptionExpanded((expanded) => !expanded)}
              aria-expanded={descriptionExpanded}
            >
              {t(descriptionExpanded ? 'Read less' : 'Read more')}
            </button>
          )}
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
                <span>{t(price.quoteOnly ? 'Price' : 'From')}</span>
                <strong>{t(price.amount)}</strong>
                <small>{price.unit ? `${t('per ')}${t(price.unit)}` : t('Confirm with the shop')}</small>
              </>
            )}
          </div>
          <button
            type="button"
            className="service-catalog-card__order"
            onClick={openOrder}
            aria-label={`${t('Open')} ${t(service.serviceName)} ${t('order page')}`}
          >
            <ArrowRight size={19} aria-hidden="true" />
          </button>
        </footer>
      </div>
    </article>
  );
}
