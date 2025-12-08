-- Username validation functions
CREATE OR REPLACE FUNCTION validate_username(p_username TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_canonical TEXT;
BEGIN
  IF p_username IS NULL OR LENGTH(p_username) < 3 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username must be at least 3 characters');
  END IF;
  IF LENGTH(p_username) > 30 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username must be 30 characters or less');
  END IF;
  IF p_username !~ '^[a-zA-Z0-9._-]+$' THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username can only contain letters, numbers, dots, underscores, and hyphens');
  END IF;
  v_canonical := LOWER(p_username);
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'username_identities') THEN
    IF EXISTS (SELECT 1 FROM username_identities WHERE canonical_username = v_canonical) THEN
      RETURN jsonb_build_object('valid', false, 'error', 'Username is already taken');
    END IF;
  END IF;
  RETURN jsonb_build_object('valid', true, 'canonical', v_canonical);
END;
$$;
