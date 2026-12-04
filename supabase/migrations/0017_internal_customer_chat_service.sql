-- Chat threads still use the existing inquiry/message flow, but they are not
-- customer order requests and must never appear in the public service catalog.
-- This inactive service row exists only as the required inquiries.service_id
-- foreign-key target for the internal "General Inquiry" chat category.
INSERT INTO public.services (id, service_name, description, is_active)
VALUES (
  'General Inquiry',
  'Customer chat',
  'Internal category used for customer-to-admin chat threads. Not available as a print service.',
  FALSE
)
ON CONFLICT (id) DO UPDATE
SET service_name = EXCLUDED.service_name,
    description = EXCLUDED.description,
    is_active = FALSE;
