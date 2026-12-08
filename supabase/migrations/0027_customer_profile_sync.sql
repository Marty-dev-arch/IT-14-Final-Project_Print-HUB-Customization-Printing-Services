-- Support verified customer email changes through the existing one-time-code flow.
ALTER TABLE public.customer_email_otps
  DROP CONSTRAINT IF EXISTS customer_email_otps_purpose_check;

ALTER TABLE public.customer_email_otps
  ADD CONSTRAINT customer_email_otps_purpose_check
    CHECK (purpose IN ('signup', 'password_reset', 'email_change'));
