-- Department Role Delegations
-- Allows HODs to delegate specific permissions to other staff in their department

CREATE TYPE delegation_permission AS ENUM (
  'verify_grades',
  'approve_courses',
  'send_communications',
  'view_reports',
  'manage_staff'
);

CREATE TABLE public.department_delegations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  delegator_id UUID NOT NULL, -- The HOD who granted the permission
  delegate_id UUID NOT NULL,  -- The staff receiving the permission
  permission delegation_permission NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ, -- Optional expiration
  revoked_at TIMESTAMPTZ, -- If revoked before expiration
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(department_id, delegate_id, permission) -- One delegation per permission per person
);

-- RLS Policies
ALTER TABLE public.department_delegations ENABLE ROW LEVEL SECURITY;

-- HODs can view delegations in their department
CREATE POLICY "HODs can view department delegations"
ON public.department_delegations
FOR SELECT
USING (
  public.has_role_in_department(auth.uid(), 'hod', department_id)
);

-- HODs can create delegations in their department
CREATE POLICY "HODs can create delegations"
ON public.department_delegations
FOR INSERT
WITH CHECK (
  public.has_role_in_department(auth.uid(), 'hod', department_id)
  AND delegator_id = auth.uid()
);

-- HODs can revoke delegations they granted
CREATE POLICY "HODs can revoke their delegations"
ON public.department_delegations
FOR UPDATE
USING (
  delegator_id = auth.uid()
  AND public.has_role_in_department(auth.uid(), 'hod', department_id)
);

-- Function to check if user has delegated permission
CREATE OR REPLACE FUNCTION public.has_delegated_permission(
  p_user_id UUID,
  p_department_id UUID,
  p_permission delegation_permission
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.department_delegations
    WHERE delegate_id = p_user_id
      AND department_id = p_department_id
      AND permission = p_permission
      AND revoked_at IS NULL
      AND (expires_at IS NULL OR expires_at > now())
  )
$$;

-- Trigger to update updated_at
CREATE TRIGGER update_department_delegations_updated_at
BEFORE UPDATE ON public.department_delegations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Index for performance
CREATE INDEX idx_department_delegations_delegate ON public.department_delegations(delegate_id, department_id)
WHERE revoked_at IS NULL;