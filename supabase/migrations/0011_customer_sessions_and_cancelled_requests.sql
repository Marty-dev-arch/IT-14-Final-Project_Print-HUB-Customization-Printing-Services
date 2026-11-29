-- Persist opaque customer sessions separately from administrator sessions.
CREATE TABLE IF NOT EXISTS customer_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_account_id UUID NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE CHECK (char_length(token_hash) = 64),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS customer_sessions_account_idx
  ON customer_sessions (customer_account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS customer_sessions_expires_idx
  ON customer_sessions (expires_at);
ALTER TABLE customer_sessions ENABLE ROW LEVEL SECURITY;

-- The owner order lifecycle includes cancellation, which customers can see in their request history.
ALTER TYPE inquiry_status ADD VALUE IF NOT EXISTS 'Cancelled';
