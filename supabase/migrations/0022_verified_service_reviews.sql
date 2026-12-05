CREATE TABLE IF NOT EXISTS public.service_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID NOT NULL UNIQUE REFERENCES public.inquiries(id) ON DELETE CASCADE,
  customer_account_id UUID NOT NULL REFERENCES public.customer_accounts(id) ON DELETE CASCADE,
  service_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text TEXT NOT NULL CHECK (char_length(review_text) BETWEEN 8 AND 1000),
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS service_reviews_service_created_idx
  ON public.service_reviews (service_id, created_at DESC);

CREATE INDEX IF NOT EXISTS service_reviews_customer_created_idx
  ON public.service_reviews (customer_account_id, created_at DESC);

ALTER TABLE public.service_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.service_reviews FROM anon, authenticated;
GRANT ALL ON TABLE public.service_reviews TO service_role;
