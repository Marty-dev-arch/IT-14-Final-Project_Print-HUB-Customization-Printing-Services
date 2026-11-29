import { useLanguage } from '../context/LanguageContext';

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div role="group" aria-label={t('Choose language')} className="inline-flex shrink-0 items-center rounded-lg border border-[var(--line)] bg-[var(--surface-soft)] p-1">
      <button
        type="button"
        lang="en"
        aria-label="English"
        title="English"
        aria-pressed={language === 'en'}
        onClick={() => setLanguage('en')}
        className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${language === 'en' ? 'bg-white text-black shadow-sm' : 'text-[var(--ink-muted)] hover:text-black'}`}
      >
        EN
      </button>
      <button
        type="button"
        lang="tl-PH"
        aria-label="Tagalog"
        title="Tagalog"
        aria-pressed={language === 'tl'}
        onClick={() => setLanguage('tl')}
        className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${language === 'tl' ? 'bg-white text-black shadow-sm' : 'text-[var(--ink-muted)] hover:text-black'}`}
      >
        TL
      </button>
    </div>
  );
}
