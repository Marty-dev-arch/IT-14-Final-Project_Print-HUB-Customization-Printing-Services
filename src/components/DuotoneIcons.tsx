import type { SVGAttributes } from 'react';

type IconProps = SVGAttributes<SVGSVGElement>;

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function DuotoneBellIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3a1.5 1.5 0 0 1 1.5 1.5v.3A5.5 5.5 0 0 1 17.5 10v3.8l1.4 2.1a.8.8 0 0 1-.66 1.25H5.76a.8.8 0 0 1-.66-1.25L6.5 13.8V10a5.5 5.5 0 0 1 4-5.2v-.3A1.5 1.5 0 0 1 12 3Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M9.8 19.6a2.4 2.4 0 0 0 4.4 0" />
    </svg>
  );
}

export function DuotoneHeartIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base} {...props}>
      <path d="M12 20.4s-7.5-4.7-9.2-9.2C1.6 8.1 3.7 4.8 7.1 4.5c2-.2 3.8.8 4.9 2.4 1.1-1.6 2.9-2.6 4.9-2.4 3.4.3 5.5 3.6 4.3 6.7-1.7 4.5-9.2 9.2-9.2 9.2Z" fill="currentColor" fillOpacity={filled ? 1 : 0.2} />
    </svg>
  );
}

export function DuotoneClockIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M12 7.5V12l3 1.8" />
    </svg>
  );
}

export function DuotoneMapPinIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 21s-6.5-5.3-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.7 12 21 12 21Z" fill="currentColor" fillOpacity={0.2} />
      <circle cx="12" cy="10.5" r="2.3" />
    </svg>
  );
}

export function DuotoneHomeIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10.5 12 4l8 6.5V19a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 19v-8.5Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M9.5 20.8v-5.2a2.5 2.5 0 0 1 5 0v5.2" />
    </svg>
  );
}

export function DuotonePrinterIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6.5 9V4.5h11V9" />
      <rect x="3.5" y="9" width="17" height="7.5" rx="2" fill="currentColor" fillOpacity={0.2} />
      <path d="M6.5 14.5h11v5h-11z" fill="white" />
      <path d="M6.5 14.5h11v5h-11z" />
    </svg>
  );
}

export function DuotoneBookIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16.5H6.5A2.5 2.5 0 0 0 4 22V5.5Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v16.5h5.5A2.5 2.5 0 0 1 20 22V5.5Z" />
    </svg>
  );
}

export function DuotoneInfoIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M12 11v5" />
      <circle cx="12" cy="8" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DuotonePhoneIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6.2 4.5h3.2l1.4 3.6-1.9 1.4a11 11 0 0 0 5.6 5.6l1.4-1.9 3.6 1.4v3.2a1.7 1.7 0 0 1-1.9 1.7A14.5 14.5 0 0 1 4.5 6.4 1.7 1.7 0 0 1 6.2 4.5Z" fill="currentColor" fillOpacity={0.2} />
    </svg>
  );
}

export function DuotoneWarningIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M12 8v4.5" />
      <circle cx="12" cy="16" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DuotoneShoppingBagIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5.5 8.5h13l-1 11.2a1.5 1.5 0 0 1-1.5 1.3H8a1.5 1.5 0 0 1-1.5-1.3L5.5 8.5Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M9 8.5V6.5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function DuotoneClipboardCheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="4.5" width="14" height="16" rx="2" fill="currentColor" fillOpacity={0.2} />
      <path d="M9 4.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 4.5v1H9v-1Z" />
      <path d="m9.2 13 2 2 3.8-4" />
    </svg>
  );
}

export function DuotoneCheckCheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.16} stroke="none" />
      <path d="m4.5 12.5 3.5 3.5 6.5-7" />
      <path d="m11 15.5 1.5 1.5 7-7.5" />
    </svg>
  );
}
