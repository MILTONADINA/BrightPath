-- Analytics Dashboard Database Schema
-- Tracks onboarding funnel metrics and user engagement

-- Onboarding analytics events table
CREATE TABLE IF NOT EXISTS public.onboarding_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL, -- step_started, step_completed, step_abandoned, onboarding_completed
  step_name TEXT, -- org_basics, branding, plan_selection, etc.
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  time_spent_seconds INT,
  metadata JSONB, -- Additional context (browser, device, etc.)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_onboarding_analytics_tenant ON public.onboarding_analytics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_analytics_event ON public.onboarding_analytics(event_type);
CREATE INDEX IF NOT EXISTS idx_onboarding_analytics_step ON public.onboarding_analytics(step_name);
CREATE INDEX IF NOT EXISTS idx_onboarding_analytics_created ON public.onboarding_analytics(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_onboarding_analytics_user ON public.onboarding_analytics(user_id) WHERE user_id IS NOT NULL;

-- RLS policies
ALTER TABLE public.onboarding_analytics ENABLE ROW LEVEL SECURITY;

-- Only admins can read analytics
CREATE POLICY "Admins can view analytics"
  ON public.onboarding_analytics
  FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.user_roles
      WHERE tenant_id = onboarding_analytics.tenant_id
      AND role IN ('admin', 'owner')
    )
  );

-- Service role can insert analytics events
CREATE POLICY "Service role can insert analytics"
  ON public.onboarding_analytics
  FOR INSERT
  WITH CHECK (auth.role() = 'service_role' OR auth.role() = 'authenticated');

-- RPC function to get onboarding funnel data
CREATE OR REPLACE FUNCTION public.get_onboarding_funnel_data(
  p_tenant_id UUID,
  p_start_date TIMESTAMPTZ DEFAULT NOW() - INTERVAL '30 days',
  p_end_date TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSONB;
  v_total_started INT;
BEGIN
  -- Get total started
  SELECT COUNT(DISTINCT user_id) INTO v_total_started
  FROM public.onboarding_analytics
  WHERE tenant_id = p_tenant_id
    AND event_type = 'step_started'
    AND created_at BETWEEN p_start_date AND p_end_date;

  -- Build funnel data
  WITH step_metrics AS (
    SELECT 
      step_name,
      COUNT(DISTINCT CASE WHEN event_type = 'step_completed' THEN user_id END) as completed,
      COUNT(DISTINCT CASE WHEN event_type = 'step_abandoned' THEN user_id END) as abandoned,
      AVG(time_spent_seconds)::INT as avg_time_spent,
      -- Calculate position for funnel visualization
      CASE step_name
        WHEN 'org_basics' THEN 1
        WHEN 'branding' THEN 2
        WHEN 'group_configuration' THEN 3
        WHEN 'plan_selection' THEN 4
        WHEN 'integrations' THEN 5
        WHEN 'data_import' THEN 6
        WHEN 'roles_invites' THEN 7
        WHEN 'policies_defaults' THEN 8
        WHEN 'templates' THEN 9
        WHEN 'academic_structure' THEN 10
        WHEN 'success' THEN 11
        ELSE 99
      END as step_order
    FROM public.onboarding_analytics
    WHERE tenant_id = p_tenant_id
      AND created_at BETWEEN p_start_date AND p_end_date
      AND step_name IS NOT NULL
    GROUP BY step_name
  ),
  overall_metrics AS (
    SELECT 
      COUNT(DISTINCT CASE WHEN event_type = 'onboarding_completed' THEN user_id END)::FLOAT / 
      NULLIF(v_total_started, 0) * 100 as completion_rate,
      AVG(EXTRACT(EPOCH FROM (completed_at - started_at)))::INT as avg_completion_time
    FROM public.onboarding_analytics
    WHERE tenant_id = p_tenant_id
      AND created_at BETWEEN p_start_date AND p_end_date
  )
  SELECT jsonb_build_object(
    'total_started', v_total_started,
    'step_completion', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'step_name', step_name,
          'step_order', step_order,
          'completed', completed,
          'abandoned', abandoned,
          'avg_time_spent', avg_time_spent,
          'conversion_rate', CASE WHEN v_total_started > 0 
            THEN ROUND((completed::FLOAT / v_total_started * 100)::numeric, 2)
            ELSE 0 
          END
        ) ORDER BY step_order
      )
      FROM step_metrics
    ),
    'overall_completion_rate', COALESCE((SELECT completion_rate FROM overall_metrics), 0),
    'avg_completion_time', COALESCE((SELECT avg_completion_time FROM overall_metrics), 0)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

-- Function to track analytics event
CREATE OR REPLACE FUNCTION public.track_onboarding_event(
  p_event_type TEXT,
  p_step_name TEXT DEFAULT NULL,
  p_started_at TIMESTAMPTZ DEFAULT NULL,
  p_completed_at TIMESTAMPTZ DEFAULT NULL,
  p_metadata JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_event_id UUID;
  v_tenant_id UUID;
  v_time_spent INT;
BEGIN
  -- Get tenant_id from current user's profile
  SELECT tenant_id INTO v_tenant_id
  FROM public.profiles
  WHERE id = auth.uid();

  -- Calculate time spent if both timestamps provided
  IF p_started_at IS NOT NULL AND p_completed_at IS NOT NULL THEN
    v_time_spent := EXTRACT(EPOCH FROM (p_completed_at - p_started_at))::INT;
  END IF;

  -- Insert event
  INSERT INTO public.onboarding_analytics (
    tenant_id,
    user_id,
    event_type,
    step_name,
    started_at,
    completed_at,
    time_spent_seconds,
    metadata
  ) VALUES (
    v_tenant_id,
    auth.uid(),
    p_event_type,
    p_step_name,
    p_started_at,
    p_completed_at,
    v_time_spent,
    p_metadata
  )
  RETURNING id INTO v_event_id;

  RETURN v_event_id;
END;
$$;

-- Engagement metrics view
CREATE OR REPLACE VIEW public.user_engagement_metrics AS
SELECT 
  tenant_id,
  DATE(created_at) as date,
  COUNT(DISTINCT user_id) as active_users,
  COUNT(DISTINCT CASE WHEN event_type = 'step_completed' THEN user_id END) as engaged_users,
  COUNT(*) as total_events,
  AVG(time_spent_seconds)::INT as avg_session_duration
FROM public.onboarding_analytics
WHERE created_at >= CURRENT_DATE - INTERVAL '90 days'
GROUP BY tenant_id, DATE(created_at);

COMMENT ON TABLE public.onboarding_analytics IS 'Tracks onboarding funnel events for analytics dashboard';
COMMENT ON FUNCTION public.get_onboarding_funnel_data IS 'Returns comprehensive onboarding funnel metrics for visualization';
COMMENT ON FUNCTION public.track_onboarding_event IS 'Records an onboarding analytics event';


