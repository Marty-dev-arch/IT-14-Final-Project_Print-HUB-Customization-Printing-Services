import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface StudioModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  titleNode?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
  variant?: 'drawer' | 'dialog';
  ariaLabel?: string;
}

export function StudioModal({
  open,
  onClose,
  title,
  titleNode,
  children,
  footer,
  widthClass,
  variant = 'drawer',
  ariaLabel,
}: StudioModalProps) {
  const headingId = useId();

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isDrawer = variant === 'drawer';

  const modalNode = (
    <div
      className={`fixed inset-0 z-[80] ${
        isDrawer
          ? 'flex items-end justify-end sm:items-stretch'
          : 'flex items-end justify-center p-0 sm:items-center sm:p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : headingId}
    >
      <div
        className="fixed inset-0 bg-black/40 modal-backdrop-enter"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={
          isDrawer
            ? `relative z-10 flex max-h-[calc(100dvh-2rem)] sm:max-h-[100dvh] sm:h-[100dvh] w-full ${widthClass ?? 'sm:max-w-[28rem]'} flex-col overflow-hidden rounded-t-2xl sm:rounded-none bg-white shadow-2xl modal-drawer-enter`
            : `relative z-10 flex max-h-[calc(100dvh-2rem)] w-full sm:w-[min(34rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl page-enter`
        }
      >
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b border-[#EAEAEA] bg-white px-5 py-4 sm:px-6 sm:py-5">
          {titleNode ?? (
            <h2
              id={headingId}
              className="text-xl font-semibold tracking-[-0.02em] text-black sm:text-2xl"
            >
              {title}
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EFEFEF] text-black transition-colors hover:bg-[#E2E2E2] cursor-pointer"
          >
            <X className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">{children}</div>

        {footer && (
          <div className="sticky bottom-0 z-10 shrink-0 border-t border-[#EAEAEA] bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }

  return modalNode;
}
