CREATE TABLE IF NOT EXISTS public.blog_post_overrides (
  post_id TEXT PRIMARY KEY,
  title TEXT,
  category TEXT,
  read_time TEXT,
  summary TEXT,
  image_url TEXT,
  photo_alt TEXT,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.blog_post_overrides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.blog_post_overrides FROM anon, authenticated;
GRANT ALL ON TABLE public.blog_post_overrides TO service_role;
