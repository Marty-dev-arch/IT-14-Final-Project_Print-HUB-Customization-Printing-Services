ALTER TABLE inquiries
  ADD COLUMN IF NOT EXISTS order_field_answers JSONB NOT NULL DEFAULT '{}'::jsonb;
