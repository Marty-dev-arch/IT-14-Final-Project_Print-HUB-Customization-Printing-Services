import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CtaBanner } from '../../components/CtaBanner';
import { FilterTabs, type FilterTabItem } from '../../components/FilterTabs';
import { ScrollReveal } from '../../components/ScrollReveal';
import { ServiceArtwork } from '../../components/ServiceArtwork';
import { StudioModal } from '../../components/StudioModal';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { PRINT_GUIDES, type GuideCategory, type PrintGuide } from '../../data/guides';
import { apiUrl, fetchWithTimeout } from '../../lib/api';

type FilterTab = 'All Blog' | GuideCategory;

const BLOG_TABS: readonly FilterTabItem<FilterTab>[] = [
  { id: 'All Blog', label: 'All blog' },
  { id: 'Design', label: 'Design' },
  { id: 'Printing', label: 'Printing' },
  { id: 'Keepsakes', label: 'Keepsakes' },
];

type BlogPhoto = { id: string; imageUrl: string; caption: string; altText: string };
type BlogPostOverride = {
  postId: string;
  title: string | null;
  category: GuideCategory | null;
  readTime: string | null;
  summary: string | null;
  imageUrl: string | null;
  photoAlt: string | null;
  photoCaption: string | null;
  imageHidden: boolean;
  isCustom: boolean;
  serviceId: string | null;
  points: string[];
  deleted: boolean;
};

export function BlogPage() {
  const { t } = useLanguage();
  const { services, openInquiryChat, isAuthenticated, openSignInPrompt } = useAppStore();
  const [activeTab, setActiveTab] = useState<FilterTab>('All Blog');
  const [selectedGuide, setSelectedGuide] = useState<PrintGuide | null>(null);
  const [studioPhotos, setStudioPhotos] = useState<BlogPhoto[]>([]);
  const [guides, setGuides] = useState<PrintGuide[]>([...PRINT_GUIDES]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchWithTimeout(apiUrl('/api/blog-photos'), { signal: controller.signal, credentials: 'omit' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Blog photos are unavailable.');
        const payload = await response.json() as { photos?: BlogPhoto[] };
        setStudioPhotos(Array.isArray(payload.photos) ? payload.photos : []);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchWithTimeout(apiUrl('/api/blog-posts'), { signal: controller.signal, credentials: 'omit', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Blog posts are unavailable.');
        const payload = await response.json() as { overrides?: BlogPostOverride[] };
        const overrides = new Map((Array.isArray(payload.overrides) ? payload.overrides : []).map((item) => [item.postId, item]));
        const builtInGuides = PRINT_GUIDES.flatMap((guide) => {
          const override = overrides.get(guide.id);
          if (override?.deleted || override?.isCustom) return [];
          return [{
            ...guide,
            title: override?.title ?? guide.title,
            category: override?.category ?? guide.category,
            readTime: override?.readTime ?? guide.readTime,
            summary: override?.summary ?? guide.summary,
            photoSrc: override?.imageHidden ? undefined : override?.imageUrl ?? guide.photoSrc,
            photoAlt: override?.photoAlt ?? guide.photoAlt,
            photoCaption: override?.photoCaption ?? undefined,
          }];
        });
        const customGuides: PrintGuide[] = (Array.isArray(payload.overrides) ? payload.overrides : [])
          .filter((post) => post.isCustom && !post.deleted && post.title && post.category && post.serviceId)
          .map((post) => ({
            id: post.postId,
            title: post.title!,
            category: post.category!,
            readTime: post.readTime ?? '3 minutes',
            summary: post.summary ?? '',
            serviceId: post.serviceId!,
            photoSrc: post.imageHidden ? undefined : post.imageUrl ?? undefined,
            photoAlt: post.photoAlt ?? '',
            photoCaption: post.photoCaption ?? undefined,
            points: Array.isArray(post.points) ? post.points : [],
          }));
        setGuides([...builtInGuides, ...customGuides]);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      });
    return () => controller.abort();
  }, []);

  const visibleGuides =
    activeTab === 'All Blog'
      ? guides
      : guides.filter((guide) => guide.category === activeTab);

  function openGuide(guide: PrintGuide) {
    if (!isAuthenticated) {
      openSignInPrompt();
      return;
    }
    setSelectedGuide(guide);
  }

  function closeGuide() {
    setSelectedGuide(null);
  }

  return (
    <div>
      <div className="py-14 sm:py-16 lg:py-[4.375rem]">
        <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
          <div className="printula-rise mx-auto max-w-xl text-center">
            <h1 className="heading-style-h1">
              {t('Insights from the print studio')}
            </h1>

            <FilterTabs
              tabs={BLOG_TABS}
              active={activeTab}
              onChange={setActiveTab}
              ariaLabel={t('Filter print guides by topic')}
              className="printula-rise printula-delay-1 mt-7 justify-center"
            />
          </div>

          {studioPhotos.length > 0 && (
            <section aria-labelledby="studio-photos-heading" className="mt-10">
              <h2 id="studio-photos-heading" className="heading-style-h4">{t('From the print studio')}</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {studioPhotos.map((photo) => (
                  <figure key={photo.id} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)]">
                    <div className="aspect-[4/3] overflow-hidden bg-white">
                      <img src={photo.imageUrl} alt={photo.altText || ''} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    </div>
                    {photo.caption && <figcaption className="px-4 py-3 text-sm leading-5 text-[var(--ink-muted)]">{photo.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          )}

          <ScrollReveal>
            <div className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {visibleGuides.map((guide, idx) => {
                const service = services.find((item) => item.id === guide.serviceId);
                return (
                  <ScrollReveal key={guide.id} delayMs={(idx % 3) * 70}>
                    <article className="group flex flex-col">
                      <button
                        type="button"
                        onClick={() => openGuide(guide)}
                        className="text-left cursor-pointer"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] transition-colors group-hover:border-[#BAE6FD]">
                          {guide.photoSrc ? (
                            <img
                              src={guide.photoSrc}
                              alt={t(guide.photoAlt ?? guide.title)}
                              loading="lazy"
                              decoding="async"
                              className="printula-card-media h-full w-full object-cover"
                            />
                          ) : (
                            <div className="printula-card-media flex h-full w-full items-center justify-center p-4">
                              <ServiceArtwork
                                serviceId={guide.serviceId}
                                pastelHex={service?.pastelHex}
                              />
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex items-center gap-2 text-xs">
                          <span className="rounded-md border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-1 font-medium text-[var(--ink-muted)] transition-colors group-hover:border-[#BAE6FD] group-hover:bg-[#38BDF8] group-hover:text-black">
                            {guide.category}
                          </span>
                        </div>

                        <h2 className="heading-style-h6 mt-3 group-hover:underline">
                          {t(guide.title)}
                        </h2>
                        {guide.photoSrc && guide.photoCaption && <p className="mt-2 text-sm leading-5 text-[var(--ink-muted)]">{t(guide.photoCaption)}</p>}
                      </button>
                    </article>
                  </ScrollReveal>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </div>

      <ScrollReveal>
        <CtaBanner />
      </ScrollReveal>

      {/* Print Guide Modal */}
      <StudioModal
        open={Boolean(selectedGuide)}
        onClose={closeGuide}
        title={selectedGuide?.title ? t(selectedGuide.title) : t('Print Guide')}
        variant="drawer"
        widthClass="max-w-[32rem]"
        footer={
          selectedGuide && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const sid = selectedGuide.serviceId;
                  closeGuide();
                  openInquiryChat(sid);
                }}
                className="btn-lime-clean flex-1"
              >
                {t('Inquire About ')}{t(services.find((service) => service.id === selectedGuide.serviceId)?.serviceName ?? 'Service')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={closeGuide} className="btn-printula-soft">
                {t('Close')}
              </button>
            </div>
          )
        }
      >
        {selectedGuide && (
          <div className="space-y-4">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]">
              {selectedGuide.photoSrc ? (
                <img
                  src={selectedGuide.photoSrc}
                  alt={t(selectedGuide.photoAlt ?? selectedGuide.title)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-4">
                  <ServiceArtwork
                    serviceId={selectedGuide.serviceId}
                    pastelHex={services.find((service) => service.id === selectedGuide.serviceId)?.pastelHex}
                  />
                </div>
              )}
            </div>

            <span className="inline-block rounded-md border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)]">
              {t(selectedGuide.category)}
            </span>

            {selectedGuide.photoSrc && selectedGuide.photoCaption && <p className="text-sm leading-5 text-[var(--ink-muted)]">{t(selectedGuide.photoCaption)}</p>}

            <p className="text-base leading-6 text-[var(--ink-muted)]">
              {t(selectedGuide.summary)}
            </p>

            <ul className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-4 text-sm text-black">
              {selectedGuide.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 leading-6">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" aria-hidden="true" />
                  <span>{t(point)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </StudioModal>
    </div>
  );
}
