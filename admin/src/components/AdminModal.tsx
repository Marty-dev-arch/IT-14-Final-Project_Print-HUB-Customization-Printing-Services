import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type AdminModalProps = {
  children: ReactNode;
  className?: string;
  role?: 'dialog' | 'alertdialog';
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  ariaLabel?: string;
  onBackdropClick?: () => void;
  zIndex?: number;
  backdropColor?: string;
  scrollMode?: 'overlay' | 'contained';
};

let activeAdminModalCount = 0;
let previousBodyOverflow = '';
let previousRootOverflow = '';

/** Shared full-viewport layer for admin dialogs, with background scroll locked. */
export function AdminModal({
  children,
  className = '',
  role = 'dialog',
  ariaLabelledBy,
  ariaDescribedBy,
  ariaLabel,
  onBackdropClick,
  zIndex = 150,
  backdropColor = 'rgba(21, 33, 39, 0.45)',
  scrollMode = 'overlay',
}: AdminModalProps) {
  useEffect(() => {
    if (activeAdminModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      previousRootOverflow = document.documentElement.style.overflow;
    }
    activeAdminModalCount += 1;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      activeAdminModalCount = Math.max(0, activeAdminModalCount - 1);
      if (activeAdminModalCount === 0) {
        document.body.style.overflow = previousBodyOverflow;
        document.documentElement.style.overflow = previousRootOverflow;
      }
    };
  }, []);

  return createPortal(
    <div
      role={role}
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-label={ariaLabel}
      className={`fixed inset-0 flex items-center justify-center ${scrollMode === 'contained' ? 'overflow-hidden overscroll-none p-2 sm:p-4' : 'overflow-y-auto overscroll-contain p-4'} ${className}`}
      style={{ zIndex }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBackdropClick?.();
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 backdrop-blur-sm"
        style={{ backgroundColor: backdropColor }}
        onMouseDown={(event) => {
          event.stopPropagation();
          onBackdropClick?.();
        }}
      />
      <div className="pointer-events-none relative z-10 flex min-h-0 w-full min-w-0 items-center justify-center [&>*]:pointer-events-auto">
        {children}
      </div>
    </div>,
    document.body,
  );
}
