-- Keep customer history lookups scoped and indexable instead of searching
-- every request's combined phone/email display string on each refresh.
ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS customer_email TEXT;

UPDATE public.inquiries
SET customer_email = lower(substring(
  customer_contact_snapshot
  FROM '(?i)([a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,})'
))
WHERE customer_email IS NULL
  AND customer_contact_snapshot ~* '[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}';

CREATE INDEX IF NOT EXISTS inquiries_customer_email_updated_at_idx
  ON public.inquiries (customer_email, updated_at DESC)
  WHERE customer_email IS NOT NULL;

CREATE INDEX IF NOT EXISTS inquiries_customer_id_updated_at_idx
  ON public.inquiries (customer_id, updated_at DESC)
  WHERE customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS responses_inquiry_id_responded_at_idx
  ON public.responses (inquiry_id, responded_at ASC);
