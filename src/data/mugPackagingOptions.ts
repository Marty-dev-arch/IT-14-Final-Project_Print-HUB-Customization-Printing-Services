export const MUG_PACKAGING_OPTIONS = [
  { value: 'no-box', title: 'No Box', pricePhp: 120, image: '/products/mug-no-box.png' },
  { value: 'with-box', title: 'With Box', pricePhp: 150, image: '/products/mug-with-box.jpg' },
] as const;

export type MugPackagingOptionValue = (typeof MUG_PACKAGING_OPTIONS)[number]['value'];

export function getMugPackagingOption(value: MugPackagingOptionValue) {
  return MUG_PACKAGING_OPTIONS.find((option) => option.value === value) ?? MUG_PACKAGING_OPTIONS[0];
}
