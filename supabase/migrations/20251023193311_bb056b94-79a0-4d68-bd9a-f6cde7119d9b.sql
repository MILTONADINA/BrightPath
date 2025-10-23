-- Rate Limiting Infrastructure
-- Tracks API usage per tenant/user for abuse prevention

-- Rate limit configurations
CREATE TABLE IF NOT EXISTS public.rate_limit_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_key TEXT NOT NULL UNIQUE, -- e.g., 'auth_login', 'invite_send', 'bulk_import'
  max_requests INTEGER NOT NULL,
  window_seconds INTEGER NOT NULL DEFAULT 3600, -- 1 hour default
  scope TEXT NOT NULL DEFAULT 'tenant', -- 'tenant', 'user', 'ip'
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rate limit usage tracking
CREATE TABLE IF NOT EXISTS public.rate_limit_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_key TEXT NOT NULL,
  scope_type TEXT NOT NULL, -- 'tenant', 'user', 'ip'
  scope_id TEXT NOT NULL, -- tenant_id, user_id, or IP address
  request_count INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL,
  last_request_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(endpoint_key, scope_type, scope_id, window_start)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_rate_limit_usage_lookup 
  ON public.rate_limit_usage(endpoint_key, scope_type, scope_id, window_end);

-- Function to check and record rate limit
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_endpoint_key TEXT,
  p_scope_type TEXT,
  p_scope_id TEXT
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config RECORD;
  v_usage RECORD;
  v_now TIMESTAMPTZ := now();
  v_window_start TIMESTAMPTZ;
  v_window_end TIMESTAMPTZ;
  v_current_count INTEGER;
BEGIN
  -- Get rate limit config
  SELECT * INTO v_config
  FROM rate_limit_configs
  WHERE endpoint_key = p_endpoint_key
  AND enabled = true;
  
  IF NOT FOUND THEN
    -- No config means unlimited
    RETURN jsonb_build_object(
      'allowed', true,
      'unlimited', true
    );
  END IF;
  
  -- Calculate current window
  v_window_start := date_trunc('hour', v_now);
  v_window_end := v_window_start + (v_config.window_seconds || ' seconds')::interval;
  
  -- Get or create usage record
  SELECT * INTO v_usage
  FROM rate_limit_usage
  WHERE endpoint_key = p_endpoint_key
  AND scope_type = p_scope_type
  AND scope_id = p_scope_id
  AND window_end > v_now
  ORDER BY window_start DESC
  LIMIT 1;
  
  IF FOUND THEN
    v_current_count := v_usage.request_count;
  ELSE
    v_current_count := 0;
  END IF;
  
  -- Check if limit exceeded
  IF v_current_count >= v_config.max_requests THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'limit', v_config.max_requests,
      'current', v_current_count,
      'retry_after', EXTRACT(EPOCH FROM (v_usage.window_end - v_now))::integer,
      'message', 'Rate limit exceeded for ' || p_endpoint_key
    );
  END IF;
  
  -- Increment counter
  IF v_usage.id IS NOT NULL THEN
    UPDATE rate_limit_usage
    SET request_count = request_count + 1,
        last_request_at = v_now
    WHERE id = v_usage.id;
  ELSE
    INSERT INTO rate_limit_usage (
      endpoint_key, scope_type, scope_id,
      request_count, window_start, window_end
    ) VALUES (
      p_endpoint_key, p_scope_type, p_scope_id,
      1, v_window_start, v_window_end
    );
  END IF;
  
  RETURN jsonb_build_object(
    'allowed', true,
    'limit', v_config.max_requests,
    'current', v_current_count + 1,
    'remaining', v_config.max_requests - v_current_count - 1
  );
END;
$$;

-- Insert default rate limit configs
INSERT INTO public.rate_limit_configs (endpoint_key, max_requests, window_seconds, scope)
VALUES 
  ('auth_login', 10, 900, 'ip'),           -- 10 login attempts per 15 min per IP
  ('auth_signup', 5, 3600, 'ip'),          -- 5 signups per hour per IP
  ('invite_send', 100, 3600, 'tenant'),    -- 100 invites per hour per tenant
  ('bulk_import', 10, 3600, 'tenant'),     -- 10 bulk imports per hour per tenant
  ('message_send', 1000, 3600, 'tenant'),  -- 1000 messages per hour per tenant
  ('payment_init', 50, 3600, 'tenant'),    -- 50 payment inits per hour per tenant
  ('webhook_callback', 1000, 60, 'ip')     -- 1000 webhook calls per minute per IP
ON CONFLICT (endpoint_key) DO NOTHING;

-- Enable RLS
ALTER TABLE public.rate_limit_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_usage ENABLE ROW LEVEL SECURITY;

-- RLS policies (admin-only access)
CREATE POLICY "Only service role can manage rate limits"
  ON public.rate_limit_configs
  FOR ALL
  USING (false); -- Service role bypasses RLS

CREATE POLICY "Only service role can view rate limit usage"
  ON public.rate_limit_usage
  FOR ALL
  USING (false); -- Service role bypasses RLS

-- Cleanup old rate limit records (older than 7 days)
CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM rate_limit_usage
  WHERE window_end < now() - interval '7 days';
END;
$$;