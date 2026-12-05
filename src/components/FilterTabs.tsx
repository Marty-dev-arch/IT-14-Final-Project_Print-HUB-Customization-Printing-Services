import { useLanguage } from '../context/LanguageContext';

export interface FilterTabItem<T extends string> {
  id: T;
  label: string;
}

interface FilterTabsProps<T extends string> {
  tabs: ReadonlyArray<FilterTabItem<T>>;
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
}

export function FilterTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
  className = '',
}: FilterTabsProps<T>) {
  const { t } = useLanguage();

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => {
        const isSelected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(tab.id)}
            className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
              isSelected
                ? 'border-transparent bg-[#38BDF8] text-black'
                : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:border-[#BAE6FD] hover:text-black'
            }`}
          >
            {t(tab.label)}
          </button>
        );
      })}
    </div>
  );
}
