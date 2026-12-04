ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS is_log_archived BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

UPDATE public.inquiries
SET completed_at = updated_at
WHERE status = 'Completed'
  AND completed_at IS NULL;
