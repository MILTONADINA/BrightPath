-- BrightPath / SchoolHub Africa - API Key Functions
-- Created: 2025-01-20

-- Create API key
CREATE OR REPLACE FUNCTION create_api_key(
  p_name TEXT,
  p_permissions JSONB DEFAULT '{}'::JSONB
)
RETURNS JSON AS $$
DECLARE
  v_key_id UUID;
  v_tenant_id UUID;
  v_api_key TEXT;
BEGIN
  -- Get current user's tenant
  SELECT tenant_id INTO v_tenant_id
  FROM profiles
  WHERE id = auth.uid();

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'User must have a tenant';
  END IF;

  -- Generate API key
  v_api_key := encode(gen_random_bytes(32), 'base64');

  -- Create API key record
  INSERT INTO api_keys (tenant_id, name, key_hash, permissions, created_by)
  VALUES (v_tenant_id, p_name, encode(digest(v_api_key, 'sha256'), 'hex'), p_permissions, auth.uid())
  RETURNING id INTO v_key_id;

  -- Return the key (only shown once)
  RETURN json_build_object(
    'success', true,
    'id', v_key_id,
    'api_key', v_api_key
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

