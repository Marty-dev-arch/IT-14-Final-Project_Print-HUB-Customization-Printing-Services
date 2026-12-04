-- Chat messages may be short, while customer service requests still require
-- enough detail for the shop to review them.
ALTER TABLE public.inquiries
  DROP CONSTRAINT IF EXISTS inquiries_message_check;

ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_message_check
  CHECK (
    (
      service_id = 'General Inquiry'
      AND char_length(trim(message)) BETWEEN 2 AND 2000
    )
    OR (
      service_id <> 'General Inquiry'
      AND char_length(trim(message)) BETWEEN 10 AND 2000
    )
  );
