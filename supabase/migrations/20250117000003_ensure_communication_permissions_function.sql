-- Ensure initialize_communication_permissions function exists
-- This function is called by a trigger when a new tenant is created
-- If it doesn't exist, tenant creation will fail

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

-- Ensure trigger function exists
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

-- Ensure trigger exists (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS on_tenant_created_init_comm_permissions ON public.tenants;

CREATE TRIGGER on_tenant_created_init_comm_permissions
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION trigger_initialize_communication_permissions();

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.initialize_communication_permissions(UUID) TO authenticated;

