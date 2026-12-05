import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function DuotoneHomeIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10.5 12 4l8 6.5V19a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 19v-8.5Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M9.5 20.8v-5.2a2.5 2.5 0 0 1 5 0v5.2" />
    </svg>
  );
}

export function DuotoneMessageIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 6.8A2.8 2.8 0 0 1 6.8 4h10.4A2.8 2.8 0 0 1 20 6.8v7.4A2.8 2.8 0 0 1 17.2 17H9l-4.2 3.2A.5.5 0 0 1 4 19.8V6.8Z" fill="currentColor" fillOpacity={0.2} />
      <circle cx="8.8" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15.2" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DuotoneClientsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9.5" cy="8" r="3.4" fill="currentColor" fillOpacity={0.2} />
      <path d="M3.5 19.5c0-3.1 2.7-5.2 6-5.2s6 2.1 6 5.2" fill="currentColor" fillOpacity={0.2} />
      <path d="M16.5 5.6a2.7 2.7 0 0 1 0 5.2" />
      <path d="M18.2 14.8c2 .6 3.3 2.1 3.3 4.7" />
    </svg>
  );
}

export function DuotoneReceiptIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 3.5h14v17l-2.3-1.6-2.3 1.6L12 18.9l-2.4 1.6-2.3-1.6L5 20.5v-17Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5" />
    </svg>
  );
}

export function DuotoneBellIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3a1.5 1.5 0 0 1 1.5 1.5v.3A5.5 5.5 0 0 1 17.5 10v3.8l1.4 2.1a.8.8 0 0 1-.66 1.25H5.76a.8.8 0 0 1-.66-1.25L6.5 13.8V10a5.5 5.5 0 0 1 4-5.2v-.3A1.5 1.5 0 0 1 12 3Z" fill="currentColor" fillOpacity={0.2} />
      <path d="M9.8 19.6a2.4 2.4 0 0 0 4.4 0" />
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

export function DuotoneWrenchIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4.2 16.8a1.6 1.6 0 0 0 2.3 2.3l4.7-4.7a4.5 4.5 0 0 0 5.8-5.8l-2.4 2.4-2.3-2.3 2.4-2.4Z" fill="currentColor" fillOpacity={0.2} />
    </svg>
  );
}

export function DuotoneImagesIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" fill="currentColor" fillOpacity={0.2} />
      <circle cx="8.5" cy="9.5" r="1.4" fill="currentColor" stroke="none" />
      <path d="m5.5 17 4.2-4.2a1.2 1.2 0 0 1 1.7 0L14 15.4l2-2a1.2 1.2 0 0 1 1.7 0L19.5 15" />
    </svg>
  );
}

export function DuotoneUsersIcon(props: IconProps) {
  return <DuotoneClientsIcon {...props} />;
}

export function DuotoneSettingsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity={0.2} />
      <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
    </svg>
  );
}

export function DuotoneHelpCircleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M9.6 9.4a2.5 2.5 0 0 1 4.7.8c0 1.6-2.3 2.1-2.3 3.3" />
      <circle cx="12" cy="16.8" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DuotoneLogOutIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M9 4.5H5.8A1.8 1.8 0 0 0 4 6.3v11.4a1.8 1.8 0 0 0 1.8 1.8H9" fill="currentColor" fillOpacity={0.2} />
      <path d="M15.5 16.5 20 12l-4.5-4.5M20 12H9.5" />
    </svg>
  );
}

export function DuotoneSearchIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10.8" cy="10.8" r="6.5" fill="currentColor" fillOpacity={0.2} />
      <path d="m15.6 15.6 4.4 4.4" />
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
