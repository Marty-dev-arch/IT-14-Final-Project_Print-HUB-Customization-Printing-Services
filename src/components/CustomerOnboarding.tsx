import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { useLanguage, type SiteLanguage } from '../context/LanguageContext';
import { isValidPhPhone, sanitizePhPhone } from '../lib/validation';

type OnboardingStep = 'language' | 'phone';

export function CustomerOnboarding() {
  const { customerSession, customerLoginVersion, saveCustomerOnboarding, saveCustomerPhoneNumber } = useAppStore();
  const { language, setLanguage, t } = useLanguage();
  const [step, setStep] = useState<OnboardingStep>('language');
  const [selectedLanguage, setSelectedLanguage] = useState<SiteLanguage>(language);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const shouldAskForPhone = Boolean(customerSession && !isValidPhPhone(customerSession.phoneNumber ?? ''));
  const isPhoneReminder = Boolean(
    customerSession
    && customerLoginVersion > 0
    && customerSession.onboardingCompletedAt !== null
    && shouldAskForPhone,
  );
  const shouldShow = Boolean(customerSession && (customerSession.onboardingCompletedAt === null || isPhoneReminder) && !isDismissed);

  useEffect(() => {
    if (!customerSession) {
      setIsDismissed(false);
      return;
    }
    const onboardingIncomplete = customerSession.onboardingCompletedAt === null;
    const showPhoneReminder = customerLoginVersion > 0 && !onboardingIncomplete && shouldAskForPhone;
    if (!onboardingIncomplete && !showPhoneReminder) {
      setIsDismissed(false);
      return;
    }
    setStep(showPhoneReminder
      ? 'phone'
      : shouldAskForPhone && customerSession.preferredLanguage ? 'phone' : 'language');
    setSelectedLanguage(customerSession.preferredLanguage ?? language);
    setPhoneNumber(customerSession.phoneNumber ?? '');
    setError('');
    setIsDismissed(false);
  }, [customerSession?.email, customerSession?.onboardingCompletedAt, customerSession?.phoneNumber, customerSession?.preferredLanguage, customerLoginVersion]);

  if (!shouldShow || !customerSession) return null;

  async function saveLanguage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      await saveCustomerOnboarding({ preferredLanguage: selectedLanguage });
      setLanguage(selectedLanguage);
      if (shouldAskForPhone) setStep('phone');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save your onboarding details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  async function savePhoneNumber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const preferredLanguage = customerSession?.preferredLanguage ?? selectedLanguage;
    const cleanedPhone = sanitizePhPhone(phoneNumber);
    if (!isValidPhPhone(cleanedPhone)) {
      setError('Enter an 11-digit Philippine mobile number starting with 09.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      if (customerSession?.onboardingCompletedAt === null) {
        await saveCustomerOnboarding({ preferredLanguage, phoneNumber: cleanedPhone });
      } else {
        await saveCustomerPhoneNumber(cleanedPhone);
      }
      setLanguage(preferredLanguage);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : isPhoneReminder ? 'Unable to save your phone number. Please try again.' : 'Unable to save your onboarding details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  const formSubmit = step === 'language' ? saveLanguage : savePhoneNumber;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/45 p-4 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-onboarding-title"
        className="relative my-auto w-full max-w-md rounded-2xl border border-[#DCE8ED] bg-white p-5 shadow-2xl sm:p-7"
      >
        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          aria-label={t(isPhoneReminder ? 'Close phone reminder' : 'Close onboarding')}
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-[#607078] transition-colors hover:bg-[#F1F7F9] hover:text-[#17252b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf]"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="pr-10">
          <p className="text-xs font-semibold uppercase tracking-[.12em] text-[#078caf]">
            {t(isPhoneReminder
              ? 'Step 1 of 1'
              : shouldAskForPhone
              ? step === 'language' ? 'Step 1 of 2' : 'Step 2 of 2'
              : 'Step 1 of 1')}
          </p>
          <h2 id="customer-onboarding-title" className="mt-2 text-xl font-bold tracking-tight text-[#17252b] sm:text-2xl">
            {t(step === 'language' ? 'Which language do you prefer?' : 'Add your phone number')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#65747b]">
            {t(step === 'language'
              ? 'Choose the language for the website interface.'
              : isPhoneReminder
                ? 'Your account is missing a phone number. Add one so we can contact you about your requests.'
                : 'Enter your Philippine mobile number to finish setting up your account.')}
          </p>
        </div>

        <form onSubmit={formSubmit} className="mt-6 space-y-4">
          {step === 'language' ? (
            <div role="radiogroup" aria-label={t('Choose language')} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['en', 'tl'] as const).map((option) => {
                const label = option === 'en' ? 'English' : 'Tagalog';
                const selected = selectedLanguage === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    lang={option === 'tl' ? 'tl-PH' : 'en'}
                    onClick={() => setSelectedLanguage(option)}
                    className={`min-h-14 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] ${selected ? 'border-[#0799bf] bg-[#EAF8FC] text-[#087fa1]' : 'border-[#DCE3E6] bg-white text-[#26343a] hover:border-[#9ccbd9] hover:bg-[#F8FCFD]'}`}
                  >
                    {t(label)}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <label htmlFor="customer-onboarding-phone" className="mb-1.5 block text-sm font-semibold text-[#26343a]">
                {t('Phone number')}
              </label>
              <input
                id="customer-onboarding-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={11}
                value={phoneNumber}
                onChange={(event) => {
                  setPhoneNumber(sanitizePhPhone(event.target.value));
                  setError('');
                }}
                placeholder="09XX XXX XXXX"
                aria-invalid={Boolean(error && !isValidPhPhone(phoneNumber))}
                aria-describedby={error ? 'customer-onboarding-error' : 'customer-onboarding-phone-help'}
                className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#17252b] outline-none transition-colors placeholder:text-[#9AA7AD] focus:border-[#0799bf] focus:ring-2 focus:ring-[#0799bf]/15 ${error && !isValidPhPhone(phoneNumber) ? 'border-[#C8004B]' : 'border-[#DCE3E6]'}`}
              />
              <p id="customer-onboarding-phone-help" className="mt-2 text-xs text-[#718087]">
                {t('Use an 11-digit Philippine mobile number starting with 09.')}
              </p>
            </div>
          )}

          {error && (
            <p id="customer-onboarding-error" role="alert" className="rounded-lg bg-[#FFF1F3] px-3 py-2 text-sm font-medium text-[#A3003D]">
              {t(error)}
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#35B9DF] px-5 text-sm font-semibold text-[#10262d] transition-colors hover:bg-[#20a9d1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087fa1] disabled:cursor-wait disabled:opacity-65"
          >
            {t(isSaving ? 'Saving...' : step === 'language' ? 'Continue' : isPhoneReminder ? 'Save phone number' : 'Save and finish')}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="mt-2 min-h-11 w-full rounded-full px-4 text-sm font-medium text-[#65747b] transition-colors hover:bg-[#F1F7F9] hover:text-[#17252b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf]"
        >
          {t('Do this later')}
        </button>
      </section>
    </div>
  );
}
