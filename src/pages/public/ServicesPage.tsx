import { useMemo, useState } from 'react';
import { Heart, Search, X } from 'lucide-react';
import { ScrollReveal } from '../../components/ScrollReveal';
import { ServiceCatalogCard } from '../../components/ServiceCatalogCard';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import type { ServiceCategory } from '../../types/domain';
import './services-page.css';

type ServiceFilter = 'all' | 'favorites';
type CategoryFilter = ServiceCategory | 'all';

const FIRST_ROW_ORDER = [
  'document-printing',
  'sintra-board',
  'mug-customization',
  'custom-keychains',
];

export function ServicesPage() {
  const { t } = useLanguage();
  const { services, favoriteServiceIds } = useAppStore();
  const [filter, setFilter] = useState<ServiceFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const orderedServices = useMemo(() => {
    const ranks = new Map(FIRST_ROW_ORDER.map((serviceId, index) => [serviceId, index]));
    return [...services].sort((first, second) =>
      (ranks.get(first.id) ?? Number.MAX_SAFE_INTEGER) - (ranks.get(second.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [services]);

  const categories = useMemo(() => {
    const byId = new Map<ServiceCategory, string>();
    orderedServices.forEach((service) => {
      if (!byId.has(service.category)) byId.set(service.category, service.categoryLabel);
    });
    return [...byId.entries()].map(([id, label]) => ({ id, label }));
  }, [orderedServices]);

  const visibleServices = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return orderedServices.filter((service) => {
      if (filter === 'favorites' && !favoriteServiceIds.includes(service.id)) return false;
      if (categoryFilter !== 'all' && service.category !== categoryFilter) return false;
      if (!query) return true;
      const searchable = [
        service.serviceName,
        service.categoryLabel,
        service.description,
        service.sizeNote,
        service.pricePhp,
        t(service.serviceName),
        t(service.categoryLabel),
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return searchable.includes(query);
    });
  }, [categoryFilter, favoriteServiceIds, filter, orderedServices, searchQuery, t]);

  const physicalServices = visibleServices.filter((service) => service.category === 'physical-services');
  const otherServices = visibleServices.filter((service) => service.category !== 'physical-services');
  const renderServiceGrid = (items: typeof visibleServices) => (
    <div className="what-we-print-grid">
      {items.map((service, index) => (
        <ScrollReveal key={service.id} delayMs={(index % 4) * 45} className="what-we-print-grid__item">
          <ServiceCatalogCard service={service} />
        </ScrollReveal>
      ))}
    </div>
  );

  return (
    <main className="what-we-print-page">
      <section className="what-we-print-section" aria-labelledby="what-we-print-title">
        <div className="what-we-print-container">
          <header className="what-we-print-header">
            <div className="what-we-print-intro">
              <p className="what-we-print-eyebrow">{t('WHAT WE PRINT')}</p>
              <h1 id="what-we-print-title">{t('A good idea, in any format.')}</h1>
              <p className="what-we-print-description">
                {t('From the page to the perfect little gift, find the print that fits what you have in mind.')}
              </p>
            </div>
          </header>

          <section className="what-we-print-finder" aria-label={t('Find a service')}>
            <label className="what-we-print-search">
              <Search size={20} aria-hidden="true" />
              <span className="sr-only">{t('Search services')}</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t('Search by service, size, or product')}
                autoComplete="off"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('Clear search')}
                  title={t('Clear search')}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              )}
            </label>
            <div className="what-we-print-filters" role="group" aria-label={t('Filter services')}>
              <button
                type="button"
                className={filter === 'all' ? 'is-selected' : ''}
                onClick={() => setFilter('all')}
                aria-label={t('All services')}
                aria-pressed={filter === 'all'}
              >
                <span className="what-we-print-filter-desktop-label" aria-hidden="true">{t('All services')}</span>
                <span className="what-we-print-filter-mobile-label" aria-hidden="true">{t('All')}</span>
              </button>
              <button
                type="button"
                className={filter === 'favorites' ? 'is-selected' : ''}
                onClick={() => setFilter('favorites')}
                aria-label={`${t('Favorites')}: ${favoriteServiceIds.length}`}
                aria-pressed={filter === 'favorites'}
              >
                <Heart size={15} aria-hidden="true" />
                <span className="what-we-print-filter-favorites-label" aria-hidden="true">{t('Favorites')}</span>
                <span className="what-we-print-favorites-count" aria-hidden="true">{favoriteServiceIds.length}</span>
              </button>
            </div>
          </section>

          <nav className="what-we-print-category-nav" aria-label={t('Service categories')}>
            <div className="what-we-print-category-list" role="group">
              <button
                type="button"
                className={categoryFilter === 'all' ? 'is-selected' : ''}
                onClick={() => setCategoryFilter('all')}
                aria-pressed={categoryFilter === 'all'}
              >
                {t('All')}
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={categoryFilter === category.id ? 'is-selected' : ''}
                  onClick={() => setCategoryFilter(category.id)}
                  aria-pressed={categoryFilter === category.id}
                >
                  {t(category.label)}
                </button>
              ))}
            </div>
          </nav>

          <p className="what-we-print-result-count" aria-live="polite">
            {t('Showing')} <strong>{visibleServices.length}</strong> {t(visibleServices.length === 1 ? 'service' : 'services')}
          </p>

          {visibleServices.length === 0 ? (
            <div className="what-we-print-empty" role="status">
              <span className="what-we-print-empty__icon"><Heart size={21} aria-hidden="true" /></span>
              <h2>{t(filter === 'favorites' && favoriteServiceIds.length === 0 ? 'No favorites saved yet' : 'No services found')}</h2>
              <p>{t(filter === 'favorites' && favoriteServiceIds.length === 0 ? 'Tap the heart on any service card to keep it here for later.' : 'Try a different search or category.')}</p>
              <button
                type="button"
                onClick={() => { setFilter('all'); setCategoryFilter('all'); setSearchQuery(''); }}
              >
                {t('Clear filters')}
              </button>
            </div>
          ) : (
            <>
              {otherServices.length > 0 && renderServiceGrid(otherServices)}
              {physicalServices.length > 0 && (
                <section className="mt-14 border-t border-[#DCE8ED] pt-10" aria-labelledby="physical-services-title">
                  <header className="mb-6 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#568298]">{t('In-person services')}</p>
                    <h2 id="physical-services-title" className="mt-2 text-2xl font-bold tracking-tight text-[#17242b] sm:text-3xl">
                      {t('Physical Service')}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-[#687b84]">
                      {t('Bring documents, photos, or your own T-shirt to the shop for these services.')}
                    </p>
                  </header>
                  {renderServiceGrid(physicalServices)}
                </section>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
