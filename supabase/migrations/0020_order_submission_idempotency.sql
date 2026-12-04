ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS submission_key UUID;

CREATE UNIQUE INDEX IF NOT EXISTS inquiries_submission_key_unique
  ON public.inquiries (submission_key)
  WHERE submission_key IS NOT NULL;
