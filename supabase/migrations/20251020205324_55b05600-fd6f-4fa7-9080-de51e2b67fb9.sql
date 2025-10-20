-- Create username validation functions

-- 1. Function to validate username format and check availability
CREATE OR REPLACE FUNCTION public.validate_username(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_canonical text;
  v_exists boolean;
BEGIN
  -- Validate format: 3-20 chars, alphanumeric + underscore
  IF p_username !~ '^[a-zA-Z0-9_]{3,20}$' THEN
    RETURN jsonb_build_object(
      'valid', false,
      'error', 'Username must be 3-20 characters (letters, numbers, underscore only)'
    );
  END IF;

  -- Check availability
  v_canonical := lower(p_username);
  SELECT EXISTS (
    SELECT 1 FROM username_identities 
    WHERE canonical_username = v_canonical
  ) INTO v_exists;

  IF v_exists THEN
    RETURN jsonb_build_object(
      'valid', false,
      'error', 'Username is already taken'
    );
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'canonical', v_canonical
  );
END;
$$;

-- 2. Function to check if username exists
CREATE OR REPLACE FUNCTION public.username_exists(p_username text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_canonical text;
BEGIN
  v_canonical := lower(p_username);
  RETURN EXISTS (
    SELECT 1 FROM username_identities 
    WHERE canonical_username = v_canonical
  );
END;
$$;

-- 3. Fix search_path for existing functions
ALTER FUNCTION public.get_user_tenant(user_id uuid) SET search_path = public;
ALTER FUNCTION public.has_role(user_id uuid, required_role app_role) SET search_path = public;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.validate_username(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.username_exists(text) TO authenticated;