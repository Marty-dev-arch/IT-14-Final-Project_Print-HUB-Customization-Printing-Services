INSERT INTO services (id, service_name, description, is_active) VALUES
  ('lamination', 'Lamination', 'Matte or gloss protective film sealing for IDs, certificates, and menus.', TRUE),
  ('photo-copy', 'Photo Copy', 'Clear black-and-white or color photocopies of documents and photos.', TRUE),
  ('document-photo-scan', 'Document or Photo Scan', 'Scan physical documents or photos into a digital file.', TRUE),
  ('t-shirt-logo-printing', 'T-Shirt Logo Print', 'Logo printing only. Please bring your own T-shirt; shirts are not provided.', TRUE)
ON CONFLICT (id) DO UPDATE SET
  service_name = EXCLUDED.service_name,
  description = EXCLUDED.description,
  is_active = TRUE;

UPDATE service_config_overrides
SET config = jsonb_set(
      jsonb_set(
        jsonb_set(config, '{category}', to_jsonb('physical-services'::TEXT), TRUE),
        '{categoryLabel}', to_jsonb('Physical Service'::TEXT), TRUE
      ),
      '{isActive}', 'true'::JSONB, TRUE
    ),
    updated_at = NOW()
WHERE service_id IN ('lamination', 'photo-copy', 'document-photo-scan', 't-shirt-logo-printing');
