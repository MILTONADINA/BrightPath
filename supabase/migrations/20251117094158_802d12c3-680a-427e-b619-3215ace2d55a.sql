-- Backfill admin and principal roles for existing users
-- This ensures all users with profiles have the correct roles assigned

DO $$
DECLARE
  v_user RECORD;
BEGIN
  -- Loop through all users who have profiles but no roles
  FOR v_user IN 
    SELECT p.id, p.tenant_id, p.school_id
    FROM public.profiles p
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles ur 
      WHERE ur.user_id = p.id
    )
  LOOP
    -- Insert admin role
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
    VALUES (v_user.id, v_user.tenant_id, v_user.school_id, 'admin'::app_role, NULL)
    ON CONFLICT (user_id, tenant_id, school_id, role, department_id) DO NOTHING;

    -- Insert principal role
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
    VALUES (v_user.id, v_user.tenant_id, v_user.school_id, 'principal'::app_role, NULL)
    ON CONFLICT (user_id, tenant_id, school_id, role, department_id) DO NOTHING;
    
    RAISE NOTICE 'Assigned admin and principal roles to user %', v_user.id;
  END LOOP;
END $$;