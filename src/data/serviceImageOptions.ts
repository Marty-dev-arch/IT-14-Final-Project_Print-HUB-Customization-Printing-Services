import type { ServiceImageOption, ServiceItem } from '../types/domain';
import { KEYCHAIN_SIZE_OPTIONS } from './keychainSizeOptions';
import { LASER_ENGRAVING_ITEMS } from './laserEngravingItems';
import { DEFAULT_MAGNET_STYLES } from './magnetStyleOptions';
import { MUG_PACKAGING_OPTIONS } from './mugPackagingOptions';
import { SINTRA_BOARD_SIZE_ITEMS } from './sintraBoardSizeOptions';

export const IMAGE_OPTION_FIELD_BY_SERVICE: Readonly<Record<string, string>> = {
  'mug-customization': 'mugPackaging',
  'custom-keychains': 'keychainDimensions',
  'laser-engraving': 'engravingItem',
  'sintra-board': 'boardSize',
  'refrigerator-magnets': 'magnetStyle',
};

function defaultUnitPrice(service: ServiceItem): number {
  if (typeof service.basePricePhp === 'number' && Number.isFinite(service.basePricePhp)) return service.basePricePhp;
  const amount = /([\d,]+(?:\.\d{1,2})?)/.exec(service.pricePhp)?.[1];
  return amount ? Number(amount.replace(/,/g, '')) || 0 : 0;
}

export function createDefaultServiceImageOptions(service: ServiceItem): ServiceImageOption[] {
  const fieldKey = IMAGE_OPTION_FIELD_BY_SERVICE[service.id];
  if (!fieldKey) return [];
  if (service.id === 'mug-customization') return MUG_PACKAGING_OPTIONS.map((option) => ({
    id: option.value,
    fieldKey,
    label: option.title,
    pricePhp: option.pricePhp,
    imageSrc: option.image,
    defaultImageSrc: option.image,
  }));
  if (service.id === 'custom-keychains') return KEYCHAIN_SIZE_OPTIONS.map((option, index) => ({
    id: `keychain-${index + 1}`,
    fieldKey,
    label: option.value,
    pricePhp: defaultUnitPrice(service),
    imageSrc: option.image,
    defaultImageSrc: option.image,
  }));
  if (service.id === 'laser-engraving') return LASER_ENGRAVING_ITEMS.map((item) => {
    const imageSrc = service.engravingItemImages?.[item.value] || item.image;
    return { id: `engraving-${item.value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, fieldKey, label: item.value, pricePhp: defaultUnitPrice(service), imageSrc, defaultImageSrc: item.image };
  });
  if (service.id === 'refrigerator-magnets') {
    const imageSrc = service.imageSrc || '/services/refrigerator-magnets.jpg';
    return DEFAULT_MAGNET_STYLES.map((label, index) => ({
      id: `magnet-style-${index + 1}`,
      fieldKey,
      label,
      pricePhp: defaultUnitPrice(service),
      imageSrc,
      defaultImageSrc: imageSrc,
    }));
  }
  return SINTRA_BOARD_SIZE_ITEMS.map((item, index) => {
    const imageSrc = service.sintraBoardSizeImages?.[item.value] || item.image;
    return { id: `board-${index + 1}`, fieldKey, label: item.value, pricePhp: defaultUnitPrice(service), imageSrc, defaultImageSrc: item.image };
  });
}

export function getServiceImageOptions(service: ServiceItem | undefined, fieldKey: string): ServiceImageOption[] {
  if (!service) return [];
  const configured = service.imageOptions?.filter((option) => option.fieldKey === fieldKey);
  return configured?.length
    ? configured
    : createDefaultServiceImageOptions(service).filter((option) => option.fieldKey === fieldKey);
}

export function getSelectedServiceImageOption(service: ServiceItem | undefined, fieldKey: string, label: string | undefined) {
  return getServiceImageOptions(service, fieldKey).find((option) => option.label === label);
}
