CREATE TABLE IF NOT EXISTS public.blog_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS blog_photos_published_created_idx
  ON public.blog_photos (published, created_at DESC);

ALTER TABLE public.blog_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.blog_photos FROM anon, authenticated;
GRANT ALL ON TABLE public.blog_photos TO service_role;
