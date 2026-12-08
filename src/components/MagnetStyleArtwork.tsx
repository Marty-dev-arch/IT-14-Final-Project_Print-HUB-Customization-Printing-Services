import { useState } from 'react';

interface MagnetStyleArtworkProps {
  styleName: string;
  variantIndex?: number;
  className?: string;
}

function getMagnetVariant(styleName: string, index: number): 'acrylic' | 'flexible' | 'custom' {
  const normalized = styleName.toLowerCase();
  if (/custom|die.?cut|shape/.test(normalized)) return 'custom';
  if (/flexible|sheet|ordinary/.test(normalized)) return 'flexible';
  return index === 1 ? 'flexible' : index > 1 ? 'custom' : 'acrylic';
}

export function MagnetStyleArtwork({ styleName, variantIndex = 0, className = '' }: MagnetStyleArtworkProps) {
  const variant = getMagnetVariant(styleName, variantIndex);

  return (
    <svg
      viewBox="0 0 320 240"
      className={`h-full w-full ${className}`}
      role="img"
      aria-label={`${styleName} magnet preview`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="320" height="240" fill="#F4FAFC" />
      <ellipse cx="160" cy="202" rx="105" ry="14" fill="#173B4A" fillOpacity=".12" />
      {variant === 'acrylic' ? (
        <g transform="rotate(-5 160 120)">
          <rect x="61" y="42" width="201" height="145" rx="20" fill="#C8D5DA" />
          <rect x="53" y="34" width="201" height="145" rx="20" fill="#FFFFFF" stroke="#B5D3DE" strokeWidth="8" />
          <rect x="66" y="47" width="175" height="119" rx="12" fill="#8DD8E8" />
          <circle cx="103" cy="84" r="27" fill="#FFD56A" />
          <path d="M66 138c28-31 48-25 69-3 23-35 63-32 106 3v28H66z" fill="#55A77D" />
          <path d="M78 53h130" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" strokeOpacity=".78" />
          <circle cx="220" cy="59" r="6" fill="#FFFFFF" fillOpacity=".8" />
        </g>
      ) : variant === 'flexible' ? (
        <g transform="rotate(4 160 120)">
          <rect x="75" y="51" width="183" height="143" rx="15" fill="#354F5C" />
          <path d="M66 42h183a13 13 0 0 1 13 13v122a13 13 0 0 1-13 13H66z" fill="#44A9C2" stroke="#FFFFFF" strokeWidth="8" />
          <path d="M66 42h183a13 13 0 0 1 13 13v29H66z" fill="#287C97" />
          <path d="M223 161h39v29h-26a13 13 0 0 1-13-13z" fill="#D4F0F5" />
          <circle cx="112" cy="112" r="25" fill="#F9D36B" />
          <path d="M81 156c21-28 50-31 70-4 20-27 48-29 78-3v18H81z" fill="#D9F0DA" />
          <path d="M85 54h119" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeOpacity=".6" />
        </g>
      ) : (
        <g transform="rotate(-3 160 120)">
          <path d="m160 30 31 33 45-10-5 45 35 29-38 24-4 46-44-13-36 28-24-39-45-4 13-43-28-36 39-23 6-45 42 13z" fill="#FFFFFF" stroke="#B5D3DE" strokeWidth="8" strokeLinejoin="round" />
          <path d="m160 43 25 27 36-8-4 36 29 23-31 19-4 37-36-11-30 23-20-32-37-3 10-35-23-30 32-19 5-36 35 11z" fill="#7663E8" />
          <circle cx="145" cy="104" r="20" fill="#FFE077" />
          <path d="M111 153c17-24 39-27 55-3 18-24 39-24 63-2v20h-118z" fill="#71C9D2" />
          <path d="M104 82h24" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeOpacity=".76" />
        </g>
      )}
    </svg>
  );
}

interface MagnetStyleImagePreviewProps extends MagnetStyleArtworkProps {
  imageSrc?: string;
  defaultImageSrc?: string;
}

export function MagnetStyleImagePreview({ styleName, variantIndex = 0, className = '', imageSrc, defaultImageSrc }: MagnetStyleImagePreviewProps) {
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  if (imageSrc && imageSrc !== defaultImageSrc && failedImageSrc !== imageSrc) {
    return <img src={imageSrc} alt={`${styleName} magnet preview`} className={`h-full w-full object-contain ${className}`} onError={() => setFailedImageSrc(imageSrc)} />;
  }
  return <MagnetStyleArtwork styleName={styleName} variantIndex={variantIndex} className={className} />;
}
