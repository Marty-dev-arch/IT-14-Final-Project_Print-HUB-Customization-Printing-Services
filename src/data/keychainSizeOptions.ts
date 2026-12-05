export const KEYCHAIN_SIZE_OPTIONS = [
  { value: '3.3 × 8.3 cm', image: '/services/custom-keychains.jpg' },
  { value: '3.6 × 6.2 cm', image: '/blog/custom-keychains.jpg' },
] as const;

export type KeychainSizeValue = (typeof KEYCHAIN_SIZE_OPTIONS)[number]['value'];

export function getKeychainSizeOption(value: string) {
  return KEYCHAIN_SIZE_OPTIONS.find((option) => option.value === value) ?? KEYCHAIN_SIZE_OPTIONS[0];
}
