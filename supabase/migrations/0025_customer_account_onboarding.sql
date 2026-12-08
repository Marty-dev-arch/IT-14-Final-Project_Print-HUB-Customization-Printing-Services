ALTER TABLE public.customer_accounts
  ADD COLUMN IF NOT EXISTS preferred_language TEXT
    CHECK (preferred_language IS NULL OR preferred_language IN ('en', 'tl')),
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ;

-- Existing accounts predate the welcome flow, so only new accounts should see it.
UPDATE public.customer_accounts
SET onboarding_completed_at = COALESCE(created_at, NOW())
WHERE onboarding_completed_at IS NULL;
