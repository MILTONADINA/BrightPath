-- Username exists check
CREATE OR REPLACE FUNCTION username_exists(p_username TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'username_identities') THEN
    RETURN EXISTS (SELECT 1 FROM username_identities WHERE canonical_username = LOWER(p_username));
  END IF;
  RETURN false;
END;
$$;
