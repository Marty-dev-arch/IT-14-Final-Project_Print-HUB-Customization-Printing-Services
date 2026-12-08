export const SINTRA_BOARD_SIZE_ITEMS = [
  { value: 'A4 Sintra Board Stand', image: '/products/sintra-board-a4-stand.jpg' },
  { value: 'A4 Sintra Board Box', image: '/products/sintra-board-a4-box.jpg' },
  { value: 'A3 Sintra Board Box', image: '/products/sintra-board-a3-box.jpg' },
] as const;

export type SintraBoardSizeValue = (typeof SINTRA_BOARD_SIZE_ITEMS)[number]['value'];

export function getSintraBoardSizeImage(
  size: string,
  imageOverrides?: Readonly<Record<string, string>>,
  fallback = '/services/sintra-board.jpg',
): string {
  const configuredImage = imageOverrides?.[size];
  if (configuredImage) return configuredImage;
  return SINTRA_BOARD_SIZE_ITEMS.find((item) => item.value === size)?.image ?? fallback;
}
