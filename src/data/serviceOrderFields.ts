import type { ServiceItem, ServiceOrderField } from '../types/domain';
import { LASER_ENGRAVING_ITEMS } from './laserEngravingItems';
import { DEFAULT_MAGNET_STYLES } from './magnetStyleOptions';
import { getServiceImageOptions } from './serviceImageOptions';
export type { ServiceOrderField, ServiceOrderFieldKind } from '../types/domain';

const select = (key: string, label: string, options: string[], defaultValue?: string): ServiceOrderField => ({
  key,
  label,
  kind: 'select',
  options,
  required: true,
  ...(defaultValue ? { defaultValue } : {}),
});

const text = (key: string, label: string, placeholder: string, required = false): ServiceOrderField => ({
  key,
  label,
  kind: 'text',
  placeholder,
  required,
});

const textarea = (key: string, label: string, placeholder: string, required = false): ServiceOrderField => ({
  key,
  label,
  kind: 'textarea',
  placeholder,
  required,
});

const artworkNotes = (label: string, placeholder: string): ServiceOrderField => ({
  ...textarea('artworkDetails', label, placeholder, true),
  requiredWithoutArtwork: true,
  helperText: 'Enter these details or attach a file or image.',
});

function isPreferredDateField(field: Pick<ServiceOrderField, 'key' | 'label'>) {
  return field.key === 'preferredDate' || field.label.trim().toLowerCase().startsWith('preferred date');
}

const mugPackagingField: ServiceOrderField = {
  key: 'mugPackaging',
  label: 'Mug Packaging',
  kind: 'select',
  options: ['No Box', 'With Box'],
  defaultValue: 'No Box',
  required: true,
};

function withArtworkUpload(fields: ServiceOrderField[], service: ServiceItem): ServiceOrderField[] {
  const isDocumentPrint = service.id === 'document-printing';
  const artworkIsRequired = service.id !== 'souvenir-making';
  if (fields.some((field) => field.kind === 'artwork')) return fields.map((field) => field.kind === 'artwork'
    ? {
        ...field,
        ...(isDocumentPrint ? { key: 'artworkUpload', label: 'Upload File or Image', artworkAccept: 'documents-and-images' as const } : { artworkAccept: field.artworkAccept ?? 'images' }),
        required: artworkIsRequired,
        requiredWithoutArtwork: false,
        condition: undefined,
        maxFileSizeMb: field.maxFileSizeMb ?? 5,
      }
    : field);
  return [...fields, {
    key: 'artworkUpload',
    label: isDocumentPrint ? 'Upload File or Image' : 'Upload Photo / Design',
    kind: 'artwork',
    required: artworkIsRequired,
    artworkAccept: isDocumentPrint ? 'documents-and-images' : 'images',
    maxFileSizeMb: 5,
    helperText: isDocumentPrint
      ? 'PDF, DOC, DOCX, TXT, JPG, PNG, WEBP, GIF, AVIF, or BMP.'
      : 'JPG, PNG, WEBP, GIF, AVIF, or BMP.',
  }];
}

function completeLegacyFields(service: ServiceItem, fields: ServiceOrderField[]): ServiceOrderField[] {
  let normalized = fields;
  normalized = normalized.map((field) => ({
    ...field,
    required: Boolean(field.required),
    ...(field.key === 'calendarYear' ? { validation: field.validation ?? 'calendar-year', maxLength: field.maxLength ?? 4 } : {}),
  }));
  if (service.id === 'mug-customization') {
    const configuredPackagingField = normalized.find((field) => field.key === mugPackagingField.key);
    const options = getServiceImageOptions(service, 'mugPackaging').map((option) => option.label);
    const packagingField = {
      ...(configuredPackagingField ?? mugPackagingField),
      options,
      defaultValue: options.includes(configuredPackagingField?.defaultValue ?? '') ? configuredPackagingField?.defaultValue : options[0],
    };
    normalized = [packagingField, ...normalized.filter((field) => field.key !== mugPackagingField.key)];
  }
  return withArtworkUpload(normalized.filter((field) => !isPreferredDateField(field)), service);
}

function withSintraBoardFields(service: ServiceItem): ServiceOrderField[] {
  const configuredFields = service.orderFields ?? [];
  const configuredBoardSize = configuredFields.find((field) => field.key === 'boardSize' && field.kind === 'select');
  const boardSizeOptions: string[] = getServiceImageOptions(service, 'boardSize').map((option) => option.label);
  const boardSizeField: ServiceOrderField = {
    ...(configuredBoardSize ?? {}),
    key: 'boardSize',
    label: 'Board size',
    kind: 'select',
    options: boardSizeOptions,
    required: true,
    defaultValue: configuredBoardSize?.defaultValue && boardSizeOptions.includes(configuredBoardSize.defaultValue)
      ? configuredBoardSize.defaultValue
      : boardSizeOptions[0],
  };
  const remainingFields = configuredFields.filter((field) =>
    field.key !== 'boardSize'
      && field.key !== 'boardThickness'
      && field.key !== 'holographicFinish'
      && !['board thickness', 'holographic finish'].includes(field.label.trim().toLowerCase())
      && !isPreferredDateField(field),
  );
  const orientationField = remainingFields.find((field) => field.key === 'orientation')
    ?? select('orientation', 'Orientation', ['Portrait', 'Landscape']);
  const followingFields = remainingFields.length
    ? remainingFields.filter((field) => field.key !== 'orientation')
    : [artworkNotes('Artwork or display details', 'Describe the artwork, text, or display use.')];
  return completeLegacyFields(service, [boardSizeField, orientationField, ...followingFields]);
}

function withDocumentPrintFields(service: ServiceItem): ServiceOrderField[] {
  const configuredFields = service.orderFields ?? [];
  const managedKeys = new Set([
    'printSize', 'colorMode', 'customColorDetails', 'printSides', 'paperType',
    'pageCount', 'coloredPageCount', 'numberOfCopies', 'artworkDetails', 'artworkUpload',
  ]);
  const additionalFields = configuredFields.filter((field) =>
    !managedKeys.has(field.key) && field.kind !== 'artwork' && !isPreferredDateField(field),
  );
  const configuredNotes = configuredFields.find((field) => field.key === 'artworkDetails' && field.kind === 'textarea');
  const fields: ServiceOrderField[] = [
    select('paperType', 'Paper Type', ['A2', 'A4', 'A3', 'Short', 'Long']),
    { key: 'pageCount', label: 'How many pages?', kind: 'number', placeholder: 'Enter the total number of pages.', required: true, min: 1, max: 9999, validation: 'positive-whole-number' },
    { key: 'coloredPageCount', label: 'How many of those pages are colored?', kind: 'number', placeholder: 'Enter 0 if none are colored.', required: true, min: 0, max: 9999, validation: 'whole-number' },
    { key: 'numberOfCopies', label: 'Number of copies', kind: 'number', placeholder: 'Enter the number of copies.', required: true, min: 1, max: 999, validation: 'positive-whole-number' },
    ...additionalFields,
    {
      ...(configuredNotes ?? textarea('artworkDetails', 'Instruction (Optional)', 'Describe any optional details about the pages or photos to print.')),
      label: 'Instruction (Optional)',
      required: false,
      requiredWithoutArtwork: false,
      condition: undefined,
      helperText: 'Add any optional notes for your print job.',
    },
  ];
  return withArtworkUpload(fields, service);
}

function withKeychainFields(service: ServiceItem): ServiceOrderField[] {
  const configuredFields = (service.orderFields ?? []).filter((field) =>
    field.key !== 'keychainStyle' && field.label.trim().toLowerCase() !== 'keychain style',
  );
  const configuredSize = configuredFields.find((field) => field.key === 'keychainDimensions');
  const sizeOptions: string[] = getServiceImageOptions(service, 'keychainDimensions').map((option) => option.label);
  const sizeField: ServiceOrderField = {
    ...(configuredSize ?? {}),
    key: 'keychainDimensions',
    label: 'Keychain size',
    kind: 'select',
    options: sizeOptions,
    defaultValue: configuredSize?.defaultValue && sizeOptions.includes(configuredSize.defaultValue as (typeof sizeOptions)[number])
      ? configuredSize.defaultValue
      : sizeOptions[0],
    required: true,
  };
  const fields: ServiceOrderField[] = configuredFields.length
    ? configuredSize
      ? configuredFields.map((field) => field.key === 'keychainDimensions' ? sizeField : field).filter((field) => !isPreferredDateField(field))
      : [...configuredFields.filter((field) => !isPreferredDateField(field)), sizeField]
    : [
        sizeField,
        select('printSides', 'Printed sides', ['Front only', 'Front and back']),
        artworkNotes('Artwork or personalization details', 'Add names, text, colors, or front/back design notes.'),
      ];

  return completeLegacyFields(service, fields);
}

function withLaserEngravingFields(service: ServiceItem): ServiceOrderField[] {
  const configuredFields = service.orderFields ?? [];
  const itemOptions: string[] = getServiceImageOptions(service, 'engravingItem').map((option) => option.label);
  const configuredItem = configuredFields.find((field) => field.key === 'engravingItem');
  const configuredPlacement = configuredFields.find((field) => field.key === 'engravingPlacement');
  const itemField: ServiceOrderField = {
    ...(configuredItem ?? {}),
    key: 'engravingItem',
    label: 'Item to engrave',
    kind: 'select',
    options: itemOptions,
    defaultValue: configuredItem?.defaultValue && itemOptions.includes(configuredItem.defaultValue)
      ? configuredItem.defaultValue
      : itemOptions[0],
    required: true,
    requiredWithoutArtwork: false,
    condition: undefined,
  };
  const defaultPlacements: readonly string[] = LASER_ENGRAVING_ITEMS[0].placementOptions;
  const placementField: ServiceOrderField = {
    ...(configuredPlacement ?? {}),
    key: 'engravingPlacement',
    label: 'Engraving placement',
    kind: 'select',
    options: [...defaultPlacements],
    defaultValue: configuredPlacement?.defaultValue && defaultPlacements.includes(configuredPlacement.defaultValue)
      ? configuredPlacement.defaultValue
      : defaultPlacements[0],
    required: true,
    requiredWithoutArtwork: false,
    condition: undefined,
  };
  const engravingTextField: ServiceOrderField = {
    ...textarea('engravingText', 'Engraving text or design details', 'Enter the exact text, name, or describe the artwork.', true),
    requiredWithoutArtwork: true,
    helperText: 'Enter the text or attach a logo/artwork file.',
  };
  const engravingFontField = select('engravingFont', 'Engraving style', ['Simple lettering', 'Script lettering', 'Logo or artwork', 'Confirm with shop']);
  const fallbackFields: ServiceOrderField[] = [itemField, engravingTextField, placementField, engravingFontField];
  if (!configuredFields.length) return completeLegacyFields(service, fallbackFields);

  const configuredKeys = new Set(configuredFields.map((field) => field.key));
  const fields = configuredFields
    .filter((field) => !isPreferredDateField(field))
    .map((field) => field.key === 'engravingItem' ? itemField : field.key === 'engravingPlacement' ? placementField : field);
  if (!configuredKeys.has('engravingItem')) fields.unshift(itemField);
  if (!configuredKeys.has('engravingText')) fields.push(engravingTextField);
  if (!configuredKeys.has('engravingPlacement')) fields.push(placementField);
  if (!configuredKeys.has('engravingFont')) fields.push(engravingFontField);
  return completeLegacyFields(service, fields);
}

function withCalendarFields(service: ServiceItem): ServiceOrderField[] {
  const templates = service.calendarTemplates?.filter((template) => template.isActive) ?? [];
  const configured = service.orderFormConfigured
    ? (service.orderFields ?? []).filter((field) => field.key !== 'calendarTemplate')
    : [
        { key: 'calendarYear', label: 'Calendar year', kind: 'text' as const, placeholder: 'For example, 2027', required: true, validation: 'calendar-year' as const, maxLength: 4 },
        text('calendarHeader', 'Header title or name', 'Name, family title, business name, or event.'),
        artworkNotes('Photo or calendar design details', 'Describe the photo, header, or theme, or attach a file.'),
      ];
  return completeLegacyFields(service, [
    ...(templates.length ? [select('calendarTemplate', 'Template', templates.map((template) => template.name), templates[0]!.name)] : []),
    ...configured.filter((field) => !isPreferredDateField(field)),
  ]);
}

function withMagnetFields(service: ServiceItem): ServiceOrderField[] {
  const configuredFields = service.orderFields ?? [];
  const configuredStyle = configuredFields.find((field) => field.key === 'magnetStyle');
  const options = configuredStyle?.options?.map((option) => option.trim()).filter(Boolean);
  const imageOptionLabels = getServiceImageOptions(service, 'magnetStyle').map((option) => option.label);
  const styleOptions = imageOptionLabels.length ? imageOptionLabels : options?.length ? options : [...DEFAULT_MAGNET_STYLES];
  const styleField: ServiceOrderField = {
    ...(configuredStyle ?? {}),
    key: 'magnetStyle',
    label: configuredStyle?.label || 'Magnet style',
    kind: 'select',
    options: styleOptions,
    defaultValue: configuredStyle?.defaultValue && styleOptions.includes(configuredStyle.defaultValue)
      ? configuredStyle.defaultValue
      : styleOptions[0],
    required: true,
  };
  const configured = service.orderFormConfigured || configuredFields.length > 0;
  const remainingFields = configured
    ? configuredFields.filter((field) => field.key !== 'magnetStyle')
    : [
        text('magnetDimensions', 'Magnet size', `Catalog sizes: ${catalogSizes(service, ['2.7 × 3.5 in', '3 × 4 in']).join(' · ')} or enter another size.`, true),
        select('magnetShape', 'Shape', ['Rectangle', 'Rounded rectangle', 'Custom shape']),
        artworkNotes('Artwork or personalization details', 'Add names, event details, colors, or design notes.'),
      ];
  return completeLegacyFields(service, [styleField, ...remainingFields]);
}

function catalogSizes(service: ServiceItem, fallback: string[]) {
  const sizes = service.sizeNote?.split('·').map((size) => size.trim()).filter(Boolean) ?? [];
  const usableSizes = sizes.filter((size) => !/custom|ask about|made to|sizes vary/i.test(size));
  return usableSizes.length ? usableSizes : fallback;
}

export function getServiceOrderFields(service?: ServiceItem): ServiceOrderField[] {
  if (!service) return [];
  if (service.id === 'document-printing') return withDocumentPrintFields(service);
  if (service.id === 'sintra-board') return withSintraBoardFields(service);
  if (service.id === 'custom-keychains') return withKeychainFields(service);
  if (service.id === 'laser-engraving') return withLaserEngravingFields(service);
  if (service.id === 'a4-calendar') return withCalendarFields(service);
  if (service.id === 'refrigerator-magnets') return withMagnetFields(service);
  if (service.orderFormConfigured) return completeLegacyFields(service, service.orderFields ?? []);
  if (service.orderFields?.length) {
    return completeLegacyFields(service, service.orderFields);
  }
  if (service.id === 'mug-customization') return completeLegacyFields(service, [mugPackagingField]);

  const fields = ((): ServiceOrderField[] => {
    switch (service.id) {
    case 'lamination':
      return [
        select('sheetSize', 'Sheet size', catalogSizes(service, ['A4', 'Short', 'ID'])),
        select('finish', 'Lamination finish', ['Matte', 'Gloss']),
        artworkNotes('Document or artwork details', 'Describe the document to be laminated, or attach a photo.'),
      ];
    case 'photo-copy':
      return [
        select('copySize', 'Copy size', catalogSizes(service, ['A4', 'A3', 'Short', 'Legal'])),
        select('copyColor', 'Copy color', ['Black & white', 'Full color']),
        select('copySides', 'Copy sides', ['Single-sided', 'Double-sided']),
        { key: 'copyPageCount', label: 'Number of pages', kind: 'number', placeholder: 'Enter the total number of pages.', required: true },
      ];
    case 'document-photo-scan':
      return [
        select('scanContent', 'What do you need scanned?', ['Document', 'Photo', 'Both']),
        select('scanFormat', 'Digital file format', ['PDF', 'JPG', 'PNG']),
        { key: 'scanCount', label: 'Number of pages or photos', kind: 'number', placeholder: 'Enter the total count.', required: true },
        textarea('scanNotes', 'Scan instructions (optional)', 'Add any cropping, file naming, or quality notes.'),
      ];
    case 't-shirt-logo-printing':
      return [
        select('logoPlacement', 'Logo placement', ['Front', 'Back', 'Front and back', 'Confirm with shop']),
        text('shirtSize', 'T-shirt size', 'Enter the size of the T-shirt you will bring.', true),
        { key: 'customerProvidesShirt', label: 'I will bring my own T-shirt (shirts are not provided)', kind: 'checkbox', required: true, helperText: 'This service covers logo printing only.' },
        { ...textarea('artworkDetails', 'Logo or artwork details', 'Describe the logo or attach your design.', true), requiredWithoutArtwork: true, helperText: 'Attach a logo file or describe the artwork.' },
      ];
    case 'document-printing':
      return withDocumentPrintFields(service);
    case 'sintra-board':
      return withSintraBoardFields(service);
    case 't-shirt-printing':
      return [
        text('shirtColor', 'Shirt color', 'Enter preferred shirt color.', true),
        text('shirtSizes', 'Sizes and quantity per size', 'For example, 2 small, 3 medium, 1 large.', true),
        select('printPlacement', 'Print placement', ['Front', 'Back', 'Front and back', 'Confirm with shop']),
        artworkNotes('Artwork or customization details', 'Describe the design, text, or colors to print.'),
      ];
    case 'sticker-printing':
      return [
        text('stickerDimensions', 'Sticker dimensions', 'For example, 2 × 3 inches.', true),
        select('stickerShape', 'Cut shape', ['Die-cut', 'Circle', 'Square or rectangle', 'Custom shape']),
        select('stickerFinish', 'Finish', ['Matte', 'Gloss', 'Waterproof vinyl', 'Confirm with shop']),
        artworkNotes('Artwork or label details', 'Describe the design, wording, or colors.'),
      ];
    case 'id-picture-printing':
      return [
        select('idFormat', 'ID format', ['ID picture only', 'Printed ID card', 'ID card with lanyard']),
        select('photoSize', 'Photo size', ['1 × 1 inch', '2 × 2 inches', 'Passport size', 'Custom size']),
        text('idDetails', 'Name or ID details', 'Add any card text or layout details.'),
        artworkNotes('Photo or ID design details', 'Describe the photo, name, or card artwork, or attach a file.'),
      ];
    case 'invitation-souvenir-printing':
      return [
        select('occasion', 'Occasion', ['Birthday', 'Wedding', 'Baptism', 'Graduation', 'Other']),
        { key: 'eventDate', label: 'Event date', kind: 'date', required: true },
        select('itemType', 'What are you ordering?', ['Invitations', 'Souvenirs', 'Both']),
        textarea('personalization', 'Names, wording, or design details', 'Add names, event wording, theme, or artwork details.', true),
      ];
    case 'business-cards-flyers':
      return [
        select('printProduct', 'Print product', ['Business cards', 'Flyers', 'Both']),
        text('printDimensions', 'Dimensions', 'Enter the finished size, or say standard size.', true),
        select('paperFinish', 'Paper and finish', ['Standard matte', 'Gloss finish', 'Premium cardstock', 'Confirm with shop']),
        select('printSides', 'Print sides', ['Single-sided', 'Double-sided']),
        artworkNotes('Artwork or business details', 'Describe your logo, wording, colors, or attach the print file.'),
      ];
    case 'souvenir-making':
      return [
        select('occasion', 'Occasion', ['Birthday', 'Wedding', 'Baptism', 'Graduation', 'Corporate event', 'Other']),
        text('souvenirStyle', 'Souvenir or item style', 'For example, ribbon medal, event token, or favor.', true),
        textarea('personalization', 'Names or personalization details', 'Add names, event date, colors, or artwork notes.', true),
      ];
    case 'customized-printing-services':
      return [
        text('projectType', 'What would you like printed?', 'Describe the item or print product.', true),
        text('dimensions', 'Finished dimensions', 'Enter width × height and the unit.', true),
        text('material', 'Material or paper', 'For example, cardstock, PVC, or photo paper.'),
        artworkNotes('Artwork or customization details', 'Describe your design, finish, or other requirements.'),
      ];
    default:
      if (service.category === 'engraving-signage') {
        return [
          text('itemType', 'Item or material', 'What item should be engraved?', true),
          textarea('engravingDetails', 'Engraving text or artwork details', 'Enter the exact text or describe your artwork.', true),
        ];
      }
      if (service.category === 'keepsakes-gifts') {
        return [
          text('productStyle', 'Product style', 'Describe the item, shape, or style.', true),
          textarea('personalization', 'Personalization details', 'Add names, text, colors, or design instructions.', true),
        ];
      }
      return [
        text('dimensions', 'Dimensions or print size', 'Enter the finished size and unit.', true),
        select('printFinish', 'Print finish', ['Matte', 'Gloss', 'Confirm with shop']),
      ];
    }
  })();

  return completeLegacyFields(service, fields);
}

export function isServiceOrderFieldVisible(field: ServiceOrderField, values: Record<string, string>): boolean {
  if (!field.condition) return true;
  const parentValue = values[field.condition.fieldKey] ?? '';
  return parentValue === field.condition.value;
}

export function isServiceOrderFieldRequired(field: ServiceOrderField, values: Record<string, string>): boolean {
  return Boolean(field.required || field.requiredWithoutArtwork || (field.condition?.requiredWhenMatched && isServiceOrderFieldVisible(field, values)));
}

export function getVisibleServiceOrderFields(fields: ServiceOrderField[], values: Record<string, string>): ServiceOrderField[] {
  return fields.filter((field) => isServiceOrderFieldVisible(field, values));
}

export function getInitialServiceOrderValues(fields: ServiceOrderField[] = []): Record<string, string> {
  return Object.fromEntries(fields.flatMap((field) => {
    if (field.defaultValue !== undefined) return [[field.key, field.defaultValue]];
    if (field.kind === 'checkbox') return [[field.key, 'false']];
    return [];
  }));
}
