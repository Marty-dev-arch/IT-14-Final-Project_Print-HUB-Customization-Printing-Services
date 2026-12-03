export interface UnderlineTabOption<T extends string> {
  id: T;
  label: string;
}

export function UnderlineTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
}: {
  tabs: ReadonlyArray<UnderlineTabOption<T>>;
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-6 border-b border-[#DCE8ED]"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`-mb-px border-b-2 pb-2.5 text-sm transition-colors cursor-pointer ${
              isActive
                ? 'border-[#0799bf] font-semibold text-[#151515]'
                : 'border-transparent font-medium text-[#667982] hover:border-[#BFEAF4] hover:text-[#151515]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function TablePaginationFooter({
  page,
  totalPages,
  onPrev,
  onNext,
}: {
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-[#DCE8ED] px-5 py-3.5 text-xs text-[#667982]">
      <span className="font-medium tabular-nums">
        Page {page} of {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={onPrev}
          className="rounded-lg border border-[#DCE8ED] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#152127] transition-colors hover:border-[#0799bf] hover:bg-[#F5FAFC] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={onNext}
          className="rounded-lg border border-[#DCE8ED] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#152127] transition-colors hover:border-[#0799bf] hover:bg-[#F5FAFC] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
}
