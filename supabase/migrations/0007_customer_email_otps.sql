-- Short-lived, hashed customer email sign-in challenges. Access is backend-only.
CREATE TABLE IF NOT EXISTS customer_email_otps (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT customer_email_otps_email_lowercase CHECK (email = lower(email)),
  CONSTRAINT customer_email_otps_hash_length CHECK (char_length(code_hash) = 64)
);

CREATE INDEX IF NOT EXISTS customer_email_otps_expires_at_idx
  ON customer_email_otps (expires_at);

ALTER TABLE customer_email_otps ENABLE ROW LEVEL SECURITY;
