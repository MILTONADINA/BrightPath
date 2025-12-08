-- Remaining helper functions (stubs for features pending full implementation)

-- create_api_key (stub)
CREATE OR REPLACE FUNCTION create_api_key(p_name TEXT, p_scopes TEXT[] DEFAULT '{}')
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('success', false, 'error', 'API key generation not yet configured');
END;
$$;
