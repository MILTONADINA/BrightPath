-- Add parent verification and mean score caching tables

-- Mean Score Cache for HOD analytics
CREATE TABLE IF NOT EXISTS public.mean_score_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('department', 'class', 'teacher', 'subject')),
  scope_id UUID NOT NULL,
  subject_code TEXT,
  term_id UUID NOT NULL REFERENCES public.terms(id) ON DELETE CASCADE,
  mean_value NUMERIC NOT NULL,
  computed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, scope, scope_id, subject_code, term_id)
);

-- Add indexes for performance
CREATE INDEX idx_mean_cache_tenant ON public.mean_score_cache(tenant_id);
CREATE INDEX idx_mean_cache_scope ON public.mean_score_cache(scope, scope_id);
CREATE INDEX idx_mean_cache_term ON public.mean_score_cache(term_id);

-- Assessment coverage tracking
CREATE TABLE IF NOT EXISTS public.assessment_coverage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  term_id UUID NOT NULL REFERENCES public.terms(id) ON DELETE CASCADE,
  subject_code TEXT NOT NULL,
  planned_assessments INTEGER NOT NULL DEFAULT 0,
  completed_assessments INTEGER NOT NULL DEFAULT 0,
  coverage_percentage NUMERIC GENERATED ALWAYS AS (
    CASE WHEN planned_assessments > 0 
    THEN (completed_assessments::NUMERIC / planned_assessments::NUMERIC * 100)
    ELSE 0 END
  ) STORED,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, department_id, term_id, subject_code)
);

CREATE INDEX idx_assessment_coverage_dept ON public.assessment_coverage(department_id);
CREATE INDEX idx_assessment_coverage_term ON public.assessment_coverage(term_id);

-- Communication sandbox mode settings
ALTER TABLE public.tenants 
ADD COLUMN IF NOT EXISTS communication_sandbox_mode BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS sandbox_approved_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS sandbox_approved_at TIMESTAMP WITH TIME ZONE;

-- Add webhook security fields to payments
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS webhook_signature TEXT,
ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX idx_payments_idempotency ON public.payments(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Add offline sync tracking
CREATE TABLE IF NOT EXISTS public.offline_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('attendance', 'grade', 'payment')),
  entity_type TEXT NOT NULL,
  entity_id UUID,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_offline_queue_user ON public.offline_sync_queue(user_id, status);
CREATE INDEX idx_offline_queue_tenant ON public.offline_sync_queue(tenant_id);

-- Add grade workflow state to assessments
ALTER TABLE public.assessments
ADD COLUMN IF NOT EXISTS workflow_status TEXT DEFAULT 'draft' 
  CHECK (workflow_status IN ('draft', 'submitted', 'hod_verified', 'exam_verified', 'released'));

-- Update existing assessments based on their status
UPDATE public.assessments 
SET workflow_status = 
  CASE 
    WHEN released_at IS NOT NULL THEN 'released'
    WHEN exam_verified_at IS NOT NULL THEN 'exam_verified'
    WHEN hod_verified_at IS NOT NULL THEN 'hod_verified'
    WHEN status = 'published' THEN 'submitted'
    ELSE 'draft'
  END
WHERE workflow_status = 'draft';

-- RLS Policies for new tables
ALTER TABLE public.mean_score_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_coverage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offline_sync_queue ENABLE ROW LEVEL SECURITY;

-- Mean score cache policies
CREATE POLICY "Staff view mean scores" ON public.mean_score_cache
  FOR SELECT USING (
    has_role(auth.uid(), 'teacher'::app_role) OR 
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'principal'::app_role)
  );

CREATE POLICY "System manage mean scores" ON public.mean_score_cache
  FOR ALL USING (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'exam_officer'::app_role)
  );

-- Assessment coverage policies
CREATE POLICY "HOD view coverage" ON public.assessment_coverage
  FOR SELECT USING (
    department_id IN (
      SELECT id FROM public.departments WHERE hod_id = auth.uid()
    ) OR
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'principal'::app_role)
  );

CREATE POLICY "HOD manage coverage" ON public.assessment_coverage
  FOR ALL USING (
    department_id IN (
      SELECT id FROM public.departments WHERE hod_id = auth.uid()
    ) OR
    has_role(auth.uid(), 'admin'::app_role)
  );

-- Offline sync queue policies
CREATE POLICY "Users manage own queue" ON public.offline_sync_queue
  FOR ALL USING (user_id = auth.uid());

-- Add session tracking
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  device_info JSONB,
  ip_address TEXT,
  user_agent TEXT,
  last_activity TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  revoked_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '30 days')
);

CREATE INDEX idx_user_sessions_user ON public.user_sessions(user_id);
CREATE INDEX idx_user_sessions_active ON public.user_sessions(user_id, revoked_at) 
  WHERE revoked_at IS NULL;

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own sessions" ON public.user_sessions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users revoke own sessions" ON public.user_sessions
  FOR UPDATE USING (user_id = auth.uid());

-- Function to compute mean scores
CREATE OR REPLACE FUNCTION public.compute_mean_scores(p_term_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Compute department means
  INSERT INTO public.mean_score_cache (tenant_id, scope, scope_id, subject_code, term_id, mean_value)
  SELECT 
    d.tenant_id,
    'department'::TEXT,
    d.id,
    c.code,
    p_term_id,
    AVG(g.score)
  FROM departments d
  JOIN courses c ON c.department_id = d.id
  JOIN assessments a ON a.course_id = c.id AND a.term_id = p_term_id
  JOIN grades g ON g.assessment_id = a.id
  GROUP BY d.tenant_id, d.id, c.code
  ON CONFLICT (tenant_id, scope, scope_id, subject_code, term_id)
  DO UPDATE SET mean_value = EXCLUDED.mean_value, computed_at = now();

  -- Compute class means
  INSERT INTO public.mean_score_cache (tenant_id, scope, scope_id, subject_code, term_id, mean_value)
  SELECT 
    cs.tenant_id,
    'class'::TEXT,
    cs.id,
    c.code,
    p_term_id,
    AVG(g.score)
  FROM class_sections cs
  JOIN assessments a ON a.class_section_id = cs.id AND a.term_id = p_term_id
  JOIN courses c ON c.id = a.course_id
  JOIN grades g ON g.assessment_id = a.id
  GROUP BY cs.tenant_id, cs.id, c.code
  ON CONFLICT (tenant_id, scope, scope_id, subject_code, term_id)
  DO UPDATE SET mean_value = EXCLUDED.mean_value, computed_at = now();
END;
$$;