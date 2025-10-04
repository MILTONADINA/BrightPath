-- Create onboarding state tracking table
CREATE TABLE IF NOT EXISTS public.onboarding_state (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  persona TEXT NOT NULL CHECK (persona IN ('owner', 'end_user')),
  current_step INTEGER NOT NULL DEFAULT 0,
  total_steps INTEGER NOT NULL DEFAULT 8,
  completed_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  skipped_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  correlation_id UUID NOT NULL DEFAULT gen_random_uuid(),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, persona)
);

-- Enable RLS
ALTER TABLE public.onboarding_state ENABLE ROW LEVEL SECURITY;

-- Users manage their own onboarding state
CREATE POLICY "Users manage own onboarding state"
ON public.onboarding_state
FOR ALL
TO authenticated
USING (user_id = auth.uid());

-- Create analytics events table
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  event_properties JSONB DEFAULT '{}'::jsonb,
  correlation_id UUID,
  session_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- System can insert events
CREATE POLICY "System inserts analytics events"
ON public.analytics_events
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Users view own events
CREATE POLICY "Users view own events"
ON public.analytics_events
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role));

-- Admins view all events
CREATE POLICY "Admins view all events"
ON public.analytics_events
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role));

-- Create indexes for performance
CREATE INDEX idx_onboarding_state_user_id ON public.onboarding_state(user_id);
CREATE INDEX idx_onboarding_state_tenant_id ON public.onboarding_state(tenant_id);
CREATE INDEX idx_onboarding_state_correlation_id ON public.onboarding_state(correlation_id);
CREATE INDEX idx_analytics_events_user_id ON public.analytics_events(user_id);
CREATE INDEX idx_analytics_events_event_name ON public.analytics_events(event_name);
CREATE INDEX idx_analytics_events_correlation_id ON public.analytics_events(correlation_id);
CREATE INDEX idx_analytics_events_created_at ON public.analytics_events(created_at DESC);

-- Add trigger to update last_updated_at
CREATE TRIGGER update_onboarding_state_updated_at
BEFORE UPDATE ON public.onboarding_state
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();