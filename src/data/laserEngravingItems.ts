export const LASER_ENGRAVING_ITEMS = [
  {
    value: 'Wooden Hair Brush',
    image: '/products/laser-engraving-hair-brush.jpg',
    placementOptions: ['Brush back', 'Handle'],
  },
  {
    value: 'Wooden Pen',
    image: '/products/laser-engraving-wooden-pen.jpg',
    placementOptions: ['Pen barrel', 'Clip side'],
  },
  {
    value: 'Wooden Fan',
    image: '/products/laser-engraving-wooden-fan.jpg',
    placementOptions: ['Fan panels', 'Handle'],
  },
] as const;

export type LaserEngravingItemValue = (typeof LASER_ENGRAVING_ITEMS)[number]['value'];

export function getLaserEngravingItems(imageOverrides?: Readonly<Record<string, string>>) {
  return LASER_ENGRAVING_ITEMS.map((item) => ({
    ...item,
    image: imageOverrides?.[item.value] || item.image,
  }));
}

export function getLaserEngravingItem(value: string, imageOverrides?: Readonly<Record<string, string>>) {
  const item = LASER_ENGRAVING_ITEMS.find((candidate) => candidate.value === value) ?? LASER_ENGRAVING_ITEMS[0];
  return { ...item, image: imageOverrides?.[item.value] || item.image };
}
