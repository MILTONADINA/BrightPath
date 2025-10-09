-- Phase 7: Production Readiness & Monitoring

-- System health metrics
CREATE TABLE IF NOT EXISTS public.system_health_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL, -- 'cpu', 'memory', 'database', 'api_response_time'
  value NUMERIC NOT NULL,
  unit TEXT NOT NULL, -- 'percent', 'ms', 'mb'
  metadata JSONB DEFAULT '{}',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_system_health_metrics_tenant ON public.system_health_metrics(tenant_id);
CREATE INDEX idx_system_health_metrics_type ON public.system_health_metrics(metric_type, recorded_at DESC);

-- Error tracking
CREATE TABLE IF NOT EXISTS public.error_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  error_type TEXT NOT NULL, -- 'frontend', 'backend', 'database', 'integration'
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  message TEXT NOT NULL,
  stack_trace TEXT,
  context JSONB DEFAULT '{}',
  resolved BOOLEAN DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_error_logs_tenant ON public.error_logs(tenant_id, created_at DESC);
CREATE INDEX idx_error_logs_severity ON public.error_logs(severity, resolved);
CREATE INDEX idx_error_logs_type ON public.error_logs(error_type);

-- Performance monitoring
CREATE TABLE IF NOT EXISTS public.performance_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  page_route TEXT NOT NULL,
  metric_name TEXT NOT NULL, -- 'fcp', 'lcp', 'cls', 'fid', 'ttfb'
  value NUMERIC NOT NULL,
  user_agent TEXT,
  device_type TEXT, -- 'mobile', 'tablet', 'desktop'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_performance_metrics_tenant ON public.performance_metrics(tenant_id, created_at DESC);
CREATE INDEX idx_performance_metrics_page ON public.performance_metrics(page_route, metric_name);

-- Feature flags
CREATE TABLE IF NOT EXISTS public.tenant_feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  rollout_percentage INTEGER CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(tenant_id, feature_key)
);

CREATE INDEX idx_tenant_feature_flags_tenant ON public.tenant_feature_flags(tenant_id);

-- Deployment tracking
CREATE TABLE IF NOT EXISTS public.deployments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('development', 'staging', 'production')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'failed', 'rolled_back')),
  deployed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  release_notes TEXT,
  metadata JSONB DEFAULT '{}',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_deployments_environment ON public.deployments(environment, started_at DESC);
CREATE INDEX idx_deployments_status ON public.deployments(status);

-- System notifications
CREATE TABLE IF NOT EXISTS public.system_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('info', 'warning', 'error', 'maintenance')),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  is_read BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  action_url TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_system_notifications_tenant ON public.system_notifications(tenant_id, is_read, created_at DESC);
CREATE INDEX idx_system_notifications_priority ON public.system_notifications(priority, is_read);

-- Backup logs
CREATE TABLE IF NOT EXISTS public.backup_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  backup_type TEXT NOT NULL CHECK (backup_type IN ('full', 'incremental', 'differential')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),
  file_size BIGINT,
  file_path TEXT,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_backup_logs_tenant ON public.backup_logs(tenant_id, started_at DESC);
CREATE INDEX idx_backup_logs_status ON public.backup_logs(status);

-- RLS Policies
ALTER TABLE public.system_health_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_logs ENABLE ROW LEVEL SECURITY;

-- System health metrics policies
CREATE POLICY "System can insert health metrics"
  ON public.system_health_metrics FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Admins view health metrics"
  ON public.system_health_metrics FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
  );

-- Error logs policies
CREATE POLICY "Users can create error logs"
  ON public.error_logs FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Admins manage error logs"
  ON public.error_logs FOR ALL
  USING (
    (tenant_id IS NULL OR tenant_id = get_user_tenant(auth.uid())) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
  );

-- Performance metrics policies
CREATE POLICY "Anyone can insert performance metrics"
  ON public.performance_metrics FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Admins view performance metrics"
  ON public.performance_metrics FOR SELECT
  USING (
    (tenant_id IS NULL OR tenant_id = get_user_tenant(auth.uid())) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
  );

-- Feature flags policies
CREATE POLICY "Admins manage feature flags"
  ON public.tenant_feature_flags FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
  );

CREATE POLICY "Users view feature flags"
  ON public.tenant_feature_flags FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

-- Deployments policies
CREATE POLICY "Owners manage deployments"
  ON public.deployments FOR ALL
  USING (has_role(auth.uid(), 'owner') OR has_role(auth.uid(), 'vendor'));

CREATE POLICY "Admins view deployments"
  ON public.deployments FOR SELECT
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'));

-- System notifications policies
CREATE POLICY "Users view their notifications"
  ON public.system_notifications FOR SELECT
  USING (
    (tenant_id IS NULL OR tenant_id = get_user_tenant(auth.uid()))
  );

CREATE POLICY "Users update their notifications"
  ON public.system_notifications FOR UPDATE
  USING (
    (tenant_id IS NULL OR tenant_id = get_user_tenant(auth.uid()))
  );

CREATE POLICY "Admins manage notifications"
  ON public.system_notifications FOR ALL
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'));

-- Backup logs policies
CREATE POLICY "System insert backup logs"
  ON public.backup_logs FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Admins view backup logs"
  ON public.backup_logs FOR SELECT
  USING (
    (tenant_id IS NULL OR tenant_id = get_user_tenant(auth.uid())) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
  );

-- Triggers for updated_at
CREATE TRIGGER update_tenant_feature_flags_updated_at
  BEFORE UPDATE ON public.tenant_feature_flags
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();