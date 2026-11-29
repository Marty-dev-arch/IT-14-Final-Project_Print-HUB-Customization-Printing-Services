-- Owner-managed service catalog settings, read publicly and edited through the authenticated backend.
INSERT INTO services (id, service_name, description, is_active) VALUES
  ('t-shirt-printing', 'T-Shirt Printing', 'Custom printed shirts for teams, events, gifts, and everyday wear.', TRUE),
  ('sticker-printing', 'Sticker Printing', 'Colorful custom stickers for packaging, labels, and personal projects.', TRUE),
  ('id-picture-printing', 'ID Picture & ID Printing', 'Clear ID photos and printed identification cards for school and work.', TRUE),
  ('invitation-souvenir-printing', 'Invitation & Souvenir Printing', 'Coordinated invitations and keepsakes for memorable celebrations.', TRUE),
  ('business-cards-flyers', 'Business Cards & Flyers', 'Professional printed cards and flyers to share your business or event.', TRUE),
  ('customized-printing-services', 'Customized Printing Services', 'A custom print solution for projects that need a personal touch.', TRUE),
  ('other-digital-printing-services', 'Other Digital Printing Services', 'Bring us your digital print idea and we will help plan the right format.', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS service_config_overrides (
  service_id TEXT PRIMARY KEY,
  config JSONB NOT NULL CHECK (jsonb_typeof(config) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE service_config_overrides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON service_config_overrides FROM anon, authenticated;
GRANT ALL ON service_config_overrides TO service_role;
