-- Support verified email/password customer accounts alongside Google OAuth.
ALTER TABLE public.customer_email_otps
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'password_reset'
    CHECK (purpose IN ('signup', 'password_reset')),
  ADD COLUMN IF NOT EXISTS payload JSONB;

ALTER TABLE public.customer_accounts
  ALTER COLUMN google_sub DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS middle_name TEXT,
  ADD COLUMN IF NOT EXISTS phone_number TEXT,
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;

ALTER TABLE public.customer_accounts
  ADD CONSTRAINT customer_accounts_middle_name_length
    CHECK (middle_name IS NULL OR char_length(middle_name) <= 100),
  ADD CONSTRAINT customer_accounts_phone_length
    CHECK (phone_number IS NULL OR char_length(phone_number) BETWEEN 10 AND 15),
  ADD CONSTRAINT customer_accounts_password_hash_length
    CHECK (password_hash IS NULL OR char_length(password_hash) <= 500);
