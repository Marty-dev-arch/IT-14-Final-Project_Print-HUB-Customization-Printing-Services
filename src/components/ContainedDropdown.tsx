import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface ContainedDropdownOption {
  value: string;
  label: string;
}

interface ContainedDropdownProps {
  id?: string;
  name?: string;
  value: string;
  options: ReadonlyArray<ContainedDropdownOption>;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  className?: string;
}

export function ContainedDropdown({
  id,
  name,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  disabled = false,
  invalid = false,
  required = false,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  className,
}: ContainedDropdownProps) {
  const generatedId = useId();
  const triggerId = id ?? `contained-dropdown-${generatedId}`;
  const listboxId = `${triggerId}-options`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties | null>(null);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const width = Math.min(rect.width, Math.max(0, viewportWidth - 24));
      const left = Math.max(12, Math.min(rect.left, viewportWidth - width - 12));
      const spaceBelow = viewportHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const opensAbove = spaceBelow < 200 && spaceAbove > spaceBelow;
      const availableHeight = Math.max(88, (opensAbove ? spaceAbove : spaceBelow) - 8);
      const maxHeight = Math.min(288, availableHeight);
      const top = opensAbove
        ? Math.max(12, rect.top - maxHeight - 6)
        : Math.min(rect.bottom + 6, viewportHeight - maxHeight - 12);

      setPopoverStyle({ position: 'fixed', top, left, width, maxHeight, zIndex: 1000 });
    };

    const handleOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || listboxRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      triggerRef.current?.focus();
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('pointerdown', handleOutsidePointer, true);
    document.addEventListener('keydown', handleEscape, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', handleOutsidePointer, true);
      document.removeEventListener('keydown', handleEscape, true);
    };
  }, [isOpen]);

  const isPositioned = Boolean(popoverStyle);
  useEffect(() => {
    if (isOpen && isPositioned) optionRefs.current[activeIndex]?.focus();
  }, [activeIndex, isOpen, isPositioned]);

  const openAt = (index: number) => {
    if (options.length === 0) return;
    setActiveIndex(Math.max(0, Math.min(options.length - 1, index)));
    setIsOpen(true);
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openAt(selectedIndex >= 0 ? selectedIndex : 0);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (isOpen) setIsOpen(false);
      else openAt(selectedIndex >= 0 ? selectedIndex : 0);
    }
  };

  const handleOptionKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | undefined;
    if (event.key === 'ArrowDown') nextIndex = (index + 1) % options.length;
    else if (event.key === 'ArrowUp') nextIndex = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = options.length - 1;
    else if (event.key === 'Tab') setIsOpen(false);
    if (nextIndex !== undefined) {
      event.preventDefault();
      setActiveIndex(nextIndex);
    }
  };

  const chooseOption = (option: ContainedDropdownOption) => {
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const triggerClass = className ?? 'h-11 w-full rounded-[10px] border border-[#DCDCDC] bg-white px-4 py-2 text-sm text-[#303030]';

  return (
    <div ref={rootRef} className="relative min-w-0 w-full">
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-required={required}
        aria-invalid={invalid}
        disabled={disabled}
        onClick={() => isOpen ? setIsOpen(false) : openAt(selectedIndex >= 0 ? selectedIndex : 0)}
        onKeyDown={handleTriggerKeyDown}
        className={`${triggerClass} flex min-w-0 items-center justify-between gap-3 text-left outline-none transition-[border-color,box-shadow] focus-visible:border-[#0799bf] focus-visible:ring-2 focus-visible:ring-[#0799bf]/20 disabled:cursor-not-allowed disabled:opacity-60 ${invalid ? 'border-[#C8004B] focus-visible:border-[#C8004B] focus-visible:ring-[#C8004B]/15' : ''}`}
      >
        <span className={`min-w-0 flex-1 truncate ${selectedOption ? '' : 'text-[#7A8990]'}`}>
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-[#536F79] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && popoverStyle && typeof document !== 'undefined' && createPortal(
        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={ariaLabelledBy || triggerId}
          className="overflow-y-auto overscroll-contain rounded-xl border border-[#DCE7EB] bg-white p-1.5 shadow-[0_14px_36px_rgba(24,55,69,0.18)]"
          style={popoverStyle}
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <button
                key={`${option.value}-${index}`}
                ref={(element) => { optionRefs.current[index] = element; }}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => chooseOption(option)}
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 whitespace-normal break-words rounded-lg px-3.5 py-2 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#159ac0] ${selected ? 'bg-[#E7F7FC] font-semibold text-[#087fa1]' : 'text-[#536b75] hover:bg-[#F4F9FA]'}`}
              >
                <span className="min-w-0 flex-1">{option.label}</span>
                {selected && <Check size={16} aria-hidden="true" className="shrink-0" />}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
