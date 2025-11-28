-- BrightPath / SchoolHub Africa - Acquire Import Lock Function
-- Created: 2025-01-20

CREATE OR REPLACE FUNCTION acquire_import_lock(
  p_entity_type TEXT,
  p_tenant_id UUID,
  p_user_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_lock_id UUID;
  v_expires_at TIMESTAMPTZ;
BEGIN
  -- Check if lock already exists and is still valid
  SELECT id, expires_at INTO v_lock_id, v_expires_at
  FROM import_locks
  WHERE tenant_id = p_tenant_id
    AND entity_type = p_entity_type
    AND expires_at > NOW();

  -- If lock exists and is valid, return error
  IF v_lock_id IS NOT NULL THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Import already in progress for this entity type'
    );
  END IF;

  -- Delete any expired locks
  DELETE FROM import_locks
  WHERE tenant_id = p_tenant_id
    AND entity_type = p_entity_type
    AND expires_at <= NOW();

  -- Create new lock (expires in 1 hour)
  INSERT INTO import_locks (tenant_id, entity_type, locked_by, expires_at)
  VALUES (p_tenant_id, p_entity_type, p_user_id::UUID, NOW() + INTERVAL '1 hour')
  RETURNING id INTO v_lock_id;

  RETURN json_build_object('success', true, 'lock_id', v_lock_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION acquire_import_lock TO authenticated;

