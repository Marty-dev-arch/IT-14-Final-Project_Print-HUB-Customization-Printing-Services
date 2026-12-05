import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Section {
  heading: string;
  paragraphs: string[];
}

function NarrowEditorialPage({
  title,
  lastUpdated,
  draftNote,
  sections,
}: {
  title: string;
  lastUpdated: string;
  draftNote?: string;
  sections: Section[];
}) {
  return (
    <article className="mx-auto max-w-[640px] px-4 py-12 sm:px-6 sm:py-16">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#525252] transition-colors hover:text-black"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </Link>

      <p className="mt-6 text-sm text-[#676767]">{lastUpdated}</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-[-0.03em] text-[#151515] sm:text-5xl">
        {title}
      </h1>

      {draftNote && (
        <p className="mt-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3 text-sm text-[#525252]">
          {draftNote}
        </p>
      )}

      <div className="mt-10 space-y-8">
        {sections.map((section, idx) => (
          <section key={section.heading} className="space-y-2.5">
            <h2 className="text-lg font-semibold tracking-[-0.01em] text-[#151515]">
              {idx + 1}. {section.heading}
            </h2>
            {section.paragraphs.map((text) => (
              <p key={text} className="text-base leading-7 text-[#525252]">
                {text}
              </p>
            ))}
          </section>
        ))}
      </div>
    </article>
  );
}

export function TermsPage() {
  return (
    <NarrowEditorialPage
      title="Terms of use"
      lastUpdated="Last updated November 2026"
      draftNote="Draft terms for owner review before final publication."
      sections={[
        {
          heading: 'Inquiries and order requests',
          paragraphs: [
            'Print HUB (RJ Print HUB) accepts custom printing, lamination, souvenir, magnet, laser engraving, and mug order requests online.',
            'Prices shown on service pages are starting estimates. Final pricing depends on paper stock, size, quantity, and finishing confirmed with the shop.',
          ],
        },
        {
          heading: 'Artwork confirmation',
          paragraphs: [
            'Interactive previews on this site help you visualize placement. Our team reviews every uploaded file and sends final layout confirmation before printing or engraving begins.',
            'You confirm that you have the right to print or engrave any photos, logos, or text you submit.',
          ],
        },
        {
          heading: 'Payment and reservation fees',
          paragraphs: [
            'Custom and bulk orders may require a reservation deposit before production starts. Payment details and balances are settled directly with RJ Print HUB upon confirmation or pickup.',
          ],
        },
        {
          heading: 'Pickup, delivery, and cancellations',
          paragraphs: [
            'Completed orders are available for pickup at Purok 4, Andili, Mawab, Davao de Oro, or local delivery where arranged.',
            'Orders may be cancelled or revised before production starts. Once printing or engraving has begun on personalized items, deposits cover material and setup costs.',
          ],
        },
      ]}
    />
  );
}

export function PrivacyPage() {
  return (
    <NarrowEditorialPage
      title="Privacy policy"
      lastUpdated="Last updated November 2026"
      draftNote="Draft privacy notice aligned with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173) for owner review."
      sections={[
        {
          heading: 'Information we collect',
          paragraphs: [
            'When you sign in or submit an order request, we collect your name, email address, mobile number, delivery or pickup address (if provided), and any artwork files or notes you attach.',
          ],
        },
        {
          heading: 'How we use your information',
          paragraphs: [
            'We use your information strictly to prepare print quotes, confirm layouts, fulfill your printing or engraving orders, and notify you of status updates.',
            'We do not sell or rent your personal data or uploaded artwork to third parties.',
          ],
        },
        {
          heading: 'Your rights under RA 10173',
          paragraphs: [
            'Under the Philippine Data Privacy Act of 2012, you have the right to access, correct, or request deletion of your personal information and uploaded artwork files held by RJ Print HUB.',
          ],
        },
        {
          heading: 'Data retention and contact',
          paragraphs: [
            'Order records and uploaded artwork are retained only as long as needed to fulfill orders, support reorders, and meet shop bookkeeping requirements. Contact the shop in Purok 4, Andili, Mawab, Davao de Oro for any privacy request.',
          ],
        },
      ]}
    />
  );
}

export function FaqPage() {
  return (
    <NarrowEditorialPage
      title="Frequently asked questions"
      lastUpdated="Last updated November 2026"
      sections={[
        {
          heading: 'How do I place a custom print request?',
          paragraphs: [
            'Choose a service from the catalog, select your preferred size or quantity, upload your artwork if you have it, and submit your request. Our team will message you to confirm the layout and total price.',
          ],
        },
        {
          heading: 'What file formats work best for printing?',
          paragraphs: [
            'High-resolution PNG, JPG, or WEBP files (at least 300 DPI at print size) give the sharpest results for mugs, keychains, magnets, and Sintra boards. PDF files work best for document printing.',
          ],
        },
        {
          heading: 'Do I pay online before the shop confirms?',
          paragraphs: [
            'No automatic online charge happens when you submit a request. We confirm availability, final pricing, and any reservation fee with you in chat first.',
          ],
        },
        {
          heading: 'Where do I pick up my finished order?',
          paragraphs: [
            'Orders are prepared at RJ Print HUB in Purok 4, Andili, Mawab, Davao de Oro, open Monday to Sunday from 7:00 AM to 8:00 PM.',
          ],
        },
      ]}
    />
  );
}

export function HowItWorksPage() {
  return (
    <NarrowEditorialPage
      title="How it works"
      lastUpdated="Last updated November 2026"
      sections={[
        {
          heading: 'Choose your service',
          paragraphs: [
            'Browse document printing, lamination, Sintra boards, custom mugs, keychains, magnets, or laser-engraved bamboo items and pick the format that fits your project.',
          ],
        },
        {
          heading: 'Preview and send your request',
          paragraphs: [
            'Upload your design or enter engraving text, pick your preferred date, and submit your request. No payment is collected until the shop reviews your details.',
          ],
        },
        {
          heading: 'Confirm layout and pick up',
          paragraphs: [
            'Our family team confirms your layout, price, and turnaround time via inquiry chat. Track your request status anytime in View request until it is ready for pickup or local delivery.',
          ],
        },
      ]}
    />
  );
}
