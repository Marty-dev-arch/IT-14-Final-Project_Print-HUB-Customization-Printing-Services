export const LASER_ENGRAVING_ITEMS = [
  {
    value: 'Wooden Hair Brush',
    image: '/products/laser-engraving-hair-brush.svg',
    placementOptions: ['Brush back', 'Handle'],
  },
  {
    value: 'Wooden Pen',
    image: '/products/laser-engraving-wooden-pen.svg',
    placementOptions: ['Pen barrel', 'Clip side'],
  },
  {
    value: 'Wooden Fan',
    image: '/products/laser-engraving-wooden-fan.svg',
    placementOptions: ['Fan panels', 'Handle'],
  },
] as const;

export type LaserEngravingItemValue = (typeof LASER_ENGRAVING_ITEMS)[number]['value'];

export function getLaserEngravingItem(value: string) {
  return LASER_ENGRAVING_ITEMS.find((item) => item.value === value) ?? LASER_ENGRAVING_ITEMS[0];
}
