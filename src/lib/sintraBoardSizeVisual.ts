export interface SintraBoardSizeVisual {
  aspectRatio: string;
  previewHeightPercent: number;
  thumbnailHeightPx: number;
}

export function getSintraBoardSizeVisual(size: string): SintraBoardSizeVisual {
  const normalized = size.toLowerCase().replace(/\s/g, '').replace(/×/g, 'x');
  if (normalized.includes('a3')) {
    return { aspectRatio: '210 / 297', previewHeightPercent: 92, thumbnailHeightPx: 60 };
  }
  if (normalized.includes('8x10')) {
    return { aspectRatio: '4 / 5', previewHeightPercent: 72, thumbnailHeightPx: 48 };
  }
  if (normalized.includes('a4')) {
    return { aspectRatio: '210 / 297', previewHeightPercent: 78, thumbnailHeightPx: 52 };
  }
  return { aspectRatio: '210 / 297', previewHeightPercent: 82, thumbnailHeightPx: 54 };
}
