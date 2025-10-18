-- Make user b29e328a-0037-4407-8d96-c71a256ea7ab strictly an owner
DO $$
DECLARE
  v_user_id uuid := 'b29e328a-0037-4407-8d96-c71a256ea7ab';
  v_tenant_id uuid;
BEGIN
  -- Fetch tenant_id from profiles
  SELECT tenant_id INTO v_tenant_id
  FROM public.profiles
  WHERE id = v_user_id;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Tenant not found for user %', v_user_id;
  END IF;

  -- Remove all non-owner roles for this user (any tenant/school scope)
  DELETE FROM public.user_roles
  WHERE user_id = v_user_id
    AND role <> 'owner'::app_role;

  -- Ensure a single owner role exists for this tenant
  INSERT INTO public.user_roles (user_id, role, tenant_id, school_id, created_by)
  SELECT v_user_id, 'owner'::app_role, v_tenant_id, NULL, v_user_id
  WHERE NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = v_user_id
      AND role = 'owner'::app_role
  );
END $$;