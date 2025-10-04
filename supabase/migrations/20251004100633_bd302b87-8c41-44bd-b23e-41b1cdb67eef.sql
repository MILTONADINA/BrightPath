-- Create idempotency_keys table for payment deduplication
CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  key TEXT PRIMARY KEY,
  response_data JSONB,
  status TEXT NOT NULL CHECK (status IN ('processing', 'completed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Index for cleanup of expired keys
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires_at 
  ON public.idempotency_keys(expires_at);

-- Enable RLS
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

-- System can manage idempotency keys
CREATE POLICY "System manages idempotency keys"
  ON public.idempotency_keys
  FOR ALL
  USING (true)
  WITH CHECK (true);
