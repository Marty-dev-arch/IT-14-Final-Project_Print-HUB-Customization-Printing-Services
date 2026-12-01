ALTER TABLE public.customer_accounts
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Google sign-in already requires a verified Google email in the API flow.
UPDATE public.customer_accounts
SET email_verified = TRUE
WHERE google_sub IS NOT NULL;
