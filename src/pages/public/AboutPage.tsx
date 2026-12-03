import { Link } from 'react-router-dom';
import { ArrowRight, Eye, Gem, Target } from 'lucide-react';
import { CtaBanner } from '../../components/CtaBanner';
import { AboutShopMap } from '../../components/AboutShopMap';
import { ScrollReveal } from '../../components/ScrollReveal';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { SHOP_LOCATION } from '../../data/services';

const VALUE_ITEMS = [
  'Integrity',
  'Customer Focus',
  'Reliability',
  'Craftsmanship',
  'Responsibility',
  'Excellence',
] as const;

export function AboutPage() {
  const { t } = useLanguage();
  const { openInquiryChat, publicInquiryCount } = useAppStore();
  const studioStats = [
    { value: '2023', label: 'Started in Mawab' },
    { value: '3 Years', label: 'Years Experience' },
    { value: String(publicInquiryCount), label: 'Requests Received' },
    { value: '3', label: 'Skilled Members' },
  ] as const;

  return (
    <div>
      {/* About hero with the shop's map location */}
      <section className="bg-[var(--paper)] py-14 sm:py-16 lg:py-[4.375rem]">
        <div className="mx-auto grid max-w-[75rem] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-14">
          <div className="lg:col-span-5">
            <h1 className="heading-style-h1 printula-rise">
             {t('Transforming ideas into printed perfection.')}
            </h1>

            <p className="text-size-regular printula-rise printula-delay-1 mt-5 max-w-md">
              {t('Local printing and customization studio in ')}{SHOP_LOCATION}.
            </p>

            <div className="printula-rise printula-delay-2 mt-8">
              <button type="button" onClick={() => openInquiryChat()} className="btn-printula">
                {t('Explore Services')}
              </button>
            </div>
          </div>

          <div className="printula-scale-in printula-delay-2 min-w-0 lg:col-span-7">
            <AboutShopMap />
          </div>
        </div>
      </section>

      {/* Printula 4-Column Lime-Divider Stats Bar */}
      <ScrollReveal>
        <section aria-label={t('Studio milestones')} className="bg-[var(--paper)] py-10 sm:py-14">
          <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
            <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
              {studioStats.map((stat) => (
                <div key={stat.label} className="flex items-stretch gap-5 py-2">
                  <span className="w-[2px] shrink-0 bg-[#38BDF8]" aria-hidden="true" />
                  <div>
                    <p className="text-3xl font-semibold tracking-tight text-black sm:text-4xl tabular-nums">
                      {t(stat.value)}
                    </p>
                    <p className="mt-1.5 text-sm text-[var(--ink-muted)]">{t(stat.label)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Studio Story Split (Two real shop photos only — third picture removed) */}
      <ScrollReveal delayMs={60}>
        <section className="py-14 sm:py-16 lg:py-[4.375rem]">
        <div className="mx-auto grid max-w-[75rem] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-14">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)]">
              <img
                src="/rjhub-shop-exterior.jpg"
                alt="RJ Print HUB storefront in Purok 4, Andili, Mawab, Davao de Oro"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)]">
              <img
                src="/rjhub-shop-interior.jpg"
                alt="Inside RJ Print HUB workstation in Andili, Mawab"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <h2 className="heading-style-h2">
              {t('Rooted in ')}{SHOP_LOCATION}
            </h2>
            <p className="text-size-regular mt-4 max-w-lg">
              {t('Founded as a neighborhood startup in 2023, our 3-family member shop handles everyday document printing, lamination, souvenirs, magnets, laser engraving, and custom mugs with personal care.')}
            </p>
            <div className="mt-7">
              <Link to="/services" className="btn-printula">
                {t('Explore Services')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
        </section>
      </ScrollReveal>

      {/* Value / Mission / Vision */}
      <ScrollReveal delayMs={80}>
        <section className="py-14 sm:py-16 lg:py-[4.375rem]">
        <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
          <h2 className="heading-style-h2 mx-auto max-w-lg text-center">
            {t('Driven by purpose, powered by vision')}
          </h2>

          <div className="mt-12 grid gap-6 md:grid-cols-3 md:items-stretch">
            <ScrollReveal delayMs={0} className="h-full">
              <div className="flex h-full flex-col items-center px-6 py-10 text-center">
                <Gem className="h-14 w-14 text-black stroke-[1.5]" aria-hidden="true" />
                <h3 className="heading-style-h5 mt-7">{t('Value')}</h3>
                <div className="my-5 h-px w-56 max-w-full bg-[var(--line)]" />
                <ul className="grid grid-cols-2 gap-x-8 gap-y-3 text-left text-sm text-[var(--ink-muted)]">
                  {VALUE_ITEMS.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-muted)]" aria-hidden="true" />
                      {t(item)}
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={70} className="h-full">
              <div className="flex h-full flex-col items-center rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-8 py-12 text-center">
                <Target className="h-14 w-14 text-black stroke-[1.5]" aria-hidden="true" />
                <h3 className="heading-style-h5 mt-7">{t('Mission')}</h3>
                <div className="my-5 h-px w-56 max-w-full bg-[var(--line)]" />
                <p className="text-size-small max-w-xs">
                  {t('Deliver reliable custom prints and keepsakes through clear communication and careful craft for every local inquiry.')}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={140} className="h-full">
              <div className="flex h-full flex-col items-center px-6 py-10 text-center">
                <Eye className="h-14 w-14 text-black stroke-[1.5]" aria-hidden="true" />
                <h3 className="heading-style-h5 mt-7">{t('Vision')}</h3>
                <div className="my-5 h-px w-56 max-w-full bg-[var(--line)]" />
                <p className="text-size-small max-w-xs">
                  {t("Grow as Mawab's trusted printing partner where community events, schools, and families bring ideas to print.")}
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
        </section>
      </ScrollReveal>

      <ScrollReveal delayMs={60}>
        <CtaBanner />
      </ScrollReveal>
    </div>
  );
}
