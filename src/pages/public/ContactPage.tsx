import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ReviewSlider } from '../../components/ReviewSlider';
import { ScrollReveal } from '../../components/ScrollReveal';
import { useAppStore } from '../../context/AppStoreContext';
import { SHOP_EMAIL, SHOP_LOCATION, SHOP_PHONE } from '../../data/services';

const CONTACT_CARDS = [
  {
    id: 'phone',
    label: 'Give us a call',
    value: SHOP_PHONE,
    icon: Phone,
  },
  {
    id: 'email',
    label: 'Send us Email',
    value: SHOP_EMAIL,
    icon: Mail,
  },
  {
    id: 'address',
    label: 'Our Location',
    value: SHOP_LOCATION,
    icon: MapPin,
  },
] as const;

export function ContactPage() {
  const { t } = useLanguage();
  const { openInquiryChat } = useAppStore();
  return (
    <div>
      <section className="py-14 sm:py-16 lg:py-[4.375rem]">
        <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
          {/* Contact page studio banner */}
          <div className="printula-rise flex flex-col gap-5 md:flex-row md:items-start">
            <div className="overflow-hidden rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] h-48 sm:h-56 md:h-[16rem] md:flex-1">
              <img
                src="/rjhub-shop-exterior.jpg"
                alt="RJ Print HUB storefront in Purok 4, Andili, Mawab, Davao de Oro"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Printula Bottom Split: Contact Info Cards on Left, Overlapping Form Card on Right */}
          <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-12 lg:items-start lg:gap-14">
            <div className="lg:col-span-5">
              <h1 className="heading-style-h2 printula-rise">{t('Contact Us')}</h1>
              <p className="text-size-regular printula-rise printula-delay-1 mt-4 max-w-sm">
                {t('Visit our print studio in Mawab or message us directly.')}
              </p>

              <div className="mt-8 space-y-4">
                {CONTACT_CARDS.map((card, idx) => {
                  const Icon = card.icon;
                  return (
                    <ScrollReveal key={card.id} delayMs={idx * 70}>
                      <div className="group flex items-center justify-between gap-4 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] p-5 transition-colors duration-200 hover:border-[#BAE6FD]">
                        <div className="flex items-center gap-4 min-w-0">
                          <span className="inline-flex h-[3.125rem] w-[3.125rem] shrink-0 items-center justify-center rounded-[10px] bg-[var(--line)] text-black transition-colors duration-200 group-hover:bg-[#38BDF8]">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-size-small">{t(card.label)}</p>
                            <p className="text-size-regular is-black-900 mt-1 break-words">
                              {card.value}
                            </p>
                          </div>
                        </div>
                        <span
                          className="inline-flex h-[1.875rem] w-[1.875rem] shrink-0 items-center justify-center rounded-[10px] bg-[var(--line)] text-black transition-colors duration-200 group-hover:bg-[#38BDF8]"
                          aria-hidden="true"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                      </div>
                    </ScrollReveal>
                  );
                })}
              </div>
            </div>

            <div className="printula-scale-in printula-delay-2 relative z-10 flex items-center justify-center lg:col-span-7 lg:-mt-20">
              <button
                type="button"
                onClick={() => openInquiryChat()}
                className="btn-printula inline-flex min-h-12 items-center gap-2"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                {t('Message Us')}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <ReviewSlider />
    </div>
  );
}
