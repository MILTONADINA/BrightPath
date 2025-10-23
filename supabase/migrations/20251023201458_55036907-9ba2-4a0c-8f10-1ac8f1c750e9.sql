-- Create import_history table to track all bulk imports
CREATE TABLE IF NOT EXISTS public.import_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  import_type TEXT NOT NULL CHECK (import_type IN ('students', 'staff', 'classes', 'fees', 'guardians', 'enrollments', 'courses')),
  file_name TEXT NOT NULL,
  records_total INTEGER NOT NULL DEFAULT 0,
  records_success INTEGER NOT NULL DEFAULT 0,
  records_failed INTEGER NOT NULL DEFAULT 0,
  records_duplicates INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'partial')) DEFAULT 'pending',
  error_details JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.import_history ENABLE ROW LEVEL SECURITY;

-- Users can view import history for their tenant
CREATE POLICY "Users can view their tenant's import history"
ON public.import_history
FOR SELECT
USING (
  tenant_id IN (
    SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
  )
);

-- Users with admin/principal role can insert import records
CREATE POLICY "Admins can create import records"
ON public.import_history
FOR INSERT
WITH CHECK (
  tenant_id IN (
    SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
  )
  AND user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
    AND role IN ('admin', 'principal')
  )
);

-- Add index for performance
CREATE INDEX idx_import_history_tenant ON public.import_history(tenant_id);
CREATE INDEX idx_import_history_user ON public.import_history(user_id);
CREATE INDEX idx_import_history_status ON public.import_history(status);

-- Add updated_at trigger
CREATE TRIGGER update_import_history_updated_at
  BEFORE UPDATE ON public.import_history
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();