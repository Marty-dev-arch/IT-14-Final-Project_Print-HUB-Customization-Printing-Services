CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_account_id UUID NOT NULL REFERENCES public.customer_accounts(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 60),
  address TEXT NOT NULL CHECK (char_length(trim(address)) BETWEEN 3 AND 500),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  phone_number TEXT NOT NULL CHECK (phone_number ~ '^09[0-9]{9}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS customer_addresses_account_created_idx
  ON public.customer_addresses (customer_account_id, created_at);

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.enforce_customer_address_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  saved_count INTEGER;
BEGIN
  PERFORM 1 FROM public.customer_accounts WHERE id = NEW.customer_account_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer account not found.';
  END IF;

  SELECT COUNT(*) INTO saved_count
  FROM public.customer_addresses
  WHERE customer_account_id = NEW.customer_account_id;

  IF saved_count >= 5 THEN
    RAISE EXCEPTION 'You can save up to five addresses.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS customer_addresses_limit_before_insert ON public.customer_addresses;
CREATE TRIGGER customer_addresses_limit_before_insert
  BEFORE INSERT ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_address_limit();

CREATE OR REPLACE FUNCTION public.import_customer_addresses(
  p_customer_account_id UUID,
  p_addresses JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  saved_count INTEGER;
  inserted_count INTEGER;
  address_rows JSONB;
BEGIN
  PERFORM 1 FROM public.customer_accounts WHERE id = p_customer_account_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer account not found.';
  END IF;
  IF jsonb_typeof(p_addresses) <> 'array' OR jsonb_array_length(p_addresses) > 5 THEN
    RAISE EXCEPTION 'At most five saved addresses can be imported.';
  END IF;

  SELECT COUNT(*) INTO saved_count
  FROM public.customer_addresses
  WHERE customer_account_id = p_customer_account_id;

  IF saved_count = 0 AND jsonb_array_length(p_addresses) > 0 THEN
    INSERT INTO public.customer_addresses (
      customer_account_id, label, address, latitude, longitude, phone_number
    )
    SELECT
      p_customer_account_id, item.label, item.address, item.latitude, item.longitude, item.phone_number
    FROM jsonb_to_recordset(p_addresses) AS item(
      label TEXT,
      address TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      "phoneNumber" TEXT
    );
    GET DIAGNOSTICS inserted_count = ROW_COUNT;
    RETURN jsonb_build_object(
      'imported', inserted_count > 0,
      'addresses', COALESCE((
        SELECT jsonb_agg(to_jsonb(saved) ORDER BY saved.created_at)
        FROM public.customer_addresses AS saved
        WHERE saved.customer_account_id = p_customer_account_id
      ), '[]'::jsonb)
    );
  END IF;

  RETURN jsonb_build_object(
    'imported', false,
    'addresses', COALESCE((
      SELECT jsonb_agg(to_jsonb(saved) ORDER BY saved.created_at)
      FROM public.customer_addresses AS saved
      WHERE saved.customer_account_id = p_customer_account_id
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.import_customer_addresses(UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_customer_addresses(UUID, JSONB) TO service_role;
REVOKE ALL ON FUNCTION public.enforce_customer_address_limit() FROM PUBLIC, anon, authenticated;
