-- Communication permissions and settings

-- Communication settings per tenant (school-specific rules)
CREATE TABLE IF NOT EXISTS public.communication_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  -- Direct communication settings
  allow_teacher_to_parents BOOLEAN DEFAULT true,
  allow_parents_to_teachers BOOLEAN DEFAULT true,
  require_principal_approval BOOLEAN DEFAULT false,
  allow_parent_to_parent BOOLEAN DEFAULT false,
  
  -- Student communication (varies by institution level)
  allow_student_messaging BOOLEAN DEFAULT false,
  
  -- Department communication
  allow_cross_department_communication BOOLEAN DEFAULT true,
  
  -- Broadcasting
  principal_can_broadcast BOOLEAN DEFAULT true,
  hod_can_broadcast_department BOOLEAN DEFAULT true,
  
  -- Approval workflows
  require_approval_for_mass_messages BOOLEAN DEFAULT true,
  approval_threshold INTEGER DEFAULT 50, -- messages to more than X people need approval
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(tenant_id)
);

-- Communication permissions matrix
CREATE TABLE IF NOT EXISTS public.communication_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  -- Who can send
  sender_role app_role NOT NULL,
  
  -- Who can receive
  recipient_role app_role NOT NULL,
  
  -- Permission settings
  can_send_direct BOOLEAN DEFAULT false,
  can_send_bulk BOOLEAN DEFAULT false,
  requires_approval BOOLEAN DEFAULT false,
  
  -- Scope restrictions
  scope_restriction TEXT, -- 'department', 'class', 'own_students', 'own_class', NULL for unrestricted
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(tenant_id, sender_role, recipient_role)
);

-- Message approval queue
CREATE TABLE IF NOT EXISTS public.message_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  message_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  
  recipient_count INTEGER NOT NULL,
  message_preview TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(message_id)
);

-- Enable RLS
ALTER TABLE public.communication_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_approvals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for communication_settings
CREATE POLICY "Admins manage communication settings"
  ON public.communication_settings
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'owner'::app_role) OR
    has_role(auth.uid(), 'principal'::app_role)
  );

CREATE POLICY "Staff view communication settings"
  ON public.communication_settings
  FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

-- RLS Policies for communication_permissions
CREATE POLICY "Admins manage communication permissions"
  ON public.communication_permissions
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'owner'::app_role) OR
    has_role(auth.uid(), 'principal'::app_role)
  );

CREATE POLICY "Staff view communication permissions"
  ON public.communication_permissions
  FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

-- RLS Policies for message_approvals
CREATE POLICY "Requester views own approvals"
  ON public.message_approvals
  FOR SELECT
  USING (requested_by = auth.uid());

CREATE POLICY "Staff create approval requests"
  ON public.message_approvals
  FOR INSERT
  WITH CHECK (tenant_id = get_user_tenant(auth.uid()) AND requested_by = auth.uid());

CREATE POLICY "Admins manage approvals"
  ON public.message_approvals
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'principal'::app_role)
  );

-- Function to check if user can send message to recipient
CREATE OR REPLACE FUNCTION public.can_send_message(
  p_sender_id UUID,
  p_recipient_role app_role,
  p_is_bulk BOOLEAN DEFAULT false
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id UUID;
  v_sender_roles app_role[];
  v_can_send BOOLEAN := false;
BEGIN
  -- Get sender's tenant and roles
  SELECT tenant_id INTO v_tenant_id
  FROM profiles
  WHERE id = p_sender_id;
  
  SELECT ARRAY_AGG(role) INTO v_sender_roles
  FROM user_roles
  WHERE user_id = p_sender_id;
  
  -- Check permissions for each sender role
  FOR i IN 1..array_length(v_sender_roles, 1) LOOP
    SELECT 
      CASE 
        WHEN p_is_bulk THEN can_send_bulk
        ELSE can_send_direct
      END INTO v_can_send
    FROM communication_permissions
    WHERE tenant_id = v_tenant_id
      AND sender_role = v_sender_roles[i]
      AND recipient_role = p_recipient_role;
    
    IF v_can_send THEN
      RETURN true;
    END IF;
  END LOOP;
  
  RETURN false;
END;
$$;

-- Insert default communication permissions for a new tenant
CREATE OR REPLACE FUNCTION public.initialize_communication_permissions(p_tenant_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Default settings
  INSERT INTO communication_settings (tenant_id)
  VALUES (p_tenant_id)
  ON CONFLICT (tenant_id) DO NOTHING;
  
  -- Principal/Admin to everyone
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk)
  VALUES 
    (p_tenant_id, 'principal', 'teacher', true, true),
    (p_tenant_id, 'principal', 'parent', true, true),
    (p_tenant_id, 'principal', 'student', true, true),
    (p_tenant_id, 'admin', 'teacher', true, true),
    (p_tenant_id, 'admin', 'parent', true, true),
    (p_tenant_id, 'admin', 'student', true, true)
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;
  
  -- Teachers to their students and parents
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk, scope_restriction)
  VALUES 
    (p_tenant_id, 'teacher', 'student', true, true, 'own_students'),
    (p_tenant_id, 'teacher', 'parent', true, true, 'own_students')
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;
  
  -- HOD to teachers in department
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk, scope_restriction)
  VALUES 
    (p_tenant_id, 'hod', 'teacher', true, true, 'department')
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;
  
  -- Parents to class teacher and principal (requires settings check)
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk)
  VALUES 
    (p_tenant_id, 'parent', 'teacher', true, false),
    (p_tenant_id, 'parent', 'principal', true, false)
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;
END;
$$;

-- Trigger to initialize permissions for new tenants
CREATE OR REPLACE FUNCTION public.trigger_initialize_communication_permissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM initialize_communication_permissions(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_tenant_created_init_comm_permissions
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION trigger_initialize_communication_permissions();