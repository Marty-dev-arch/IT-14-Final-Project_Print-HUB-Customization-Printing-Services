-- Keep the public catalog limited to the approved customer services while preserving hidden service records.
WITH catalog(id, service_name, is_active) AS (
  VALUES
    ('lamination', 'Lamination', FALSE),
    ('souvenir-making', 'Acrylic Medal - Customize', TRUE),
    ('document-printing', 'Document Print', TRUE),
    ('sintra-board', 'A4 Stand Sintra Board', TRUE),
    ('laser-engraving', 'Engraving Laser - Customize', TRUE),
    ('mug-customization', 'Quaff Mug - Customize', TRUE),
    ('custom-keychains', 'Keychain - Customize', TRUE),
    ('a4-calendar', 'A4 Calendar', TRUE),
    ('refrigerator-magnets', 'Acrylic Magnet & Ordinary Magnet', TRUE),
    ('t-shirt-printing', 'T-Shirt Printing', FALSE),
    ('sticker-printing', 'Sticker - Customize', TRUE),
    ('id-picture-printing', 'ID Picture', TRUE),
    ('invitation-souvenir-printing', 'Invitation & Souvenir Printing', FALSE),
    ('business-cards-flyers', 'Business Cards & Flyers', FALSE),
    ('customized-printing-services', 'Sintra Plaque - Customize', TRUE),
    ('other-digital-printing-services', 'Other Digital Printing Services', FALSE)
)
UPDATE services AS service
SET service_name = catalog.service_name,
    is_active = catalog.is_active
FROM catalog
WHERE service.id = catalog.id;

WITH catalog(id, service_name, is_active) AS (
  VALUES
    ('lamination', 'Lamination', FALSE),
    ('souvenir-making', 'Acrylic Medal - Customize', TRUE),
    ('document-printing', 'Document Print', TRUE),
    ('sintra-board', 'A4 Stand Sintra Board', TRUE),
    ('laser-engraving', 'Engraving Laser - Customize', TRUE),
    ('mug-customization', 'Quaff Mug - Customize', TRUE),
    ('custom-keychains', 'Keychain - Customize', TRUE),
    ('a4-calendar', 'A4 Calendar', TRUE),
    ('refrigerator-magnets', 'Acrylic Magnet & Ordinary Magnet', TRUE),
    ('t-shirt-printing', 'T-Shirt Printing', FALSE),
    ('sticker-printing', 'Sticker - Customize', TRUE),
    ('id-picture-printing', 'ID Picture', TRUE),
    ('invitation-souvenir-printing', 'Invitation & Souvenir Printing', FALSE),
    ('business-cards-flyers', 'Business Cards & Flyers', FALSE),
    ('customized-printing-services', 'Sintra Plaque - Customize', TRUE),
    ('other-digital-printing-services', 'Other Digital Printing Services', FALSE)
)
UPDATE service_config_overrides AS override
SET config = jsonb_set(
      jsonb_set(override.config, '{serviceName}', to_jsonb(catalog.service_name), TRUE),
      '{isActive}', to_jsonb(catalog.is_active), TRUE
    ),
    updated_at = NOW()
FROM catalog
WHERE override.service_id = catalog.id;
