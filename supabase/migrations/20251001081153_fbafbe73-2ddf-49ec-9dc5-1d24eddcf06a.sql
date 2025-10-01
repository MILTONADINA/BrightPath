-- Enable realtime for notifications table
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Add activities table for audit logging
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on activities
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

-- Policies for activities
CREATE POLICY "Users can view activities in their tenant"
ON public.activities FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "System can insert activities"
ON public.activities FOR INSERT
WITH CHECK (true);

-- Add index for performance
CREATE INDEX idx_activities_tenant_created ON public.activities(tenant_id, created_at DESC);
CREATE INDEX idx_activities_entity ON public.activities(entity_type, entity_id);

-- Enable realtime for activities
ALTER PUBLICATION supabase_realtime ADD TABLE public.activities;